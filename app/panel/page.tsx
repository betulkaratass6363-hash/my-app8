import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DashboardBars, DashboardMetrics } from "@/app/ui/dashboard";
import { Notice, Portal, SubmissionDetails, type PageQuery } from "@/app/ui/portal";
import { summarizeScores } from "@/lib/dashboard";
import { formatDate, requirePortalSession, rolePanels, type Assignment, type Submission } from "@/lib/portal";
import { readAllRows } from "@/lib/read-all-rows";

export const instant = false;

export default async function Panel({ searchParams }: { searchParams: PageQuery }) {
  await connection();
  const [{ db, user, profile }, { mesaj, hata }] = await Promise.all([requirePortalSession(), searchParams]);

  if (profile.rol !== "ogrenci") {
    const { href } = rolePanels[profile.rol];
    if (mesaj) redirect(`${href}?${new URLSearchParams({ mesaj, ...(hata ? { hata } : {}) })}`);
    redirect(href);
  }

  const [courses, submissions, assignments] = await Promise.all([
    readAllRows((from, to) => db.from("kayitlar").select("dersler(id, ad)", { count: "exact" })
      .eq("ogrenci_id", user.id).order("ders_id").range(from, to)
      .returns<{ dersler: { id: number; ad: string } | null }[]>()),
    readAllRows((from, to) => db.from("teslimler").select("*, odevler(baslik, ders_id)", { count: "exact" })
      .eq("ogrenci_id", user.id).order("teslim_tarihi", { ascending: false }).order("id").range(from, to)
      .returns<(Submission & { odevler: { baslik: string; ders_id: number } | null })[]>()),
    readAllRows((from, to) => db.from("odevler").select("id, ders_id, baslik, son_teslim", { count: "exact" })
      .order("son_teslim").order("id").range(from, to)
      .returns<(Pick<Assignment, "id" | "baslik" | "son_teslim"> & { ders_id: number })[]>()),
  ]);
  const scores = submissions.data && summarizeScores(submissions.data);
  const enrolledCourses = new Map(courses.data?.flatMap(({ dersler }) => dersler ? [[dersler.id, dersler.ad]] : []));
  const delivered = new Set(submissions.data?.map((submission) => submission.odev_id));
  const pending = courses.data && submissions.data && assignments.data
    ? assignments.data.filter((assignment) => enrolledCourses.has(assignment.ders_id) && !delivered.has(assignment.id))
    : null;
  const firstSteps = courses.data?.length === 0 && submissions.data?.length === 0;
  const { data: picks } = firstSteps
    ? await db.from("dersler").select("id, ad").order("ad").order("id").limit(3)
      .returns<{ id: number; ad: string }[]>()
    : { data: null };

  return (
    <Portal profile={profile} title={`Merhaba, ${profile.ad}`} intro="Derslerini ve hesabına açık işlemleri buradan yönet.">
      <Notice message={mesaj} error={hata === "1"} />
      {(courses.error || submissions.error || assignments.error) && <Notice error message="Bazı bilgiler yüklenemedi." />}
      {firstSteps && (
        <section className="portal-card dashboard-welcome" aria-labelledby="welcome-heading">
          <div>
            <h2 id="welcome-heading">İlk dersine başla</h2>
            <ol>
              <li>Katalogdan bir ders aç ve <strong>Derse kaydol</strong>’a bas.</li>
              <li>Dersin haftalık konularını, slaytlarını ve ödevlerini aç.</li>
              <li>Teslimlerini ve puanlarını bu panelden takip et.</li>
            </ol>
          </div>
          {picks && picks.length > 0 && (
            <div className="dashboard-welcome-picks">
              <h3>Katalogdan dersler</h3>
              <ul>{picks.map((course) => (
                <li key={course.id}><Link className="portal-link" href={`/dersler/${course.id}`}>{course.ad} →</Link></li>
              ))}</ul>
            </div>
          )}
          <div className="dashboard-welcome-actions">
            <Link className="portal-button" href="/dersler">Ders kataloğunu aç</Link>
            <Link className="portal-link" href="/ornek">Örnek öğrenci panelini gör</Link>
          </div>
        </section>
      )}
      <DashboardMetrics metrics={[
        { label: "Kayıtlı ders", value: courses.data?.length ?? null },
        { label: "Teslim bekleyen ödev", value: pending?.length ?? null },
        { label: "Puanlanan teslim", value: scores?.graded ?? null },
        { label: "Puan ortalaması", value: scores?.average ?? null, detail: "/ 100" },
      ]} />

      <div className="portal-dashboard-grid">
        <section className="portal-card">
          <h2>Teslim bekleyen ödevler</h2>
          {pending?.length === 0 && <p className="dashboard-empty">Kayıtlı derslerinde bekleyen teslim yok.</p>}
          {pending === null && <p className="portal-meta">Ödev listesi şu anda yüklenemedi.</p>}
          <ul className="portal-list">
            {pending?.slice(0, 5).map((assignment) => (
              <li key={assignment.id}>
                <h3><Link className="portal-link" href={`/dersler/${assignment.ders_id}?bolum=odevler#odev-${assignment.id}`}>{assignment.baslik}</Link></h3>
                <p className="portal-meta">{enrolledCourses.get(assignment.ders_id)} · {formatDate(assignment.son_teslim)}</p>
              </li>
            ))}
          </ul>
          {pending && pending.length > 5 && <p className="portal-meta">Diğer ödevleri dersinden açabilirsin.</p>}
        </section>
        {submissions.data && <DashboardBars id="puan-grafigi" title="Puan geçmişi" description="Teslim tarihi sırasıyla 0–100 puan." max={100}
          empty="Puan verilmiş teslimin henüz yok."
          rows={submissions.data.flatMap((submission) => submission.puan === null ? [] : [{
            key: String(submission.id), label: submission.odevler?.baslik ?? "Ödev teslimi",
            detail: formatDate(submission.teslim_tarihi), value: submission.puan,
          }])} />}
      </div>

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
                ? <Link className="portal-link" href={`/dersler/${submission.odevler.ders_id}?bolum=odevler#odev-${submission.odev_id}`}>{submission.odevler.baslik}</Link>
                : "Ödev teslimi"}</h3>
              <SubmissionDetails submission={submission} />
            </li>
          ))}
        </ul>
      </section>
    </Portal>
  );
}
