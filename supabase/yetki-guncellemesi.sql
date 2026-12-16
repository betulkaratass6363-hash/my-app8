-- Mevcut Kampüs Portalı veritabanında çalıştırın. Tablo ve kayıtlar korunur.
begin;

create or replace function portal_private.ders_duzenleme_kontrolu()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  rol public.kullanici_rolu;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  rol := portal_private.rolum();
  if rol = 'yonetici'
     and (new.ad, new.aciklama) is distinct from (old.ad, old.aciklama) then
    raise exception 'Ders bilgilerini yalnızca atanmış öğretmen düzenleyebilir.' using errcode = '42501';
  end if;
  if rol = 'ogretmen' and new.ogretmen_id is distinct from old.ogretmen_id then
    raise exception 'Dersin öğretmenini yalnızca yönetici değiştirebilir.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function portal_private.ders_duzenleme_kontrolu() from public, anon, authenticated;

drop trigger if exists portal_ders_duzenleme_kontrolu on public.dersler;
create trigger portal_ders_duzenleme_kontrolu
before update on public.dersler for each row
execute function portal_private.ders_duzenleme_kontrolu();

alter policy ders_guncelle on public.dersler
  using (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
  )
  with check (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
  );

alter policy kayitlari_gor on public.kayitlar using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()))
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id))
);

alter policy odevleri_gor on public.odevler using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id))
  or ((select portal_private.rolum()) = 'ogrenci'
      and (portal_private.kaydim_var(ders_id) or portal_private.teslimim_var(id)))
);

alter policy teslimleri_gor on public.teslimler using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()))
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_odevim(odev_id))
);

alter policy portal_dosya_gor on storage.objects using (
  bucket_id = 'ders-teslimleri'
  and (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogrenci' and split_part(name, '/', 1) = (select auth.uid())::text)
    or ((select portal_private.rolum()) = 'ogretmen' and portal_private.dosya_ogretmeniyim(name))
  )
);

notify pgrst, 'reload schema';
commit;
