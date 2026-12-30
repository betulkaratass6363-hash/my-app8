-- Bu dosyanın tamamını Supabase SQL Editor'da tek sorgu olarak çalıştırın.
-- DİKKAT: Beş uygulama tablosu ve içindeki bütün kayıtlar silinir.
-- Supabase Auth hesapları ve Storage dosyaları korunur.
-- Korunan Auth hesaplarının portal profilleri öğrenci rolüyle yeniden oluşturulur.
begin;

drop trigger if exists portal_yeni_profil on auth.users;
drop policy if exists portal_dosya_ekle on storage.objects;
drop policy if exists portal_dosya_gor on storage.objects;
drop policy if exists materyal_depolama_ekle on storage.objects;
drop policy if exists materyal_depolama_gor on storage.objects;
drop policy if exists materyal_depolama_taslagi_sil on storage.objects;

-- CASCADE kullanılmaz. Başka bir nesne bu tablolara bağlıysa işlem durur.
drop table if exists public.ders_slaytlari, public.ders_haftalari,
  public.teslimler, public.odevler, public.kayitlar,
  public.dersler, public.kullanicilar;

create schema if not exists portal_private;
drop function if exists portal_private.materyal_dersi_gor(bigint),
  portal_private.materyal_haftasi_gor(bigint), portal_private.materyal_yukleyebilir(text),
  portal_private.materyal_dosya_var(text), portal_private.materyal_taslagi_benim(text),
  portal_private.materyal_dosyasi_gor(text), portal_private.ders_duzenleme_kontrolu(),
  portal_private.yeni_teslim(),
  portal_private.yeni_profil(), portal_private.rolum(),
  portal_private.kendi_dersim(bigint), portal_private.kendi_odevim(bigint),
  portal_private.kaydim_var(bigint), portal_private.odeve_erisebilirim(bigint),
  portal_private.teslimim_var(bigint), portal_private.ogrencim(uuid),
  portal_private.ogrenci_mi(uuid), portal_private.dosya_yukleyebilirim(text),
  portal_private.teslim_dosyasi_yuklu(text), portal_private.dosya_ogretmeniyim(text);
drop type if exists public.kullanici_rolu;

create type public.kullanici_rolu as enum ('ogrenci', 'ogretmen', 'yonetici');

create table public.kullanicilar (
  id uuid primary key references auth.users (id) on delete cascade,
  ad text not null check (btrim(ad) <> ''),
  soyad text not null check (btrim(soyad) <> ''),
  rol public.kullanici_rolu not null default 'ogrenci',
  unique (id, rol)
);

create table public.dersler (
  id bigint generated always as identity primary key,
  ad text not null check (btrim(ad) <> ''),
  aciklama text not null default '',
  ogretmen_id uuid not null,
  ogretmen_rolu public.kullanici_rolu generated always as ('ogretmen'::public.kullanici_rolu) stored,
  constraint dersler_ogretmen_fkey foreign key (ogretmen_id, ogretmen_rolu)
    references public.kullanicilar (id, rol)
);

create table public.kayitlar (
  ders_id bigint references public.dersler (id) on delete restrict,
  ogrenci_id uuid references public.kullanicilar (id) on delete cascade,
  kayit_tarihi timestamptz not null default now(),
  primary key (ders_id, ogrenci_id)
);

create table public.odevler (
  id bigint generated always as identity primary key,
  ders_id bigint not null references public.dersler (id) on delete restrict,
  baslik text not null check (btrim(baslik) <> ''),
  aciklama text not null default '',
  son_teslim timestamptz not null
);

create table public.teslimler (
  id bigint generated always as identity primary key,
  odev_id bigint not null references public.odevler (id) on delete restrict,
  ogrenci_id uuid not null references public.kullanicilar (id) on delete cascade,
  icerik text not null check (btrim(icerik) <> ''),
  ogrenci_adi text not null,
  dosya_yolu text unique,
  teslim_tarihi timestamptz not null default now(),
  puan integer check (puan between 0 and 100),
  unique (odev_id, ogrenci_id),
  check (
    dosya_yolu is null or
    (split_part(dosya_yolu, '/', 1) = ogrenci_id::text and
     split_part(dosya_yolu, '/', 2) = odev_id::text and
     dosya_yolu ~ '^[^/]+/[^/]+/[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$')
  )
);

