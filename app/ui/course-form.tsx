import { assignTeacher, saveCourse } from "@/app/portal-actions";
import { fullName, type Course, type Profile } from "@/lib/portal";

type Teacher = Pick<Profile, "id" | "ad" | "soyad">;

function TeacherSelect({ teachers, selected = "" }: { teachers: Teacher[]; selected?: string }) {
  return (
    <label>
      Öğretmen
      <select aria-label="Dersi verecek öğretmen" name="ogretmen_id" defaultValue={selected} required>
        <option disabled value="">Öğretmen seç</option>
        {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{fullName(teacher)}</option>)}
      </select>
    </label>
  );
}

export function CourseForm({ course, teachers, dashboard = false }: {
  course?: Course;
  teachers?: Teacher[];
  dashboard?: boolean;
}) {
  if (teachers?.length === 0) return <p>Ders atamak için önce bir kullanıcıya öğretmen rolü ver.</p>;
  return (
    <form className="portal-form" action={saveCourse.bind(null, course ? String(course.id) : null, dashboard)}>
      <label>Ders adı<input name="ad" defaultValue={course?.ad} maxLength={120} required /></label>
      <label>Açıklama<textarea name="aciklama" defaultValue={course?.aciklama} maxLength={2000} rows={3} /></label>
      {teachers && <TeacherSelect teachers={teachers} />}
      <button>{course ? "Değişiklikleri kaydet" : "Ders oluştur"}</button>
    </form>
  );
}

export function TeacherAssignmentForm({ course, teachers }: { course: Course; teachers: Teacher[] }) {
  if (teachers.length === 0) return <p>Öğretmen atamak için önce bir kullanıcıya öğretmen rolü ver.</p>;
  return (
    <form className="portal-form" action={assignTeacher.bind(null, String(course.id))}>
      <TeacherSelect teachers={teachers} selected={course.ogretmen_id} />
      <button>Öğretmeni kaydet</button>
    </form>
  );
}
