import Link from "next/link";
import type { ReactNode } from "react";
import { courseHref, termWeeks } from "@/lib/course-workspace";
import styles from "./course-workspace.module.css";

export type WorkspaceWeek = { number: number; title?: string };
type Section = { id: string; label: string };

export function CourseWorkspace({ title, code, instructor, path, role, back, sections, section, weeks, week, children }: {
  title: string;
  code?: string;
  instructor?: string;
  path: string;
  role?: string;
  back: { href: string; label: string };
  sections: Section[];
  section?: string;
  weeks: WorkspaceWeek[];
  week: number;
  children: ReactNode;
}) {
  const activeWeek = weeks.findIndex((item) => item.number === week);
  const previous = weeks[activeWeek - 1];
  const next = weeks[activeWeek + 1];
  const published = weeks.filter((item) => item.title).length;
  const weekHref = (number: number) => courseHref(path, { week: number, role });

  return (
    <div className={styles.workspace}>
      <header className={styles.courseHeader}>
        <Link className={styles.back} href={back.href}>← {back.label}</Link>
        {code && <p className={styles.eyebrow}>{code} <span>· Örnek ders</span></p>}
        <h1>{title}</h1>
        <div className={styles.courseMeta}>
          {instructor && <span>{instructor}</span>}
          <span>{termWeeks} haftalık dönem</span>
        </div>
      </header>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <nav aria-label="Ders menüsü" className={styles.menu}>
            {sections.map(({ id, label }) => (
              <Link key={id} href={courseHref(path, { section: id, role })} prefetch={false}
                aria-current={section === id ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
          {weeks.length > 0 && (
            <nav aria-label="Haftalık ders planı" className={styles.weekNav}>
              <div className={styles.weekNavHeader}>
                <h2>Haftalık plan</h2>
                <span>{published}/{weeks.length} yayımlandı</span>
              </div>
              <progress className={styles.progress} value={published} max={weeks.length} aria-label="Yayımlanan haftalar" />
              <ol className={styles.weekList}>
                {weeks.map(({ number, title: topic }) => (
                  <li key={number}>
                    <Link href={weekHref(number)} aria-current={!section && week === number ? "page" : undefined}
                      aria-label={`${number}. hafta${topic ? ` · ${topic}` : " · Konu bekleniyor"}`} prefetch={false}>
                      <span className={styles.weekNumber}>{String(number).padStart(2, "0")}</span>
                      <span className={styles.weekTitle}>{topic ?? `${number}. hafta`}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </aside>
        <div className={styles.content}>
          {children}
          {!section && activeWeek >= 0 && (
            <nav className={styles.pager} aria-label="Haftalar arasında ilerle">
              {previous && <Link href={weekHref(previous.number)} className={styles.previous} prefetch={false}>← {previous.number}. hafta</Link>}
              {next && <Link href={weekHref(next.number)} prefetch={false}>{next.number}. hafta →</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

export function WeekHeader({ number, title, children }: { number: number; title: string; children?: ReactNode }) {
  return (
    <header key={number} className={styles.weekHeader} id="haftalik-plan">
      <p className={styles.eyebrow}>{number}. hafta</p>
      <h2>{title}</h2>
      {children}
    </header>
  );
}

export function CourseCard({ href, title, instructor, description, code, heading: Heading = "h3" }: {
  href: string; title: string; instructor?: string; description?: string | null; code?: string; heading?: "h2" | "h3";
}) {
  return (
    <li className={styles.catalogItem}>
      <Link href={href} prefetch={false} className={styles.courseCard} aria-label={`${title} dersini aç`}>
        <div className={styles.cardMeta}>{code && <span>{code}</span>}<span>{termWeeks} hafta</span></div>
        <Heading>{title}</Heading>
        {instructor && <p className={styles.instructor}>{instructor}</p>}
        {description && <p className={styles.description}>{description}</p>}
        <span className={styles.openCourse}>Dersi aç <span aria-hidden="true">↗</span></span>
      </Link>
    </li>
  );
}