create index dersler_ogretmen_idx on public.dersler (ogretmen_id);
create index kayitlar_ogrenci_idx on public.kayitlar (ogrenci_id);
create index odevler_ders_idx on public.odevler (ders_id);
create index teslimler_ogrenci_idx on public.teslimler (ogrenci_id);

-- Yardımcılar API'ye açılmayan bir şemada yer alır. Her yardımcı kararını
-- oturumun auth.uid() değerine göre verir ve RLS döngülerini önler.
revoke all on schema portal_private from public;
grant usage on schema portal_private to authenticated;
alter default privileges in schema portal_private revoke execute on functions from public;

create function portal_private.yeni_teslim()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.puan is not null then
    raise exception 'Yeni teslimin puanı boş olmalıdır.' using errcode = '23514';
  end if;
  select concat(u.ad, ' ', u.soyad) into new.ogrenci_adi
  from public.kullanicilar u where u.id = new.ogrenci_id;
  return new;
end;
$$;
revoke all on function portal_private.yeni_teslim() from public, anon, authenticated;
create trigger portal_yeni_teslim
before insert on public.teslimler for each row execute function portal_private.yeni_teslim();

create function portal_private.yeni_profil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.kullanicilar (id, ad, soyad)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'ad'), ''), 'Ad belirtilmedi'),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'soyad'), ''), 'Soyad belirtilmedi')
  );
  return new;
end;
$$;
revoke all on function portal_private.yeni_profil() from public, anon, authenticated;

create trigger portal_yeni_profil
after insert on auth.users for each row execute function portal_private.yeni_profil();

insert into public.kullanicilar (id, ad, soyad)
select id,
       coalesce(nullif(btrim(raw_user_meta_data ->> 'ad'), ''), 'Ad belirtilmedi'),
       coalesce(nullif(btrim(raw_user_meta_data ->> 'soyad'), ''), 'Soyad belirtilmedi')
from auth.users
on conflict (id) do nothing;

create function portal_private.rolum()
returns public.kullanici_rolu language sql stable security definer set search_path = '' as $$
  select u.rol from public.kullanicilar u where u.id = (select auth.uid());
$$;

create function portal_private.kendi_dersim(ders bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.dersler d
    where d.id = ders and d.ogretmen_id = (select auth.uid())
  );
$$;

create function portal_private.kendi_odevim(odev bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.odevler o
    where o.id = odev and portal_private.kendi_dersim(o.ders_id)
  );
$$;

create function portal_private.kaydim_var(ders bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.kayitlar k
    where k.ders_id = ders and k.ogrenci_id = (select auth.uid())
  );
$$;

create function portal_private.odeve_erisebilirim(odev bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.odevler o where o.id = odev
    and portal_private.kaydim_var(o.ders_id)
  );
$$;

create function portal_private.teslimim_var(odev bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.teslimler t
    where t.odev_id = odev and t.ogrenci_id = (select auth.uid())
  );
$$;

create function portal_private.ogrencim(ogrenci uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.kayitlar k
    where k.ogrenci_id = ogrenci and portal_private.kendi_dersim(k.ders_id)
  );
$$;

create function portal_private.ogrenci_mi(kullanici uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.kullanicilar u where u.id = kullanici and u.rol = 'ogrenci'
  );
$$;

