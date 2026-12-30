import type { CSSProperties } from "react";
import { formatMetric } from "@/lib/dashboard";

export function DashboardMetrics({ metrics }: {
  metrics: { label: string; value: number | null; detail?: string }[];
}) {
  return (
    <dl className="dashboard-metrics" aria-label="Panel özeti">
      {metrics.map(({ label, value, detail }) => (
        <div className="dashboard-stat" key={label}>
          <dt>{label}</dt>
          <dd>{formatMetric(value)}{detail && <small>{detail}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

type Bar = { key: string; label: string; value: number; detail?: string };

function BarRows({ rows, max }: { rows: Bar[]; max: number }) {
  return (
    <ul className="dashboard-bars">
      {rows.map(({ key, label, value, detail }, index) => (
        <li key={key}>
          <div className="dashboard-bar-caption">
            <span>{label}{detail && <small>{detail}</small>}</span>
            <strong>{formatMetric(value)}</strong>
          </div>
          <div className="dashboard-bar-track" aria-hidden="true">
            <div className="dashboard-bar-fill" style={{
              "--bar-width": `${Math.min(100, 100 * value / max)}%`,
              "--bar-delay": `${Math.min(index, 7) * 50}ms`,
            } as CSSProperties} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardBars({ id, title, description, rows, max, empty }: {
  id: string;
  title: string;
  description: string;
  rows: Bar[];
  max?: number;
  empty: string;
}) {
  const scale = max ?? rows.reduce((largest, row) => Math.max(largest, row.value), 1);

  return (
    <section className="portal-card dashboard-chart" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className="portal-meta">{description}</p>
      {rows.length === 0 ? <p className="dashboard-empty">{empty}</p> : (
        <BarRows rows={rows.slice(0, 6)} max={scale} />
      )}
      {rows.length > 6 && (
        <details className="dashboard-chart-details">
          <summary>{rows.length - 6} kaydı daha göster</summary>
          <BarRows rows={rows.slice(6)} max={scale} />
        </details>
      )}
    </section>
  );
}
