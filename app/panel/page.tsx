import Link from "next/link";
import { connection } from "next/server";
import { updateRole } from "@/app/portal-actions";
import { Notice, Portal, SubmissionDetails, type PageQuery } from "@/app/ui/portal";
import { fullName, requirePortalSession, roleLabels, type Profile, type Role, type Submission } from "@/lib/portal";

export const instant = false;

export default async function Panel({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const [{ db, user, profile }, { mesaj, hata }] = await Promise.all([requirePortalSession(), searchParams]);
  const [people, courses, submissions] = await Promise.all([
    profile.rol === "yonetici"
      ? db.from("kullanicilar").select("id, ad, soyad, rol").order("ad").returns<Profile[]>()
      : null,
    profile.rol === "ogrenci"
      ? db.from("kayitlar").select("dersler(id, ad)").eq("ogrenci_id", user.id)
        .returns<{ dersler: { id: number; ad: string } | null }[]>()
      : profile.rol === "ogretmen"
        ? db.from("dersler").select("id, ad").eq("ogretmen_id", user.id)
          .returns<{ id: number; ad: string }[]>().then((result) => ({
            ...result, data: result.data?.map((dersler) => ({ dersler })),
          }))
        : null,
    profile.rol === "ogrenci"
      ? db.from("teslimler").select("*, odevler(baslik, ders_id)").eq("ogrenci_id", user.id)
        .order("teslim_tarihi", { ascending: false })
        .returns<(Submission & { odevler: { baslik: string; ders_id: number } | null })[]>()
      : null,
  ]);

  return (
    <Portal profile={profile} title={`Merhaba, ${profile.ad}`} intro="Derslerini ve hesabına açık işlemleri buradan yönet.">
      <Notice message={mesaj} error={hata === "1"} />
      {(people?.error || courses?.error || submissions?.error) && <Notice error message="Bazı bilgiler yüklenemedi." />}

      {courses && (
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
      )}

      {submissions && (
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
      )}

      {people && (
        <>
          <section className="portal-card">
            <h2>Ders yönetimi</h2>
            <p>Ders açmak, öğretmen atamak, kayıtları ve teslimleri incelemek için ders kataloğunu kullan.</p>
            <Link className="portal-button" href="/dersler">Ders kataloğu</Link>
          </section>
          <section className="portal-card">
            <h2>Kullanıcılar ve roller</h2>
            <ul className="portal-list">
              {people.data?.map((person) => (
                <li className="portal-row" key={person.id}>
                  <div><h3>{fullName(person)}</h3><p className="portal-meta">{roleLabels[person.rol]}</p></div>
                  <form className="portal-inline" action={updateRole.bind(null, person.id)}>
                    <select aria-label={`${fullName(person)} için rol`} name="rol" defaultValue={person.rol}>
                      {(Object.keys(roleLabels) as Role[]).map((role) => (
                        <option key={role} value={role}>{roleLabels[role]}</option>
                      ))}
                    </select>
                    <button>Rolü kaydet</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Portal>
  );
}