create function portal_private.dosya_yukleyebilirim(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select portal_private.rolum() = 'ogrenci'
    and split_part(yol, '/', 1) = (select auth.uid())::text
    and yol ~ '^[^/]+/[^/]+/[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$'
    and exists (
      select 1 from public.odevler o
      where o.id::text = split_part(yol, '/', 2)
        and portal_private.kaydim_var(o.ders_id)
        and not portal_private.teslimim_var(o.id)
    );
$$;

create function portal_private.teslim_dosyasi_yuklu(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(yol, '/', 1) = (select auth.uid())::text
    and exists (
      select 1 from storage.objects s where s.bucket_id = 'ders-teslimleri' and s.name = yol
    );
$$;

create function portal_private.dosya_ogretmeniyim(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.teslimler t
    where t.dosya_yolu = yol and portal_private.kendi_odevim(t.odev_id)
  );
$$;

revoke execute on all functions in schema portal_private from public, anon, authenticated;
grant execute on function portal_private.rolum(),
  portal_private.kendi_dersim(bigint), portal_private.kendi_odevim(bigint),
  portal_private.kaydim_var(bigint), portal_private.odeve_erisebilirim(bigint),
  portal_private.teslimim_var(bigint), portal_private.ogrencim(uuid),
  portal_private.ogrenci_mi(uuid), portal_private.dosya_yukleyebilirim(text),
  portal_private.teslim_dosyasi_yuklu(text), portal_private.dosya_ogretmeniyim(text)
  to authenticated;

alter table public.kullanicilar enable row level security;
alter table public.dersler enable row level security;
alter table public.kayitlar enable row level security;
alter table public.odevler enable row level security;
alter table public.teslimler enable row level security;

revoke all on public.kullanicilar, public.dersler, public.kayitlar,
  public.odevler, public.teslimler from public, anon, authenticated;

grant select on public.kullanicilar, public.dersler, public.kayitlar,
  public.odevler, public.teslimler to authenticated;
grant update (rol) on public.kullanicilar to authenticated;
grant insert (ad, aciklama, ogretmen_id), update (ad, aciklama, ogretmen_id)
  on public.dersler to authenticated;
grant insert (ders_id, ogrenci_id), delete on public.kayitlar to authenticated;
grant insert (ders_id, baslik, aciklama, son_teslim) on public.odevler to authenticated;
grant insert (odev_id, ogrenci_id, icerik, dosya_yolu), update (puan)
  on public.teslimler to authenticated;

create policy profilleri_gor on public.kullanicilar for select to authenticated using (
  id = (select auth.uid())
  or (select portal_private.rolum()) = 'yonetici'
  or (rol = 'ogretmen' and (select portal_private.rolum()) in ('ogrenci', 'ogretmen'))
  or (rol = 'ogrenci' and (select portal_private.rolum()) = 'ogretmen'
      and portal_private.ogrencim(id))
);
create policy yonetici_rol_degistirir on public.kullanicilar for update to authenticated
  using ((select portal_private.rolum()) = 'yonetici')
  with check ((select portal_private.rolum()) = 'yonetici');

create function portal_private.ders_duzenleme_kontrolu()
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

create trigger portal_ders_duzenleme_kontrolu
before update on public.dersler for each row
execute function portal_private.ders_duzenleme_kontrolu();

create policy dersleri_gor on public.dersler for select to authenticated
  using ((select portal_private.rolum()) is not null);
create policy ders_ac on public.dersler for insert to authenticated with check (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
);
create policy ders_guncelle on public.dersler for update to authenticated
  using (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
  )
  with check (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
  );

create policy kayitlari_gor on public.kayitlar for select to authenticated using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()))
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id))
);
create policy kayit_ekle on public.kayitlar for insert to authenticated with check (
  ((select portal_private.rolum()) = 'yonetici' and portal_private.ogrenci_mi(ogrenci_id))
  or ((select portal_private.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()))
);
create policy yonetici_kayit_siler on public.kayitlar for delete to authenticated
  using ((select portal_private.rolum()) = 'yonetici');

create policy odevleri_gor on public.odevler for select to authenticated using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id))
  or ((select portal_private.rolum()) = 'ogrenci'
      and (portal_private.kaydim_var(ders_id) or portal_private.teslimim_var(id)))
);
create policy ogretmen_odev_ekler on public.odevler for insert to authenticated
  with check ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id));

