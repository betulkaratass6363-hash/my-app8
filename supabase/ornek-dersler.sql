-- Haftalık içerik güncellemesinden sonra çalıştırılır.
-- Yükleme sırasında veri eklenmez. Öğretmen panelinden isteğe bağlı çalıştırılır.
begin;

create or replace function public.ornek_dersleri_hazirla()
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  template record;
  course_id bigint;
  affected integer;
  courses_added integer := 0;
  weeks_added integer := 0;
  assignments_added integer := 0;
begin
  if actor is null or portal_private.rolum() is distinct from 'ogretmen'::public.kullanici_rolu then
    raise exception 'Örnek dersleri yalnızca öğretmen oluşturabilir.' using errcode = '42501';
  end if;

  -- Aynı öğretmenin iki eşzamanlı isteği aynı örneği iki kez oluşturmasın.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ornek-ders:' || actor::text, 0));

  for template in
    select * from jsonb_to_recordset($templates$
      [
        {
          "ad": "Örnek · Veritabanı Yönetim Sistemleri",
          "aciklama": "Veri modeli, ilişkiler, SQL sorguları ve erişim kuralları üzerine örnek ders.",
          "haftalar": ["Veri modeli ve anahtarlar", "ER diyagramları", "SQL ile sorgulama", "Normalizasyon", "Satır düzeyinde güvenlik"],
          "odevler": ["Kütüphane veri modeli", "SQL sorgu portföyü"]
        },
        {
          "ad": "Örnek · Web Programlama",
          "aciklama": "Duyarlı, erişilebilir ve yayımlanabilir bir web sitesi oluşturmak için örnek ders.",
          "haftalar": ["Web mimarisi", "HTML ve erişilebilirlik", "Duyarlı arayüzler", "Formlar ve doğrulama", "Yayımlama"],
          "odevler": ["Duyarlı ders sitesi", "Erişilebilir form"]
        },
        {
          "ad": "Örnek · Yazılım Mühendisliği",
          "aciklama": "Gereksinimden sürüme kadar temel yazılım mühendisliği uygulamaları.",
          "haftalar": ["Gereksinim analizi", "Kullanıcı hikâyeleri", "Sürüm kontrolü", "Otomatik test", "Sürüm planı"],
          "odevler": ["Gereksinim dosyası", "Test planı"]
        }
      ]
    $templates$::jsonb) as t(ad text, aciklama text, haftalar jsonb, odevler jsonb)
  loop
    select d.id into course_id from public.dersler d
      where d.ad = template.ad and d.ogretmen_id = actor
      order by d.id limit 1;

    if course_id is null then
      insert into public.dersler (ad, aciklama, ogretmen_id)
      values (template.ad, template.aciklama, actor)
      returning id into course_id;
      courses_added := courses_added + 1;
    end if;

    insert into public.ders_haftalari (ders_id, hafta_no, baslik, aciklama)
    select course_id, hafta.sira, hafta.konu, 'Haftanın konusu üzerine kısa notlar ve bir örnek hazırla.'
    from jsonb_array_elements_text(template.haftalar) with ordinality as hafta(konu, sira)
    on conflict (ders_id, hafta_no) do nothing;
    get diagnostics affected = row_count;
    weeks_added := weeks_added + affected;

    insert into public.odevler (ders_id, baslik, aciklama, son_teslim)
    select course_id, odev.baslik, 'Çalışmanı özetleyen kısa bir metin, bağlantı veya PDF teslim et.',
      now() + (odev.sira * interval '7 days')
    from jsonb_array_elements_text(template.odevler) with ordinality as odev(baslik, sira)
    where not exists (
      select 1 from public.odevler o where o.ders_id = course_id and o.baslik = odev.baslik
    );
    get diagnostics affected = row_count;
    assignments_added := assignments_added + affected;
  end loop;

  return jsonb_build_object('ders', courses_added, 'hafta', weeks_added, 'odev', assignments_added);
end;
$$;

revoke all on function public.ornek_dersleri_hazirla() from public, anon, authenticated;
grant execute on function public.ornek_dersleri_hazirla() to authenticated;

notify pgrst, 'reload schema';
commit;
