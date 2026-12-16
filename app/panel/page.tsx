import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Notice, Portal, SubmissionDetails, type PageQuery } from "@/app/ui/portal";
import { requirePortalSession, rolePanels, type Submission } from "@/lib/portal";

export const instant = false;

export default async function Panel({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const [{ db, user, profile }, { mesaj, hata }] = await Promise.all([requirePortalSession(), searchParams]);

  if (profile.rol !== "ogrenci") {
    const { href } = rolePanels[profile.rol];
    if (mesaj) redirect(`${href}?${new URLSearchParams({ mesaj, ...(hata ? { hata } : {}) })}`);
    redirect(href);
  }

  const [courses, submissions] = await Promise.all([
    db.from("kayitlar").select("dersler(id, ad)").eq("ogrenci_id", user.id)
      .returns<{ dersler: { id: number; ad: string } | null }[]>(),
    db.from("teslimler").select("*, odevler(baslik, ders_id)").eq("ogrenci_id", user.id)
      .order("teslim_tarihi", { ascending: false })
      .returns<(Submission & { odevler: { baslik: string; ders_id: number } | null })[]>(),
  ]);

  return (
    <Portal profile={profile} title={`Merhaba, ${profile.ad}`} intro="Derslerini ve hesabına açık işlemleri buradan yönet.">
      <Notice message={mesaj} error={hata === "1"} />
      {(courses.error || submissions.error) && <Notice error message="Bazı bilgiler yüklenemedi." />}

      <section className="portal-card">
        <h2>Derslerim</h2>
        {courses.data?.length === 0 && <p>Henüz listelenecek ders yok.</p>}
        <ul className="portal-list">
          {courses.data?.map(({ dersler }) => dersler && (
            <li key={dersler.id}><Link className="portal-link" href={`/dersler/${dersler.id}`}>{dersler.ad} →</Link></li>
          ))}
        </ul>
        <Link className="portal-button" href="/dersler">Ders kataloğu</Link>
      </section>

      <section className="portal-card">
        <h2>Teslimlerim ve puanlarım</h2>
        {submissions.data?.length === 0 && <p>Henüz ödev teslimin yok.</p>}
        <ul className="portal-list">
          {submissions.data?.map((submission) => (
            <li key={submission.id}>
              <h3>{submission.odevler
                ? <Link className="portal-link" href={`/dersler/${submission.odevler.ders_id}`}>{submission.odevler.baslik}</Link>
                : "Ödev teslimi"}</h3>
              <SubmissionDetails submission={submission} />
            </li>
          ))}
        </ul>
      </section>
    </Portal>
  );
}