create policy teslimleri_gor on public.teslimler for select to authenticated using (
  (select portal_private.rolum()) = 'yonetici'
  or ((select portal_private.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()))
  or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_odevim(odev_id))
);
create policy ogrenci_teslim_eder on public.teslimler for insert to authenticated with check (
  (select portal_private.rolum()) = 'ogrenci'
  and ogrenci_id = (select auth.uid())
  and puan is null
  and portal_private.odeve_erisebilirim(odev_id)
  and (dosya_yolu is null or portal_private.teslim_dosyasi_yuklu(dosya_yolu))
);
create policy ogretmen_puanlar on public.teslimler for update to authenticated
  using ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_odevim(odev_id))
  with check (
    (select portal_private.rolum()) = 'ogretmen'
    and portal_private.kendi_odevim(odev_id)
    and puan is not null
  );

insert into storage.buckets (id, name, public, file_size_limit)
values ('ders-teslimleri', 'ders-teslimleri', false, 4194304)
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit;

-- Yükleme yolu öğrenci_uuid/ödev_id/benzersiz-dosya_adı şeklindedir.
create policy portal_dosya_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'ders-teslimleri' and portal_private.dosya_yukleyebilirim(name));
create policy portal_dosya_gor on storage.objects for select to authenticated using (
  bucket_id = 'ders-teslimleri'
  and (
    (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogrenci' and split_part(name, '/', 1) = (select auth.uid())::text)
    or ((select portal_private.rolum()) = 'ogretmen' and portal_private.dosya_ogretmeniyim(name))
  )
);

create table if not exists public.ders_haftalari (
  id bigint generated always as identity primary key,
  ders_id bigint not null references public.dersler (id) on delete restrict,
  hafta_no smallint not null check (hafta_no between 1 and 52),
  baslik text not null check (char_length(btrim(baslik)) between 1 and 120),
  aciklama text not null default '' check (char_length(aciklama) <= 4000),
  unique (ders_id, hafta_no)
);

create table if not exists public.ders_slaytlari (
  id bigint generated always as identity primary key,
  hafta_id bigint not null references public.ders_haftalari (id) on delete restrict,
  yukleyen_id uuid not null default auth.uid() references public.kullanicilar (id) on delete restrict,
  dosya_adi text not null check (char_length(btrim(dosya_adi)) between 1 and 180),
  dosya_yolu text not null unique,
  yukleme_tarihi timestamptz not null default now(),
  check (
    split_part(dosya_yolu, '/', 1) = hafta_id::text
    and split_part(dosya_yolu, '/', 2) = yukleyen_id::text
    and dosya_yolu ~ '^[1-9][0-9]{0,18}/[a-f0-9-]{36}/[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}\.(pdf|ppt|pptx)$'
  )
);

create index if not exists ders_slaytlari_hafta_idx on public.ders_slaytlari (hafta_id);

create or replace function portal_private.materyal_dersi_gor(ders bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select portal_private.rolum()) = 'yonetici'
    or ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders))
    or ((select portal_private.rolum()) = 'ogrenci' and portal_private.kaydim_var(ders));
$$;

create or replace function portal_private.materyal_haftasi_gor(hafta bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ders_haftalari h
    where h.id = hafta and portal_private.materyal_dersi_gor(h.ders_id)
  );
$$;

create or replace function portal_private.materyal_yukleyebilir(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select portal_private.rolum()) = 'ogretmen'
    and split_part(yol, '/', 2) = (select auth.uid())::text
    and yol ~ '^[1-9][0-9]{0,18}/[a-f0-9-]{36}/[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}\.(pdf|ppt|pptx)$'
    and exists (
      select 1 from public.ders_haftalari h
      where h.id::text = split_part(yol, '/', 1) and portal_private.kendi_dersim(h.ders_id)
    );
$$;

