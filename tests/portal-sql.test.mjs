import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Yerel PostgreSQL kurulum, rol kuralları, kayıt, ödev ve teslim", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role supabase_auth_admin;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    grant usage on schema auth to supabase_auth_admin;
    grant insert on auth.users to supabase_auth_admin;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text references storage.buckets, name text, primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to authenticated, anon;
    grant all on storage.objects to authenticated, anon;
  `);

  await db.exec("create table public.dersler (id integer primary key, ad text); insert into public.dersler values (1, 'Eski ders'); create table public.ilgisiz (id integer); insert into public.ilgisiz values (1);");
  const resetSql = await readFile(new URL("../supabase/sifirla-ve-kur.sql", import.meta.url), "utf8");
  await db.exec(resetSql);
  assert.equal((await db.query("select * from public.dersler")).rows.length, 0);

  const [admin, teacher, teacher2, student, student2] = [1, 2, 3, 4, 5].map((n) => `00000000-0000-0000-0000-00000000000${n}`);
  await db.exec("set role supabase_auth_admin");
  for (const id of [admin, teacher, teacher2, student, student2]) {
    await db.query("insert into auth.users values ($1, $2)", [id, { ad: "Test", soyad: id.slice(-1), rol: "yonetici" }]);
  }
  await db.exec("reset role");
  const rows = async (query) => (await db.query(query)).rows;
  const exec = async (query) => db.exec(query);
  const deny = async (query, code = "42501") => assert.rejects(exec(query), (error) => error.code === code);
  const as = async (id) => {
    await exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? ""]);
    await exec(id ? "set role authenticated" : "set role anon");
  };
  assert.equal((await rows("select rol from kullanicilar where id = '" + admin + "'"))[0].rol, "ogrenci");
  await exec(`update kullanicilar set rol='yonetici' where id='${admin}';
    update kullanicilar set rol='ogretmen' where id in ('${teacher}','${teacher2}');`);
  await as(null);
  for (const table of ["kullanicilar", "dersler", "kayitlar", "odevler", "teslimler", "ders_haftalari", "ders_slaytlari"]) {
    await deny(`select * from ${table}`);
  }
  assert.equal((await rows("select * from storage.objects")).length, 0);

  await as(teacher);
  await deny(`insert into dersler (ad, ogretmen_id) values ('Yanlış', '${teacher2}')`);
  await exec(`insert into dersler (ad, ogretmen_id) values ('Veritabanı', '${teacher}')`);
  const [{ id: course }] = await rows("select id from dersler");
  await deny(`update dersler set ogretmen_id='${teacher2}' where id=${course}`);
  await exec(`insert into odevler (ders_id, baslik, son_teslim) values (${course}, 'Geç teslim örneği', '2020-01-01'), (${course}, 'Teslim yapılmayan ödev', '2020-02-01')`);
  const [assignment] = (await rows("select id from odevler order by id")).map(({ id }) => id);
  const file = `${student}/${assignment}/rapor.pdf`;

  await as(student);
  assert.equal((await rows("select * from odevler")).length, 0);
  await deny(`insert into teslimler (odev_id, ogrenci_id, icerik) values (${assignment}, '${student}', 'Erken')`);
  await deny(`insert into kayitlar (ders_id, ogrenci_id) values (${course}, '${student2}')`);
  await exec(`insert into kayitlar (ders_id, ogrenci_id) values (${course}, '${student}')`);
  await deny(`insert into kayitlar (ders_id, ogrenci_id) values (${course}, '${student}')`, "23505");
  await deny(`insert into teslimler (odev_id, ogrenci_id, icerik, puan) values (${assignment}, '${student}', 'Yanlış', 100)`);
  await deny(`insert into teslimler (odev_id, ogrenci_id, icerik, dosya_yolu) values (${assignment}, '${student}', 'Eksik dosya', '${file}')`);
  await deny(`insert into storage.objects values ('ders-teslimleri', '${student2}/${assignment}/rapor.pdf')`);
  await exec(`insert into storage.objects values ('ders-teslimleri', '${file}')`);
  await exec(`insert into teslimler (odev_id, ogrenci_id, icerik, dosya_yolu) values (${assignment}, '${student}', 'Geç teslim geçerli', '${file}')`);
  await deny(`insert into teslimler (odev_id, ogrenci_id, icerik) values (${assignment}, '${student}', 'İkinci teslim')`, "23505");
  assert.deepEqual(await rows("update teslimler set puan=70 returning id"), []);
  assert.deepEqual(await rows(`update kullanicilar set rol='yonetici' where id='${student}' returning id`), []);

  await as(student2);
  assert.equal((await rows("select * from teslimler")).length, 0);
  assert.equal((await rows("select * from storage.objects")).length, 0);

  await as(teacher2);
  assert.equal((await rows("select * from teslimler")).length, 0);
  assert.equal((await rows("select * from storage.objects")).length, 0);

  await as(teacher);
  assert.equal((await rows("select ogrenci_adi from teslimler"))[0].ogrenci_adi, "Test 4");
  assert.equal((await rows("select * from storage.objects")).length, 1);
  await deny("update teslimler set puan=101", "23514");
  await deny("update teslimler set icerik='Değiştirildi'");
  assert.equal((await rows("update teslimler set puan=0 returning puan"))[0].puan, 0);
  assert.equal((await rows("update teslimler set puan=100 returning puan"))[0].puan, 100);

  await exec("reset role");
  const migration = await readFile(new URL("../supabase/yetki-guncellemesi.sql", import.meta.url), "utf8");
  await exec(migration);
  await exec(migration);
  assert.equal((await rows("select * from kayitlar")).length, 1);
  assert.equal((await rows("select puan from teslimler"))[0].puan, 100);

  await as(admin);
  assert.equal((await rows("select * from kullanicilar")).length, 5);
  await deny(`update dersler set ad='Yönetici düzenlemesi' where id=${course}`);
  await exec(`update kullanicilar set rol='ogretmen' where id='${student}'`);
  await as(student);
  for (const table of ["kayitlar", "odevler", "teslimler", "storage.objects"]) {
    assert.equal((await rows("select * from " + table)).length, 0);
  }
  await as(admin);
  await exec(`update kullanicilar set rol='ogrenci' where id='${student}'`);
  await as(student);
  assert.equal((await rows("select * from kayitlar")).length, 1);
  assert.equal((await rows("select puan from teslimler"))[0].puan, 100);
  assert.equal((await rows("select * from storage.objects")).length, 1);
  await as(admin);
  assert.equal((await rows("select * from storage.objects")).length, 1);
  await deny(`update kullanicilar set rol='ogrenci' where id='${teacher}'`, "23503");
  await exec(`update dersler set ogretmen_id='${teacher2}' where id=${course}`);
  await exec(`delete from kayitlar where ders_id=${course} and ogrenci_id='${student}'`);
  await as(teacher);
  assert.equal((await rows("select * from teslimler")).length, 0);
  assert.equal((await rows("select * from storage.objects")).length, 0);
  await as(teacher2);
  assert.equal((await rows(`update dersler set ad='Öğretmen düzenlemesi', aciklama='Yeni açıklama' where id=${course} returning ad`))[0].ad, "Öğretmen düzenlemesi");
  await deny(`update dersler set ogretmen_id='${teacher}' where id=${course}`);
  assert.equal((await rows("select * from teslimler")).length, 1);
  assert.equal((await rows("select * from storage.objects")).length, 1);
  await as(student);
  assert.equal((await rows("select * from kayitlar")).length, 0);
  assert.equal((await rows("select * from odevler")).length, 1);
  assert.equal((await rows("select * from teslimler"))[0].puan, 100);
  assert.equal((await rows("select * from storage.objects")).length, 1);


  await t.test("Haftalık plan ve özel slayt erişimi", async () => {
    await exec("reset role");
    const upgrade = await readFile(new URL("../supabase/haftalik-icerik.sql", import.meta.url), "utf8");
    await exec(upgrade);
    await exec(upgrade);
    assert.equal((await rows("select puan from teslimler"))[0].puan, 100);
    assert.deepEqual(await rows("select public, file_size_limit from storage.buckets where id='ders-slaytlari'"),
      [{ public: false, file_size_limit: 20971520 }]);

    await as(teacher);
    await deny(`insert into ders_haftalari (ders_id, hafta_no, baslik) values (${course}, 1, 'İlk konu')`);
    await as(teacher2);
    const [{ id: week }] = await rows(`insert into ders_haftalari (ders_id, hafta_no, baslik) values (${course}, 1, 'Veri modeli') returning id`);
    await deny(`insert into ders_haftalari (ders_id, hafta_no, baslik) values (${course}, 1, 'Tekrar')`, "23505");
    await deny(`insert into ders_haftalari (ders_id, hafta_no, baslik) values (${course}, 53, 'Geçersiz')`, "23514");
    const slide = `${week}/${teacher2}/a.pdf`;
    const staged = `${week}/${teacher2}/b.pptx`;
    await deny(`insert into ders_slaytlari (hafta_id, dosya_adi, dosya_yolu) values (${week}, 'Eksik', '${slide}')`);
    await exec(`insert into storage.objects values ('ders-slaytlari', '${slide}'), ('ders-slaytlari', '${staged}')`);
    await exec(`insert into ders_slaytlari (hafta_id, dosya_adi, dosya_yolu) values (${week}, 'Veri modeli.pdf', '${slide}')`);
    assert.equal((await rows(`delete from storage.objects where name='${staged}' returning name`)).length, 1);
    assert.deepEqual(await rows(`delete from storage.objects where name='${slide}' returning name`), []);

    await as(student);
    assert.deepEqual(await rows("select * from ders_haftalari"), []);
    assert.deepEqual(await rows("select * from ders_slaytlari"), []);
    await as(admin);
    assert.equal((await rows("select * from ders_slaytlari")).length, 1);
    await exec(`insert into kayitlar (ders_id, ogrenci_id) values (${course}, '${student}')`);
    await as(student);
    assert.equal((await rows("select * from ders_haftalari")).length, 1);
    assert.equal((await rows("select * from storage.objects where bucket_id='ders-slaytlari'")).length, 1);
    await deny(`insert into storage.objects values ('ders-slaytlari', '${week}/${student}/yanlis.pdf')`);
    await as(student2);
    assert.deepEqual(await rows("select * from ders_slaytlari"), []);
    await as(teacher);
    assert.deepEqual(await rows("select * from ders_slaytlari"), []);
    await as(admin);
    await exec(`delete from kayitlar where ders_id=${course} and ogrenci_id='${student}'`);
    await as(student);
    assert.deepEqual(await rows("select * from ders_slaytlari"), []);
    assert.equal((await rows("select puan from teslimler"))[0].puan, 100);
  });

  await exec("reset role");
  await exec(resetSql);
  assert.equal((await rows("select * from auth.users")).length, 5);
  assert.deepEqual(await rows("select distinct rol from public.kullanicilar"), [{ rol: "ogrenci" }]);
  for (const table of ["dersler", "kayitlar", "odevler", "teslimler", "ders_haftalari", "ders_slaytlari"]) {
    assert.equal((await rows("select * from public." + table)).length, 0);
  }
  assert.equal((await rows("select * from public.ilgisiz")).length, 1);
  assert.equal((await rows("select * from storage.objects")).length, 2);
  assert.deepEqual(await rows("select public from storage.buckets where id = 'ders-teslimleri'"), [{ public: false }]);
  assert.equal((await rows("select * from pg_policies where policyname like 'portal_dosya_%'")).length, 2);
  await exec("create table public.ilgili (id bigint references public.dersler(id));");
  await deny(resetSql, "2BP01");
  await exec("rollback");
  assert.equal((await rows("select * from auth.users")).length, 5);
  assert.equal((await rows("select * from pg_policies where policyname like 'portal_dosya_%'")).length, 2);
  assert.equal((await rows("select * from pg_trigger where tgname = 'portal_ders_duzenleme_kontrolu'")).length, 1);

  await t.test("Örnek dersler öğretmene ait kalır ve tekrar eklenmez", async () => {
    const seedMigration = await readFile(new URL("../supabase/ornek-dersler.sql", import.meta.url), "utf8");
    await exec(seedMigration);
    await exec(`update kullanicilar set rol='ogretmen' where id='${teacher}'`);
    await as(null);
    await deny("select public.ornek_dersleri_hazirla()");
    await as(student);
    await deny("select public.ornek_dersleri_hazirla()");

    await as(teacher);
    const runSeed = async () => (await rows("select public.ornek_dersleri_hazirla() as result"))[0].result;
    assert.deepEqual(await runSeed(), { ders: 3, hafta: 15, odev: 6 });
    assert.equal((await rows(`select id from dersler where ogretmen_id = '${teacher}'`)).length, 3);
    await exec("update ders_haftalari set baslik = 'Öğretmenin düzenlediği konu' where hafta_no=1");
    assert.deepEqual(await runSeed(), { ders: 0, hafta: 0, odev: 0 });
    assert.equal((await rows("select id from ders_haftalari where baslik = 'Öğretmenin düzenlediği konu'")).length, 3);

    await as(student);
    assert.equal((await rows("select id from dersler")).length, 3);
    assert.deepEqual(await rows("select * from kayitlar"), []);
    assert.deepEqual(await rows("select * from ders_haftalari"), []);
    assert.deepEqual(await rows("select * from teslimler"), []);
  });
});
