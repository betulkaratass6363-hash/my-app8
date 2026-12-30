import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  addEnrollment, createAssignment, gradeSubmission, removeEnrollment, submitAssignment,
} from "@/app/portal-actions";
import { CourseForm, TeacherAssignmentForm } from "@/app/ui/course-form";
import { CourseWorkspace } from "@/app/ui/course-workspace";
import { CourseWeeklyPlan, readCourseWeeks, WeekForm } from "@/app/ui/course-weekly-plan";
import { Notice, Portal, SubmissionDetails } from "@/app/ui/portal";
import { parseCourseWeek, termWeeks } from "@/lib/course-workspace";
import {
  formatDate, fullName, requirePortalSession,
  type Assignment, type Course, type Profile, type Submission,
} from "@/lib/portal";

type Name = Pick<Profile, "id" | "ad" | "soyad">;
type Enrollment = { ogrenci_id: string; kullanicilar: Name | null };

export const instant = false;

export default async function CoursePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mesaj?: string; hata?: string; hafta?: string | string[]; bolum?: string | string[] }>;
}) {
  await connection();
  const [{ id }, { mesaj, hata, hafta, bolum }, { db, profile, user }] = await Promise.all([
    params, searchParams, requirePortalSession(),
  ]);
  if (!/^[1-9]\d{0,17}$/.test(id)) notFound();

  const { data: course, error } = await db.from("dersler")
    .select("id, ad, aciklama, ogretmen_id").eq("id", id).maybeSingle<Course>();
  if (error) {
    return <Portal profile={profile} title="Ders"><Notice error message="Ders bilgileri yüklenemedi." /></Portal>;
  }
  if (!course) notFound();

  const admin = profile.rol === "yonetici";
  const teacher = profile.rol === "ogretmen" && course.ogretmen_id === user.id;
  const student = profile.rol === "ogrenci";

  const [instructor, enrollments] = await Promise.all([
    db.from("kullanicilar").select("id, ad, soyad").eq("id", course.ogretmen_id).maybeSingle<Name>(),
    db.from("kayitlar").select("ogrenci_id, kullanicilar(id, ad, soyad)").eq("ders_id", id).returns<Enrollment[]>(),
  ]);
  const enrolled = Boolean(enrollments.data?.some((enrollment) => enrollment.ogrenci_id === user.id));
  const canView = admin || teacher || enrolled;
  // RLS preserves students' access to their submitted work after enrollment ends.
  const history = student && !enrolled
    ? await db.from("odevler").select("id").eq("ders_id", id).limit(1)
    : null;
  const canViewAssignments = canView || Boolean(history?.data?.length);
  const sections = [{ id: "genel", label: "Derse genel bakış" }];
  if (canViewAssignments) sections.push({ id: "odevler", label: "Ödevler ve teslimler" });
  if (admin || teacher) sections.push({ id: "yonet", label: "Ders yönetimi" });
  const section = sections.find(({ id: name }) => name === bolum)?.id ?? (canView ? undefined : "genel");

  const [weekly, assignments, people] = await Promise.all([
    canView ? readCourseWeeks(db, id) : null,
    section === "odevler" ? db.from("odevler").select("id, baslik, aciklama, son_teslim").eq("ders_id", id)
      .order("son_teslim").returns<Assignment[]>() : null,
    admin && section === "yonet"
      ? db.from("kullanicilar").select("id, ad, soyad, rol").in("rol", ["ogretmen", "ogrenci"])
        .order("ad").returns<Profile[]>()
      : null,
  ]);
  const weeklyByNumber = new Map(weekly?.data?.map((item) => [item.hafta_no, item]));
  const numbers = canView ? [
    ...Array.from({ length: termWeeks }, (_, index) => index + 1),
    ...(weekly?.data ?? []).map((item) => item.hafta_no).filter((number) => number > termWeeks),
  ] : [];
  const requested = parseCourseWeek(hafta);
  const week = requested && numbers.includes(requested) ? requested : 1;
  const assignmentIds = assignments?.data?.map((assignment) => assignment.id) ?? [];
  const submissions = assignmentIds.length
    ? await db.from("teslimler").select("id, odev_id, ogrenci_id, ogrenci_adi, icerik, dosya_yolu, teslim_tarihi, puan")
      .in("odev_id", assignmentIds).order("teslim_tarihi").returns<Submission[]>()
    : null;
  const enrolledIds = new Set(enrollments.data?.map((item) => item.ogrenci_id));
  const availableStudents = people?.data?.filter((person) => person.rol === "ogrenci" && !enrolledIds.has(person.id)) ?? [];

  return (
    <Portal profile={profile}>
      <CourseWorkspace title={course.ad} instructor={instructor.data ? fullName(instructor.data) : undefined}
        path={`/dersler/${id}`} back={{ href: "/dersler", label: "Ders kataloğu" }}
        sections={sections} section={section} weeks={numbers.map((number) => ({ number, title: weeklyByNumber.get(number)?.baslik }))}
        week={week}>
        <Notice message={mesaj} error={hata === "1"} />
        {(instructor.error || enrollments.error || assignments?.error || people?.error || submissions?.error || history?.error)
          && <Notice error message="Bazı ders bilgileri yüklenemedi." />}
        {section === "genel" && (
          <section className="portal-card">
            <h2>Ders hakkında</h2>
            <p className="portal-copy">{course.aciklama || "Bu derse henüz bir açıklama eklenmedi."}</p>
          </section>
        )}

        {section === "genel" && student && !enrollments.error && (
          <section className="portal-card">
            <h2>Ders kaydı</h2>
            {enrolled ? <p>Bu derse kayıtlısın.</p> : (
              <form className="portal-form" action={addEnrollment.bind(null, id)}>
                <p>Haftalık ders içeriklerine, materyallere ve ödevlere erişmek için derse kaydol.</p>
                <button>Derse kaydol</button>
              </form>
            )}
          </section>
        )}

        {!section && canView && <CourseWeeklyPlan courseId={id} week={weeklyByNumber.get(week)} number={week}
          canEdit={teacher} errorCode={weekly?.error?.code} loadError={Boolean(weekly?.error)} />}

        {section === "yonet" && (
          <>
          <div className="portal-grid">
            <section className="portal-card">
              {admin ? (
                <>
                  <h2>Öğretmen ata</h2>
                  {people?.data && <TeacherAssignmentForm course={course} teachers={people.data.filter((person) => person.rol === "ogretmen")} />}
                </>
              ) : (
                <>
                  <h2>Ders bilgilerini düzenle</h2>
                  <CourseForm course={course} />
                </>
              )}
            </section>
            <section className="portal-card">
              <h2>Kayıtlı öğrenciler</h2>
              {enrollments?.data?.length === 0 && <p>Henüz öğrenci kaydı yok.</p>}
              <ul className="portal-list">
                {enrollments?.data?.map(({ ogrenci_id, kullanicilar }) => (
                  <li className="portal-row" key={ogrenci_id}>
                    <span>{kullanicilar ? fullName(kullanicilar) : "Öğrenci bilgisi görünmüyor"}</span>
                    {admin && (
                      <form action={removeEnrollment.bind(null, id, ogrenci_id)}>
                        <button className="portal-danger">Kaydı kaldır</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {admin && availableStudents.length > 0 && (
                <form className="portal-form" action={addEnrollment.bind(null, id)}>
                  <label>Öğrenci
                    <select name="ogrenci_id" defaultValue="" required>
                      <option value="" disabled>Öğrenci seç</option>
                      {availableStudents.map((person) => <option value={person.id} key={person.id}>{fullName(person)}</option>)}
                    </select>
                  </label>
                  <button>Öğrenciyi kaydet</button>
                </form>
              )}
            </section>
          </div>
          {teacher && !weekly?.error && (
            <details className="portal-card weekly-edit">
              <summary>Döneme ek hafta ekle</summary>
              <WeekForm courseId={id} />
            </details>
          )}
          </>
        )}

        {section === "odevler" && teacher && (
          <section className="portal-card">
            <h2>Yeni ödev</h2>
            <form className="portal-form" action={createAssignment.bind(null, id)}>
              <div className="portal-pair">
                <label>Başlık<input name="baslik" maxLength={120} required /></label>
                <label>Son teslim (Türkiye saati)<input type="datetime-local" name="son_teslim" required /></label>
              </div>
              <label>Açıklama<textarea name="aciklama" rows={3} maxLength={4000} required /></label>
              <button>Ödevi yayımla</button>
            </form>
          </section>
        )}

        {section === "odevler" && (
          <section className="portal-section">
            <h2>Ödevler</h2>
            {assignments?.data?.length === 0 && <p className="portal-card">Bu ders için henüz ödev yok.</p>}
            <ul className="portal-stack">
              {assignments?.data?.map((assignment) => {
                const entries = submissions?.data?.filter((submission) => submission.odev_id === assignment.id) ?? [];
                return (
                  <li className="portal-card" id={`odev-${assignment.id}`} key={assignment.id}>
                    <h3>{assignment.baslik}</h3>
                    <p className="portal-meta">Son teslim · {formatDate(assignment.son_teslim)}</p>
                    {assignment.aciklama && <p className="portal-copy">{assignment.aciklama}</p>}
                    {student && enrolled && entries.length === 0 && !submissions?.error && (
                      <form className="portal-form" action={submitAssignment.bind(null, id, String(assignment.id))}>
                        <p className="portal-meta">Son teslim tarihinden sonra da teslim yapabilirsin.</p>
                        <label>Teslim metni veya bağlantı<textarea name="icerik" rows={3} maxLength={8000} required /></label>
                        <label>Ek dosya (isteğe bağlı, en fazla 4 MB)<input type="file" name="dosya" /></label>
                        <button>Ödevi teslim et</button>
                      </form>
                    )}
                    {(admin || teacher) && !submissions?.error && entries.length === 0 && <p>Henüz teslim yapılmadı.</p>}
                    <ul className="portal-list">
                      {entries.map((submission) => (
                        <li key={submission.id}>
                          <h4>{student ? "Teslimin" : submission.ogrenci_adi}</h4>
                          <SubmissionDetails submission={submission} />
                          {teacher && (
                            <form className="portal-inline" action={gradeSubmission.bind(null, id, String(submission.id))}>
                              <label>Puan
                                <input name="puan" type="number" min={0} max={100} defaultValue={submission.puan ?? undefined} required />
                              </label>
                              <button>Puanı kaydet</button>
                            </form>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </CourseWorkspace>
    </Portal>
  );
}