create or replace function portal_private.materyal_dosya_var(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select portal_private.materyal_yukleyebilir(yol) and exists (
    select 1 from storage.objects o where o.bucket_id = 'ders-slaytlari' and o.name = yol
  );
$$;

-- Tamamlanmamış yüklemeyi yalnızca yolu kendisine ait olan kullanıcı temizleyebilir.
create or replace function portal_private.materyal_taslagi_benim(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(yol, '/', 2) = (select auth.uid())::text and not exists (
    select 1 from public.ders_slaytlari s where s.dosya_yolu = yol
  );
$$;

create or replace function portal_private.materyal_dosyasi_gor(yol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select portal_private.materyal_taslagi_benim(yol) or exists (
    select 1 from public.ders_slaytlari s
    where s.dosya_yolu = yol and portal_private.materyal_haftasi_gor(s.hafta_id)
  );
$$;

revoke all on function portal_private.materyal_dersi_gor(bigint),
  portal_private.materyal_haftasi_gor(bigint), portal_private.materyal_yukleyebilir(text),
  portal_private.materyal_dosya_var(text), portal_private.materyal_taslagi_benim(text),
  portal_private.materyal_dosyasi_gor(text) from public, anon, authenticated;
grant execute on function portal_private.materyal_dersi_gor(bigint),
  portal_private.materyal_haftasi_gor(bigint), portal_private.materyal_yukleyebilir(text),
  portal_private.materyal_dosya_var(text), portal_private.materyal_taslagi_benim(text),
  portal_private.materyal_dosyasi_gor(text) to authenticated;

alter table public.ders_haftalari enable row level security;
alter table public.ders_slaytlari enable row level security;
revoke all on public.ders_haftalari, public.ders_slaytlari from public, anon, authenticated;
grant select on public.ders_haftalari, public.ders_slaytlari to authenticated;
grant insert (ders_id, hafta_no, baslik, aciklama), update (hafta_no, baslik, aciklama)
  on public.ders_haftalari to authenticated;
grant insert (hafta_id, dosya_adi, dosya_yolu) on public.ders_slaytlari to authenticated;

drop policy if exists materyal_haftalari_gor on public.ders_haftalari;
create policy materyal_haftalari_gor on public.ders_haftalari for select to authenticated
  using (portal_private.materyal_dersi_gor(ders_id));
drop policy if exists materyal_haftasi_ekle on public.ders_haftalari;
create policy materyal_haftasi_ekle on public.ders_haftalari for insert to authenticated
  with check ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id));
drop policy if exists materyal_haftasi_duzenle on public.ders_haftalari;
create policy materyal_haftasi_duzenle on public.ders_haftalari for update to authenticated
  using ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id))
  with check ((select portal_private.rolum()) = 'ogretmen' and portal_private.kendi_dersim(ders_id));

drop policy if exists materyal_slaytlari_gor on public.ders_slaytlari;
create policy materyal_slaytlari_gor on public.ders_slaytlari for select to authenticated
  using (portal_private.materyal_haftasi_gor(hafta_id));
drop policy if exists materyal_slayti_ekle on public.ders_slaytlari;
create policy materyal_slayti_ekle on public.ders_slaytlari for insert to authenticated
  with check (yukleyen_id = (select auth.uid()) and portal_private.materyal_dosya_var(dosya_yolu));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ders-slaytlari', 'ders-slaytlari', false, 20971520,
  array['application/pdf', 'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation']
)
on conflict (id) do update set
  public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists materyal_depolama_ekle on storage.objects;
create policy materyal_depolama_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'ders-slaytlari' and portal_private.materyal_yukleyebilir(name));
drop policy if exists materyal_depolama_gor on storage.objects;
create policy materyal_depolama_gor on storage.objects for select to authenticated
  using (bucket_id = 'ders-slaytlari' and portal_private.materyal_dosyasi_gor(name));
drop policy if exists materyal_depolama_taslagi_sil on storage.objects;
create policy materyal_depolama_taslagi_sil on storage.objects for delete to authenticated
  using (bucket_id = 'ders-slaytlari' and portal_private.materyal_taslagi_benim(name));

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
