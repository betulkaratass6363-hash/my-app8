import Link from "next/link";
import { connection } from "next/server";
import { DashboardBars, DashboardMetrics } from "@/app/ui/dashboard";
import { summarizeScores } from "@/lib/dashboard";
import { demoAdministrator, demoCourses, demoRoleCounts, demoStudent, demoTeacher } from "@/lib/demo-data";

export const instant = false;

const views = [
  { id: "ogrenci", label: "Öğrenci" },
  { id: "ogretmen", label: "Öğretmen" },
  { id: "yonetici", label: "Yönetici" },
] as const;

type DemoRole = (typeof views)[number]["id"];

const titles = {
  ogrenci: { heading: "Öğrenci paneli", account: demoStudent },
  ogretmen: { heading: "Öğretmen paneli", account: demoTeacher },
  yonetici: { heading: "Yönetim paneli", account: demoAdministrator },
};

export default async function DemoPage({ searchParams }: {
  searchParams: Promise<{ rol?: string | string[] }>;
}) {
  await connection();
  const { rol } = await searchParams;
  const active: DemoRole = views.find(({ id }) => id === rol)?.id ?? "ogrenci";
  const { heading, account } = titles[active];
  const courses = demoCourses.filter((course) => {
    if (active === "ogrenci") return course.roster.includes(demoStudent);
    if (active === "ogretmen") return course.teacher === demoTeacher;
    return true;
  });
  const tasks = courses.flatMap((course) => course.assignments.map((assignment) => ({ ...assignment, code: course.code })));
  const studentTasks = tasks.map((task) => ({
    ...task,
    submission: task.submissions.find((submission) => submission.student === demoStudent),
  }));
  const submissions = tasks.flatMap((task) => task.submissions);
  const visibleSubmissions = active === "ogrenci" ? submissions.filter((item) => item.student === demoStudent) : submissions;
  const scores = summarizeScores(visibleSubmissions.map(({ score }) => ({ puan: score })));
  const enrolled = courses.reduce((sum, course) => sum + course.roster.length, 0);
  const metrics = active === "ogrenci"
    ? [
      { label: "Kayıtlı ders", value: courses.length },
      { label: "Teslim bekleyen ödev", value: studentTasks.filter((task) => !task.submission).length },
      { label: "Puanlanan teslim", value: scores.graded },
      { label: "Puan ortalaması", value: scores.average, detail: "/ 100" },
    ]
    : [
      { label: "Ders", value: courses.length },
      { label: "Ders kaydı", value: enrolled },
      { label: "Ödev", value: tasks.length },
      { label: active === "yonetici" ? "Teslim" : "Puan bekleyen teslim", value: active === "yonetici" ? submissions.length : scores.pending },
    ];

  return (
    <div className="portal demo">
      <header className="portal-header">
        <div className="portal-wrap portal-bar">
          <Link className="portal-brand" href="/">Kampüs Portalı</Link>
          <nav aria-label="Site menüsü">
            <Link href="/dersler">Dersler</Link>
            <Link href="/giris">Oturum aç →</Link>
          </nav>
        </div>
      </header>
      <main className="portal-wrap portal-main">
        <section aria-labelledby="demo-heading" className="demo-intro">
          <p className="demo-label">Örnek kampüs</p>
          <h1 id="demo-heading">{heading}</h1>
          <p>{account} · Örnek hesap</p>
          <p className="demo-disclosure">Bu sayfadaki dersler, kişiler ve puanlar sunum verisidir. Bir rol seçerek örnek ekranları inceleyebilirsin.</p>
        </section>
        <nav className="demo-views" aria-label="Örnek rol seçimi">
          {views.map((view) => (
            <Link key={view.id} href={`/ornek?rol=${view.id}`} aria-current={active === view.id ? "page" : undefined}>
              {view.label}
            </Link>
          ))}
        </nav>
        <DashboardMetrics metrics={metrics} />
        <div className="portal-dashboard-grid">
          {active === "ogrenci" ? (
            <>
              <DashboardBars id="ornek-puanlar" title="Puan geçmişi" description="Örnek teslimlerin 100 üzerinden puanı." max={100}
                rows={studentTasks.flatMap((task) => task.submission?.score == null ? [] : [
                  { key: task.id, label: task.title, value: task.submission.score, detail: task.code },
                ])} empty="Puanlanmış teslim yok." />
              <section className="portal-card">
                <h2>Teslim bekleyenler</h2>
                <ul className="portal-list">
                  {studentTasks.filter((task) => !task.submission).map((task) => (
                    <li key={task.id}>
                      <h3>{task.title}</h3>
                      <p className="portal-meta">{task.code} · {task.due}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <>
              <DashboardBars id="ornek-kayitlar" title="Derslere göre kayıt" description="Her dersteki örnek öğrenci sayısı."
                rows={courses.map((course) => ({ key: course.code, label: course.name, value: course.roster.length }))}
                empty="Kayıt yok." />
              <DashboardBars id="ornek-dagilim" title={active === "yonetici" ? "Kullanıcı rolleri" : "Teslim durumu"}
                description={active === "yonetici" ? "Örnek kampüsteki hesap dağılımı." : "Atanmış derslerdeki örnek teslimler."}
                rows={active === "yonetici" ? demoRoleCounts : [
                  { key: "puanlandi", label: "Puanlandı", value: scores.graded },
                  { key: "bekliyor", label: "Puan bekliyor", value: scores.pending },
                ]} empty="Veri yok." />
            </>
          )}
        </div>
        <section className="portal-card" aria-labelledby="demo-courses-heading">
          <h2 id="demo-courses-heading">{active === "ogrenci" ? "Kayıtlı örnek dersler" : "Örnek dersler"}</h2>
          <div className="weekly-timeline">
            {courses.map((course, index) => (
              <details className="weekly-item demo-course" key={course.code} open={index === 0 ? true : undefined}>
                <summary>
                  <span className="weekly-number">{course.code}</span>
                  <span className="weekly-title">{course.name}</span>
                  <span className="weekly-count">{course.teacher} · {course.weeks.length} hafta</span>
                </summary>
                <div className="weekly-content demo-course-details">
                  <div>
                    <h3>Haftalık ders planı</h3>
                    <ol className="demo-weeks">{course.weeks.map((topic) => <li key={topic}>{topic}</li>)}</ol>
                    {course.code === "WEB 203" && (
                      <a className="portal-link" href="/ornek/veri-modeli.pdf" download>ER diyagramları slaydını indir (PDF)</a>
                    )}
                  </div>
                  <div>
                    <h3>Ödevler ve teslimler</h3>
                    <ul className="portal-list">
                      {course.assignments.map((task) => {
                        const student = task.submissions.find((item) => item.student === demoStudent);
                        return (
                          <li key={task.id}>
                            <h4>{task.title}</h4>
                            <p className="portal-meta">{task.due} · {active === "ogrenci"
                              ? (student ? (student.score === null ? "Puan bekleniyor" : `${student.score}/100`) : "Teslim bekleniyor")
                              : `${task.submissions.length} teslim`}</p>
                            {active !== "ogrenci" && task.submissions[0] && (
                              <p className="portal-meta">Örnek teslim · {task.submissions[0].student}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
