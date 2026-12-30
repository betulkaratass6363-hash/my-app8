-- Mevcut dersleri, kullanıcıları, ödevleri ve teslimleri koruyarak haftalık içerik ekler.
begin;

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

notify pgrst, 'reload schema';
commit;
