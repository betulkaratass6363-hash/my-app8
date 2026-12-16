import { saveCourse } from "@/app/portal-actions";
import { fullName, type Course, type Profile } from "@/lib/portal";

export function CourseForm({ course, teachers, dashboard = false }: {
  course?: Course;
  teachers?: Pick<Profile, "id" | "ad" | "soyad">[];
  dashboard?: boolean;
}) {
  if (teachers?.length === 0) return <p>Ders atamak için önce bir kullanıcıya öğretmen rolü ver.</p>;
  return (
    <form className="portal-form" action={saveCourse.bind(null, course ? String(course.id) : null, dashboard)}>
      <label>Ders adı<input name="ad" defaultValue={course?.ad} maxLength={120} required /></label>
      <label>Açıklama<textarea name="aciklama" defaultValue={course?.aciklama} maxLength={2000} rows={3} /></label>
      {teachers && (
        <label>
          Öğretmen
          <select aria-label="Dersi verecek öğretmen" name="ogretmen_id" defaultValue={course?.ogretmen_id ?? ""} required>
            <option disabled value="">Öğretmen seç</option>
            {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{fullName(teacher)}</option>)}
          </select>
        </label>
      )}
      <button>{course ? "Değişiklikleri kaydet" : "Ders oluştur"}</button>
    </form>
  );
}
