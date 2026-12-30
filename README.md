# Kampüs Portalı

WEB 203 Veritabanı Yönetim Sistemleri final projesi. Next.js, Supabase Auth, PostgreSQL ve Supabase Storage kullanır.

[GitHub deposu](https://github.com/betulkaratass6363-hash/my-app8) · [Canlı uygulama](https://my-app8-eosin.vercel.app)

## Örnek kampüs

[Örnek kampüsü](https://my-app8-eosin.vercel.app/ornek) hesap açmadan inceleyebilirsin. Üç rolün ekranları, altı ders, otuz haftalık konu, örnek ödev teslimleri, puan grafikleri ve indirilebilir PDF burada ayrı bir sunum alanında yer alır. Yeni öğrenci ilk oturumunda kayıtlı dersi veya teslimi yoksa kendi panelinde başlangıç rehberini görür.

Gerçek kataloğa örnek ders eklemek için haftalık içerik güncellemesinden sonra [supabase/ornek-dersler.sql](supabase/ornek-dersler.sql) dosyasını SQL Editor’da çalıştır. **Öğretmen paneli → Örnek dersleri ekle** düğmesi o öğretmen adına üç ders, 15 hafta ve altı ödev oluşturur. Yeniden çalıştırıldığında mevcut haftalar ve ödevler korunur. Gerçek kullanıcılara kayıt, teslim veya puan eklenmez.

## Mevcut kurulumda yetki güncellemesi

Önceden kurulmuş bir Supabase projesinde [supabase/yetki-guncellemesi.sql](supabase/yetki-guncellemesi.sql) dosyasını **SQL Editor** üzerinden çalıştır. Bu güncelleme mevcut kayıtları korur. Yeni kurulum SQL’i bu kuralları zaten içerir.

Haftalık konular ve slaytlar için mevcut projede [supabase/haftalik-icerik.sql](supabase/haftalik-icerik.sql) dosyasının tamamını **SQL Editor** üzerinden çalıştır. Bu güncelleme dersleri, hesapları ve ödevleri korur. Boş proje için hazırlanan kurulum SQL’i bu tabloları da oluşturur.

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
npm test
npm run dev
```

Ana sayfa için `http://localhost:3000` adresini aç. Yerel testler için Node.js 22.6 veya üstü kullan. `npm test` yalıtılmış PostgreSQL üzerinde kayıt, ödev, puan, rol, özel dosya ve haftalık plan kurallarını sınar. Üretim kontrolü için `npm run lint` ve `npm run build` çalıştır.

Vercel'de `my-app8` projesinin **Settings → Environment Variables** bölümünde bu iki değeri **Production** için ayarla. Değerler değiştiyse **Deployments** ekranından son Production dağıtımını yeniden çalıştır. GitHub repository variables ayarı tek başına Vercel derlemesine aktarılmaz. Vercel zaten aynı Supabase projesine bağlıysa tabloları yeniden oluşturduktan sonra bağlantı ayarlarını tekrar girmen gerekmez.

## Kullanım

- **Öğrenci** hesabıyla ders kataloğundan derse kaydol, **Haftalık ders planı** bölümünden konuları ve slaytları aç. Ödevi metin veya bağlantı olarak gönder ve gerekiyorsa 4 MB'a kadar bir dosya ekle. Teslim geçmişi ve puan grafiği **Panel** ekranında görünür.
- **Öğretmen** hesabıyla **Öğretmen paneli** bölümünde kendi derslerini gör veya yeni ders aç. Ders sayfasında haftalık konu ekle, PDF/PPT/PPTX slayt yükle, öğrenci kayıtlarını incele, ödev oluştur ve teslimlere 0–100 arasında tam sayı puan ver. Bir slayt dosyası en fazla 20 MB olabilir.
- **Yönetici** hesabıyla **Yönetim paneli** bölümünden kullanıcı rollerini değiştir, ders aç ve öğretmen ata. Ders sayfasından öğrenci kayıtları ekleyip kaldırabilir, ödevleri ve teslimleri inceleyebilirsin. Bir öğretmenin rolünü değiştirmeden önce derslerini başka bir öğretmene ata.

Teslim dosyaları özel `ders-teslimleri` alanında tutulur. Veritabanında dosyanın yolu saklanır. Bir ders kaydı kaldırıldığında öğrencinin önceki teslimleri ve puanları korunur.

Slaytlar özel `ders-slaytlari` alanında saklanır. Yükleme ve indirme doğrudan Supabase Storage üzerinden kullanıcının oturumuyla yapılır. Her haftayı yalnızca güncel öğretmen düzenler. Yönetici, öğretmen ve kayıtlı öğrenciler slaytları okuyabilir.

## Veri modeli

```mermaid
erDiagram
    AUTH_USERS ||--|| KULLANICILAR : profil
    KULLANICILAR ||--o{ DERSLER : ogretmen
    KULLANICILAR ||--o{ KAYITLAR : ogrenci
    DERSLER ||--o{ KAYITLAR : kayit
    DERSLER ||--o{ ODEVLER : odev
    ODEVLER ||--o{ TESLIMLER : teslim
    KULLANICILAR ||--o{ TESLIMLER : ogrenci
    DERSLER ||--o{ DERS_HAFTALARI : konu
    DERS_HAFTALARI ||--o{ DERS_SLAYTLARI : materyal
    KULLANICILAR ||--o{ DERS_SLAYTLARI : yukleyen
```

`kayitlar` birleşik anahtarı çift kaydı, `teslimler` benzersiz kısıtı ikinci teslimi engeller. Dersin öğretmeni bileşik yabancı anahtarla öğretmen rolüne bağlıdır. Teslim puanı 0–100 aralığındadır ve yeni teslimde boştur. Satır düzeyi güvenlik (RLS), kullanıcı rolü ve ders ilişkisine göre hem API hem dosya erişimini sınırlar.

## Canlı teslim kontrolü

Yönetici, öğretmen ve öğrenci hesaplarıyla aynı ders üzerinden şu adımları kontrol et.

1. Yönetici bir ders açıp öğretmen atasın. Öğretmen ders bilgisini düzenlesin, iki haftalık konu ve bir slayt eklesin, ardından bir ödev yayımlasın.
2. Öğrenci derse kaydolsun, bir PDF ekleyerek ödevi teslim etsin. İkinci ders kaydının ve ikinci teslimin reddedildiğini kontrol et. Test için son tarihi geçmiş bir ödevde geç teslim yap.
3. Öğretmen dosyayı açıp puan versin. Öğrenci slaydı indirebilmeli ve puanı grafikte görmeli. Yönetici kaydı kaldırdığında öğrencinin slayt erişimi kapanmalı, önceki teslimi ve puanı görünmeye devam etmeli.
4. Yönetici dersin öğretmenini değiştirdiğinde eski öğretmen oturumunda öğrenci kayıtları ve teslimlere ulaşılamadığını kontrol et.

Kayıt formu profil oluşturma hatası gösterirse Supabase **Auth Logs** bölümünde deneme saatindeki hata kodunu incele. Yeni kayıt izni ve e-posta sağlayıcısı **Authentication → Sign In / Providers** bölümünden yönetilir.

Vercel ile Supabase Auth arasındaki bağlantıyı [bağlantı kontrolü](https://my-app8-eosin.vercel.app/giris/durum) üzerinden inceleyebilirsin. Bu kontrol hesap açmaz, anahtar veya kullanıcı bilgisi göstermez.
