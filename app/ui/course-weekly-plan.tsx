import type { SupabaseClient } from "@supabase/supabase-js";
import { saveCourseWeek } from "@/app/portal-actions";
import { WeekHeader } from "@/app/ui/course-workspace";
import { Notice } from "@/app/ui/portal";
import { SlideDownload, SlideUpload } from "@/app/ui/slide-controls";
import type { CourseSlide } from "@/lib/course-materials";
import { maxCourseWeek, termWeeks } from "@/lib/course-workspace";

type CourseWeek = {
  id: number;
  hafta_no: number;
  baslik: string;
  aciklama: string;
  ders_slaytlari: CourseSlide[];
};

export async function readCourseWeeks(db: SupabaseClient, courseId: string) {
  return db.from("ders_haftalari")
    .select("id, hafta_no, baslik, aciklama, ders_slaytlari(id, dosya_adi, dosya_yolu)")
    .eq("ders_id", courseId).order("hafta_no").order("id", { referencedTable: "ders_slaytlari" })
    .returns<CourseWeek[]>();
}

export function WeekForm({ courseId, week, number }: { courseId: string; week?: CourseWeek; number?: number }) {
  return (
    <form className="portal-form" action={saveCourseWeek.bind(null, courseId, week ? String(week.id) : null)}>
      {number ? <input type="hidden" name="hafta_no" value={number} /> : (
        <label>Hafta numarası<input name="hafta_no" type="number" min={termWeeks + 1} max={maxCourseWeek} required /></label>
      )}
      <label>Konu başlığı<input name="baslik" defaultValue={week?.baslik} maxLength={120} required /></label>
      <label>Konu özeti<textarea name="aciklama" defaultValue={week?.aciklama} maxLength={4000} rows={4} /></label>
      <button>{week ? "Konuyu güncelle" : "Haftayı yayımla"}</button>
    </form>
  );
}

export function CourseWeeklyPlan({ courseId, week, number, canEdit, errorCode, loadError }: {
  courseId: string; week?: CourseWeek; number: number; canEdit: boolean; errorCode?: string; loadError: boolean;
}) {
  return (
    <>
      <WeekHeader number={number} title={week?.baslik ?? "Haftalık içerik"}>
        {week?.aciklama && <p className="portal-copy">{week.aciklama}</p>}
      </WeekHeader>
      {loadError ? (
        <Notice error message={errorCode === "42P01" || errorCode === "PGRST205"
          ? "Haftalık içerikler için Supabase haftalık içerik güncellemesi gerekiyor."
          : "Haftalık ders planı şu anda yüklenemedi."} />
      ) : week ? (
        <>
          <section className="portal-card">
            <h2>Ders materyalleri</h2>
            {week.ders_slaytlari.length > 0 ? (
              <ul className="weekly-files">
                {week.ders_slaytlari.map((slide) => <SlideDownload key={slide.id} slide={slide} />)}
              </ul>
            ) : <p className="portal-meta">Bu haftaya henüz PDF veya slayt eklenmedi.</p>}
            {canEdit && <div className="weekly-editor"><SlideUpload key={week.id} weekId={week.id} /></div>}
          </section>
          {canEdit && (
            <details key={week.id} className="portal-card weekly-edit">
              <summary>Konuyu düzenle</summary>
              <WeekForm courseId={courseId} number={number} week={week} />
            </details>
          )}
        </>
      ) : (
        <section className="portal-card" key={number}>
          <h2>{canEdit ? "Haftanın konusunu ekle" : "Konu henüz yayımlanmadı"}</h2>
          {canEdit ? <WeekForm courseId={courseId} number={number} /> : (
            <p>Öğretmenin konuyu ve materyalleri yayımladığında burada görebilirsin.</p>
          )}
        </section>
      )}
    </>
  );
}
