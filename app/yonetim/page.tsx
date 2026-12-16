import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { updateRole } from "@/app/portal-actions";
import { CourseForm } from "@/app/ui/course-form";
import { Notice, Portal, type PageQuery } from "@/app/ui/portal";
import { fullName, requirePortalSession, roleLabels, rolePanels, type Course, type Profile } from "@/lib/portal";

export const instant = false;

export default async function ManagementPage({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const { db, profile } = await requirePortalSession();
  if (profile.rol !== "yonetici") redirect(rolePanels[profile.rol].href);

  const [{ mesaj, hata }, people, courses] = await Promise.all([
    searchParams,
    db.from("kullanicilar").select("id, ad, soyad, rol").order("ad").returns<Profile[]>(),
    db.from("dersler").select("id, ad, ogretmen_id").order("ad").returns<Pick<Course, "id" | "ad" | "ogretmen_id">[]>(),
  ]);
  const teachers = people.data?.filter((person) => person.rol === "ogretmen");
  const teacherNames = new Map(teachers?.map((teacher) => [teacher.id, fullName(teacher)]));

  return (
    <Portal profile={profile} title="Yönetim paneli" intro="Kullanıcı rollerini, dersleri ve öğrenci kayıtlarını yönet.">
      <nav className="portal-section-nav" aria-label="Yönetim bölümleri">
        <a className="portal-link" href="#kullanicilar">Kullanıcılar ve roller</a>
        <a className="portal-link" href="#dersler">Dersler</a>
        <a className="portal-link" href="#yeni-ders">Yeni ders</a>
      </nav>

      <Notice message={mesaj} error={hata === "1"} />
      {(people.error || courses.error) && <Notice error message="Bazı yönetim bilgileri yüklenemedi." />}

      <section id="kullanicilar" className="portal-card" aria-labelledby="users-heading">
        <h2 id="users-heading">Kullanıcılar ve roller</h2>
        <p>Hesap açan kullanıcılara buradan öğretmen veya yönetici rolü verebilirsin.</p>
        {people.data?.length === 0 && <p>Listelenecek kullanıcı yok.</p>}
        <ul className="portal-list">
          {people.data?.map((person) => (
            <li className="portal-row" key={person.id}>
              <div>
                <h3>{fullName(person)}</h3>
                <p className="portal-meta">{roleLabels[person.rol]}</p>
              </div>
              <form className="portal-inline" action={updateRole.bind(null, person.id)}>
                <select aria-label={`${fullName(person)} için rol`} name="rol" defaultValue={person.rol}>
                  {Object.entries(roleLabels).map(([role, label]) => (
                    <option key={role} value={role}>{label}</option>
                  ))}
                </select>
                <button>Rolü kaydet</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <div className="portal-dashboard-grid">
        <section id="dersler" className="portal-card" aria-labelledby="courses-heading">
          <h2 id="courses-heading">Dersler</h2>
          <p>Öğretmeni değiştirmek veya kayıt ve teslimleri incelemek için dersi aç.</p>
          {courses.data?.length === 0 && <p>Henüz ders oluşturulmamış.</p>}
          <ul className="portal-list">
            {courses.data?.map((course) => (
              <li key={course.id}>
                <h3><Link className="portal-link" href={`/dersler/${course.id}`}>{course.ad} →</Link></h3>
                <p className="portal-meta">{teacherNames.get(course.ogretmen_id) ?? "Öğretmen bilgisi alınamadı"}</p>
              </li>
            ))}
          </ul>
        </section>
        <section id="yeni-ders" className="portal-card" aria-labelledby="new-course-heading">
          <h2 id="new-course-heading">Yeni ders</h2>
          {teachers && <CourseForm dashboard teachers={teachers} />}
          {people.error && <p>Öğretmen listesi yüklenince ders oluşturabilirsin.</p>}
        </section>
      </div>
    </Portal>
  );
}
