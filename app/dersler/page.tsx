import Link from "next/link";
import { connection } from "next/server";
import { CourseForm } from "@/app/ui/course-form";
import { Notice, Portal, type PageQuery } from "@/app/ui/portal";
import { fullName, getPortalSession, type Course, type Profile } from "@/lib/portal";
import { readAllRows } from "@/lib/read-all-rows";

export const instant = false;

export default async function Dersler({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const [session, { mesaj, hata }] = await Promise.all([getPortalSession(), searchParams]);
  if (session.status !== "ready") {
    return (
      <main className="auth-page portal">
        <div className="auth-card">
          <Link className="portal-link" href="/">← Ana sayfa</Link>
          <h1>Dersler</h1>
          <p>{session.status === "setup"
            ? "Ders listesi için Supabase bağlantısı henüz ayarlanmadı."
            : "Ders kataloğunu görmek için portal hesabınla oturum aç."}</p>
          <Link className="portal-button" href="/giris">Oturum aç →</Link>
        </div>
      </main>
    );
  }

  const { db, profile } = session;
  const [courses, teachers] = await Promise.all([
    readAllRows((from, to) => db.from("dersler").select("id, ad, aciklama, ogretmen_id", { count: "exact" })
      .order("ad").order("id").range(from, to).returns<Course[]>()),
    readAllRows((from, to) => db.from("kullanicilar").select("id, ad, soyad", { count: "exact" })
      .eq("rol", "ogretmen").order("ad").order("id").range(from, to)
      .returns<Pick<Profile, "id" | "ad" | "soyad">[]>()),
  ]);
  const teacherNames = new Map(teachers.data?.map((teacher) => [teacher.id, fullName(teacher)]));

  return (
    <Portal profile={profile} title="Ders kataloğu" intro="Dersleri ve dersi veren öğretmenleri görüntüle.">
      <Notice message={mesaj} error={hata === "1"} />
      {(courses.error || teachers.error) && <Notice error message="Ders bilgileri yüklenemedi. Supabase tablolarını ve bağlantıyı kontrol et." />}
      {courses.data?.length === 0 && (
        <div className="portal-card">
          <p>Henüz ders oluşturulmamış.</p>
          <Link href="/ornek" className="portal-link">Örnek dersleri incele →</Link>
        </div>
      )}
      <ul className="portal-grid">
        {courses.data?.map((course) => (
          <li className="portal-card" key={course.id}>
            <h2><Link className="portal-link" href={`/dersler/${course.id}`}>{course.ad} →</Link></h2>
            <p className="portal-meta">{teacherNames.get(course.ogretmen_id) ?? "Öğretmen bilgisi alınamadı"}</p>
            {course.aciklama && <p className="portal-copy">{course.aciklama}</p>}
          </li>
        ))}
      </ul>
      {profile.rol !== "ogrenci" && (
        <section className="portal-card portal-section">
          <h2>Yeni ders</h2>
          <CourseForm teachers={profile.rol === "yonetici" ? (teachers.data ?? []) : undefined} />
        </section>
      )}
    </Portal>
  );
}
