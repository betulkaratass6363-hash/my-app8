import assert from "node:assert/strict";
import test from "node:test";
import { courseEnrollments, summarizeScores } from "../lib/dashboard.ts";
import { readAllRows } from "../lib/read-all-rows.ts";
import { demoCourses, demoStudent } from "../lib/demo-data.ts";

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
  assert.equal(demoCourses.reduce((count, course) => count + course.weeks.length, 0), 30);
  const enrolled = demoCourses.filter((course) => course.roster.includes(demoStudent));
  assert.equal(enrolled.length, 3);
  assert.equal(enrolled.flatMap((course) => course.assignments)
    .filter((task) => task.submissions.some((item) => item.student === demoStudent && item.score !== null)).length, 3);
});
