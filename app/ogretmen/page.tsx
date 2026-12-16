import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CourseForm } from "@/app/ui/course-form";
import { Notice, Portal, type PageQuery } from "@/app/ui/portal";
import { requirePortalSession, rolePanels, type Course } from "@/lib/portal";

export const instant = false;

export default async function TeacherPage({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const { db, profile, user } = await requirePortalSession();
  if (profile.rol !== "ogretmen") redirect(rolePanels[profile.rol].href);

  const [{ mesaj, hata }, courses] = await Promise.all([
    searchParams,
    db.from("dersler").select("id, ad, aciklama").eq("ogretmen_id", user.id)
      .order("ad").returns<Pick<Course, "id" | "ad" | "aciklama">[]>(),
  ]);

  return (
    <Portal profile={profile} title="Öğretmen paneli" intro="Derslerini aç, ödevleri yayımla ve teslimleri değerlendir.">
      <Notice message={mesaj} error={hata === "1"} />
      {courses.error && <Notice error message="Derslerin şu anda yüklenemedi." />}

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
    </Portal>
  );
}
