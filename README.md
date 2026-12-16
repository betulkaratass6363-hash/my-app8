# Kampüs Portalı

WEB 203 Veritabanı Yönetim Sistemleri final projesi. Next.js, Supabase Auth, PostgreSQL ve Supabase Storage kullanır.

## Supabase kurulumu

1. Supabase'de doğru projeyi aç. **SQL Editor → New query** ekranına [supabase/sifirla-ve-kur.sql](supabase/sifirla-ve-kur.sql) dosyasının tamamını yapıştır ve **Run** düğmesine bas. Betik boş bir projeyi kurar. Var olan projede `kullanicilar`, `dersler`, `kayitlar`, `odevler` ve `teslimler` tablolarını verileriyle birlikte silip yeniden oluşturur. Auth hesapları ve Storage dosyaları korunur. Mevcut hesaplar öğrenci rolüyle yeniden profillenir. Saklanacak tablo verilerini önce yedekle.
2. **Connect** ekranından proje URL'sini ve publishable key'i kopyala. Yerelde proje köküne, Git tarafından yok sayılan `.env.local` dosyasını ekle.

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://PROJE_KODU.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

3. Supabase **Authentication → URL Configuration** bölümünde **Site URL** alanına uygulamanın adresini gir. Yerel geliştirmede bu adres `http://localhost:3000`. E-posta onayından sonra tarayıcıda doğrudan oturum açmak istersen, **Authentication → Email Templates → Confirm signup** şablonundaki onay bağlantısının adresini şu değerle değiştir.

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```

4. Uygulamadan bir hesap açıp e-posta onayını tamamla. İlk yöneticiyi atamak için SQL Editor'da aşağıdaki sorguyu çalıştır ve örnek adresi kendi onaylanmış hesabının adresiyle değiştir. İlk okul hesabı da dahil olmak üzere bütün kayıtlar başlangıçta öğrenci rolü alır.

   ```sql
   update public.kullanicilar k
   set rol = 'yonetici'
   from auth.users u
   where k.id = u.id
     and lower(u.email) = lower('kendi-adresin@example.com')
     and u.email_confirmed_at is not null
   returning k.id, k.ad, k.soyad, k.rol;
   ```

   Sorgu satır döndürüyorsa yönetici hesabı hazırdır. Yönetici olarak giriş yaptıktan sonra **Yönetim paneli → Kullanıcılar ve roller** bölümünden başka bir hesabı öğretmen yapabilirsin.

## Uygulamayı çalıştırma

```bash
npm ci
npm run dev
```

Ana sayfa için `http://localhost:3000` adresini aç. Üretim kontrolü için `npm run lint` ve `npm run build` çalıştır.

Vercel'de `my-app8` projesinin **Settings → Environment Variables** bölümünde bu iki değeri **Production** için ayarla. Değerler değiştiyse **Deployments** ekranından son Production dağıtımını yeniden çalıştır. GitHub repository variables ayarı tek başına Vercel derlemesine aktarılmaz. Vercel zaten aynı Supabase projesine bağlıysa tabloları yeniden oluşturduktan sonra bağlantı ayarlarını tekrar girmen gerekmez.

## Kullanım

- **Öğrenci** hesabıyla ders kataloğundan derse kaydol, ödevi metin veya bağlantı olarak gönder ve gerekiyorsa 4 MB'a kadar bir dosya ekle. Teslim geçmişi ve puanlar **Panel** ekranında görünür.
- **Öğretmen** hesabıyla **Öğretmen paneli** bölümünde kendi derslerini gör veya yeni ders aç. Ders sayfasında öğrenci kayıtlarını incele, ödev oluştur ve teslimlere 0–100 arasında tam sayı puan ver.
- **Yönetici** hesabıyla **Yönetim paneli** bölümünden kullanıcı rollerini değiştir, ders aç ve öğretmen ata. Ders sayfasından öğrenci kayıtları ekleyip kaldırabilir, ödevleri ve teslimleri inceleyebilirsin. Bir öğretmenin rolünü değiştirmeden önce derslerini başka bir öğretmene ata.

Teslim dosyaları özel `ders-teslimleri` alanında tutulur. Veritabanında dosyanın yolu saklanır. Bir ders kaydı kaldırıldığında öğrencinin önceki teslimleri ve puanları korunur.
