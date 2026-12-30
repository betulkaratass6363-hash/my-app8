export const termWeeks = 14;
export const maxCourseWeek = 52;

export function parseCourseWeek(value: string | string[] | undefined) {
  return typeof value === "string" && /^(?:[1-9]|[1-4]\d|5[0-2])$/.test(value)
    ? Number(value)
    : undefined;
}

export function courseHref(path: string, options: { week?: number; section?: string; role?: string } = {}) {
  const query = new URLSearchParams();
  if (options.week) query.set("hafta", String(options.week));
  if (options.section) query.set("bolum", options.section);
  if (options.role) query.set("rol", options.role);
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
