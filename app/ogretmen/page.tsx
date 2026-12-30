import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prepareSampleCourses } from "@/app/portal-actions";
import { CourseForm } from "@/app/ui/course-form";
import { DashboardBars, DashboardMetrics } from "@/app/ui/dashboard";
import { Notice, Portal, type PageQuery } from "@/app/ui/portal";
import { courseEnrollments, summarizeScores } from "@/lib/dashboard";
import { requirePortalSession, rolePanels, type Course } from "@/lib/portal";
import { readAllRows } from "@/lib/read-all-rows";

export const instant = false;

export default async function TeacherPage({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const { db, profile, user } = await requirePortalSession();
  if (profile.rol !== "ogretmen") redirect(rolePanels[profile.rol].href);

  const [{ mesaj, hata }, courses, enrollments, submissions] = await Promise.all([
    searchParams,
    readAllRows((from, to) => db.from("dersler").select("id, ad, aciklama", { count: "exact" })
      .eq("ogretmen_id", user.id).order("ad").order("id").range(from, to)
      .returns<Pick<Course, "id" | "ad" | "aciklama">[]>()),
    readAllRows((from, to) => db.from("kayitlar").select("ders_id", { count: "exact" })
      .order("ders_id").order("ogrenci_id").range(from, to).returns<{ ders_id: number }[]>()),
    readAllRows((from, to) => db.from("teslimler").select("puan", { count: "exact" })
      .order("id").range(from, to).returns<{ puan: number | null }[]>()),
  ]);
  const scores = submissions.data && summarizeScores(submissions.data);

  return (
    <Portal profile={profile} title="Öğretmen paneli" intro="Derslerini aç, ödevleri yayımla ve teslimleri değerlendir.">
      <Notice message={mesaj} error={hata === "1"} />
      {courses.error && <Notice error message="Derslerin şu anda yüklenemedi." />}
      {(enrollments.error || submissions.error) && <Notice error message="Bazı ders istatistikleri yüklenemedi." />}
      <DashboardMetrics metrics={[
        { label: "Derslerim", value: courses.data?.length ?? null },
        { label: "Ders kayıtları", value: enrollments.data?.length ?? null },
        { label: "Puan bekleyen teslim", value: scores?.pending ?? null },
        { label: "Puanlanan teslim", value: scores?.graded ?? null },
      ]} />
      <div className="portal-dashboard-grid">
        {courses.data && enrollments.data && (
          <DashboardBars id="ders-kayit-grafigi" title="Derslere göre kayıtlar" description="Sana atanmış derslerdeki kayıt sayısı."
            rows={courseEnrollments(courses.data, enrollments.data)} empty="Ders eklediğinde kayıtlar burada görünür." />
        )}
        {scores && (
          <DashboardBars id="teslim-grafigi" title="Teslim durumu" description="Derslerindeki teslimlerin değerlendirme durumu."
            rows={scores.graded + scores.pending > 0 ? [
              { key: "graded", label: "Puanlandı", value: scores.graded },
              { key: "pending", label: "Puan bekliyor", value: scores.pending },
            ] : []} empty="Henüz öğrenci teslimi yok." />
        )}
      </div>

      <div className="portal-dashboard-grid">
        <section className="portal-card" aria-labelledby="my-courses-heading">
          <h2 id="my-courses-heading">Derslerim</h2>
          <p>Kayıtlı öğrencileri, ödevleri ve teslimleri görmek için dersini aç.</p>
          {courses.data?.length === 0 && <p>Henüz sana atanmış bir ders yok.</p>}
          <ul className="portal-list">
            {courses.data?.map((course) => (
              <li key={course.id}>
                <h3><Link className="portal-link" href={`/dersler/${course.id}`}>{course.ad} →</Link></h3>
                {course.aciklama && <p className="portal-copy">{course.aciklama}</p>}
              </li>
            ))}
          </ul>
          <Link className="portal-link" href="/dersler">Tüm dersleri görüntüle</Link>
        </section>
        <section className="portal-card" aria-labelledby="new-course-heading">
          <h2 id="new-course-heading">Yeni ders</h2>
          <CourseForm dashboard />
        </section>
      </div>
      <section className="portal-card" aria-labelledby="sample-course-heading">
        <h2 id="sample-course-heading">Örnek derslerle başla</h2>
        <p>Üç örnek derse toplam 15 haftalık konu ve 6 ödev eklenir. Dersler katalogda örnek olarak görünür.</p>
        <form className="portal-form" action={prepareSampleCourses}>
          <button>Örnek dersleri ekle</button>
        </form>
        <Link className="portal-link" href="/ornek?rol=ogretmen">Örnek öğretmen paneline bak →</Link>
      </section>
    </Portal>
  );
}
