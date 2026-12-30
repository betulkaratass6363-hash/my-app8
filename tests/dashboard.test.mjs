import assert from "node:assert/strict";
import test from "node:test";
import { courseEnrollments, summarizeScores } from "../lib/dashboard.ts";
import { readAllRows } from "../lib/read-all-rows.ts";
import { demoCourses, demoStudent } from "../lib/demo-data.ts";
import { demoPractice } from "../lib/demo-syllabi.ts";
import { courseHref, parseCourseWeek, termWeeks } from "../lib/course-workspace.ts";

test("Sıfır puan değerlendirmeye katılır ve bekleyen teslim ayrılır", () => {
  assert.deepEqual(summarizeScores([{ puan: 0 }, { puan: null }, { puan: 100 }]), {
    graded: 2, pending: 1, average: 50,
  });
  assert.equal(summarizeScores([]).average, null);
});

test("Ders kayıtları sayılır ve boş dersler grafikte korunur", () => {
  assert.deepEqual(courseEnrollments(
    [{ id: 1, ad: "İlk ders" }, { id: 2, ad: "İkinci ders" }],
    [{ ders_id: 2 }, { ders_id: 2 }],
  ), [
    { key: "2", label: "İkinci ders", value: 2 },
    { key: "1", label: "İlk ders", value: 0 },
  ]);
});

test("Sunucu satır sınırı istenenden düşük olduğunda sayfalama tamamlanır", async () => {
  const actual = [1, 2, 3, 4, 5];
  const result = await readAllRows(async (from) => ({
    data: actual.slice(from, from + 2), count: actual.length, error: null,
  }));
  assert.deepEqual(result, { data: actual, error: null });
});

test("Örnek ders planı ve öğrenci puanları tutarlı", () => {
  assert.equal(demoCourses.length, 6);
  assert.equal(new Set(demoCourses.map((course) => course.slug)).size, demoCourses.length);
  for (const course of demoCourses) {
    assert.equal(course.weeks.length, termWeeks);
    assert.equal(new Set(course.weeks.map(({ title }) => title)).size, termWeeks);
    assert.ok(course.weeks.every(({ activity }) => activity.length > 30));
    assert.ok(demoPractice[course.code][1].length > 0);
    for (const questions of Object.values(demoPractice[course.code])) {
      for (const question of questions) assert.ok(question.choices[question.correct]);
    }
  }
  const enrolled = demoCourses.filter((course) => course.roster.includes(demoStudent));
  assert.equal(enrolled.length, 3);
  assert.equal(enrolled.flatMap((course) => course.assignments)
    .filter((task) => task.submissions.some((item) => item.student === demoStudent && item.score !== null)).length, 3);
});

test("Ders bağlantıları hafta aralığını ve örnek rolü korur", () => {
  assert.equal(parseCourseWeek("14"), 14);
  assert.equal(parseCourseWeek("52"), 52);
  assert.equal(parseCourseWeek("53"), undefined);
  assert.equal(parseCourseWeek(["1", "2"]), undefined);
  assert.equal(courseHref("/ornek/web-203", { week: 2, role: "ogretmen" }), "/ornek/web-203?hafta=2&rol=ogretmen");
});
