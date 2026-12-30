import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CourseWorkspace, WeekHeader } from "@/app/ui/course-workspace";
import { DemoQuiz } from "@/app/ui/demo-quiz";
import { parseCourseWeek } from "@/lib/course-workspace";
import { demoCourses, demoStudent } from "@/lib/demo-data";
import { demoPractice } from "@/lib/demo-syllabi";

export const instant = false;

const sections = [
  { id: "genel", label: "Derse genel bakış" },
  { id: "odevler", label: "Ödevler ve teslimler" },
];

export default async function DemoCoursePage({ params, searchParams }: {
  params: Promise<{ ders: string }>;
  searchParams: Promise<{ hafta?: string | string[]; bolum?: string; rol?: string }>;
}) {
  await connection();
  const [{ ders }, { hafta, bolum, rol }] = await Promise.all([params, searchParams]);
  const course = demoCourses.find(({ slug }) => slug === ders);
  if (!course) notFound();

  const role = rol === "yonetici" || rol === "ogretmen" ? rol : "ogrenci";
  const section = sections.find(({ id }) => id === bolum)?.id;
  const number = Math.min(parseCourseWeek(hafta) ?? 1, course.weeks.length);
  const week = course.weeks[number - 1];
  const questions = demoPractice[course.code]?.[number];
  const file = number === 1 ? { title: `${week.title} · Ders notu`, href: `/ornek/${course.slug}-ders-notu.pdf` }
    : course.code === "WEB 203" && number === 2 ? { title: "ER diyagramları · Ders slaytı", href: "/ornek/veri-modeli.pdf" }
    : null;

  return (
    <div className="portal demo">
      <header className="portal-header">
        <div className="portal-wrap portal-bar">
          <Link className="portal-brand" href="/">Kampüs Portalı</Link>
          <nav aria-label="Site menüsü">
            <Link href="/ornek">Örnek kampüs</Link>
            <Link href="/giris">Oturum aç →</Link>
          </nav>
        </div>
      </header>
      <main className="portal-wrap portal-main">
        <CourseWorkspace title={course.name} code={course.code} instructor={course.teacher}
          path={`/ornek/${course.slug}`} role={role} back={{ href: `/ornek?rol=${role}#ornek-dersler`, label: "Örnek dersler" }}
          sections={sections} section={section} weeks={course.weeks.map(({ title }, index) => ({ number: index + 1, title }))}
          week={number}>
          {section === "genel" && (
            <section className="portal-card">
              <h2>Dönem planı</h2>
              <p>{course.weeks.length} hafta, {course.assignments.length} ödev ve ilk hafta için bir PDF ders notu.</p>
              <p className="portal-meta">Örnek ders materyalleri ve alıştırmalar giriş yapmadan kullanılabilir.</p>
            </section>
          )}
          {section === "odevler" && (
            <section className="portal-card">
              <h2>Ödevler ve teslimler</h2>
              <ul className="portal-list">
                {course.assignments.map((task) => {
                  const submission = task.submissions.find((item) => item.student === demoStudent);
                  return (
                    <li key={task.id}>
                      <h3>{task.title}</h3>
                      <p className="portal-meta">{task.due} · {role === "ogrenci"
                        ? (submission ? (submission.score === null ? "Puan bekleniyor" : `${submission.score}/100`) : "Teslim bekleniyor")
                        : `${task.submissions.length} teslim`}</p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {!section && (
            <>
              <WeekHeader number={number} title={week.title} />
              <section className="portal-card">
                <h2>Haftanın çalışması</h2>
                <p>{week.activity}</p>
              </section>
              {file && (
                <section className="portal-card">
                  <h2>Ders materyalleri</h2>
                  <ul className="weekly-files">
                    <li className="weekly-file">
                      <span className="weekly-filetype" aria-hidden="true">PDF</span>
                      <span className="weekly-filename">{file.title}</span>
                      <a className="portal-link" href={file.href} download aria-label={`${file.title} PDF dosyasını indir`}>İndir ↓</a>
                    </li>
                  </ul>
                </section>
              )}
              {questions && <DemoQuiz key={number} questions={questions} />}
            </>
          )}
        </CourseWorkspace>
      </main>
    </div>
  );
}
