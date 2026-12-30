export function summarizeScores(rows: { puan: number | null }[]) {
  const scores = rows.flatMap(({ puan }) => puan === null ? [] : [puan]);
  return {
    graded: scores.length,
    pending: rows.length - scores.length,
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
  };
}

export function courseEnrollments(courses: { id: number; ad: string }[], rows: { ders_id: number }[]) {
  const totals = new Map<number, number>();
  for (const row of rows) totals.set(row.ders_id, (totals.get(row.ders_id) ?? 0) + 1);
  return courses.map((course) => ({
    key: String(course.id),
    label: course.ad,
    value: totals.get(course.id) ?? 0,
  })).sort((a, b) => b.value - a.value);
}

const numberFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

export function formatMetric(value: number | null) {
  return value === null ? "—" : numberFormat.format(value);
}
