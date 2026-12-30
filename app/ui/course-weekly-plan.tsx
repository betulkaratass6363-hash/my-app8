import type { SupabaseClient } from "@supabase/supabase-js";
import { saveCourseWeek } from "@/app/portal-actions";
import { Notice } from "@/app/ui/portal";
import { SlideDownload, SlideUpload } from "@/app/ui/slide-controls";
import type { CourseSlide } from "@/lib/course-materials";

type CourseWeek = {
  id: number;
  hafta_no: number;
  baslik: string;
  aciklama: string;
  ders_slaytlari: CourseSlide[];
};

function WeekForm({ courseId, week }: { courseId: string; week?: CourseWeek }) {
  return (
    <form className="portal-form" action={saveCourseWeek.bind(null, courseId, week ? String(week.id) : null)}>
      <div className="portal-pair">
        <label>Hafta numarası<input name="hafta_no" type="number" min="1" max="52" step="1" defaultValue={week?.hafta_no} required /></label>
        <label>Konu başlığı<input name="baslik" defaultValue={week?.baslik} maxLength={120} required /></label>
      </div>
      <label>Konu özeti<textarea name="aciklama" defaultValue={week?.aciklama} maxLength={4000} rows={3} /></label>
      <button>{week ? "Konuyu güncelle" : "Haftayı ekle"}</button>
    </form>
  );
}

export async function CourseWeeklyPlan({ db, courseId, canView, canEdit }: {
  db: SupabaseClient; courseId: string; canView: boolean; canEdit: boolean;
}) {
  if (!canView) return null;

  const { data: weeks, error } = await db.from("ders_haftalari")
    .select("id, hafta_no, baslik, aciklama, ders_slaytlari(id, dosya_adi, dosya_yolu)")
    .eq("ders_id", courseId).order("hafta_no").order("id", { referencedTable: "ders_slaytlari" })
    .returns<CourseWeek[]>();

  return (
    <section id="haftalik-plan" className="portal-card weekly-plan" aria-labelledby="weekly-heading">
      <div className="weekly-heading">
        <h2 id="weekly-heading">Haftalık ders planı</h2>
        {weeks && <span className="weekly-count">{weeks.length} hafta</span>}
      </div>

      {error && (
        <Notice error message={
          error.code === "42P01" || error.code === "PGRST205"
            ? "Haftalık içerikler için Supabase haftalık içerik güncellemesi gerekiyor."
            : "Haftalık ders planı şu anda yüklenemedi."
        } />
      )}

      {weeks && (
        <>
          {weeks.length === 0 && <p className="portal-meta">Henüz haftalık konu eklenmedi.</p>}
          <div className="weekly-timeline">
            {weeks.map((week, index) => (
              <details className="weekly-item" key={week.id} open={index === 0 ? true : undefined}>
                <summary>
                  <span className="weekly-number">{week.hafta_no}. hafta</span>
                  <span className="weekly-title">{week.baslik}</span>
                  {week.ders_slaytlari.length > 0 && <span className="weekly-count">{week.ders_slaytlari.length} slayt</span>}
                </summary>
                <div className="weekly-content">
                  {week.aciklama && <p className="portal-copy">{week.aciklama}</p>}
                  {week.ders_slaytlari.length === 0 ? (
                    <p className="portal-meta">Bu hafta için slayt eklenmedi.</p>
                  ) : (
                    <ul className="weekly-files">
                      {week.ders_slaytlari.map((slide) => <SlideDownload key={slide.id} slide={slide} />)}
                    </ul>
                  )}
                  {canEdit && (
                    <div className="weekly-editor">
                      <SlideUpload weekId={week.id} />
                      <details className="weekly-edit">
                        <summary>Konuyu düzenle</summary>
                        <WeekForm courseId={courseId} week={week} />
                      </details>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
          {canEdit && (
            <details className="weekly-edit weekly-add" open={weeks.length === 0 ? true : undefined}>
              <summary>+ Yeni hafta ekle</summary>
              <WeekForm courseId={courseId} />
            </details>
          )}
        </>
      )}
    </section>
  );
}
