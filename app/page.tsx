import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";

const roles = [
  {
    name: "Öğrenci",
    eyebrow: "DERS VE ÖDEV TAKİBİ",
    items: ["Ders kataloğundan ders seç ve kaydol.", "Ödevlerini dosya ekiyle teslim et.", "Teslim geçmişini ve puanlarını gör."],
  },
  {
    name: "Öğretmen",
    eyebrow: "DERS VE DEĞERLENDİRME",
    items: ["Kendi derslerini oluştur ve düzenle.", "Ödev yayımla, kayıtlı öğrencileri gör.", "Teslimleri incele ve puan ver."],
  },
  {
    name: "Yönetici",
    eyebrow: "KULLANICI VE KAYIT YÖNETİMİ",
    items: ["Kullanıcıların rollerini yönet.", "Ders aç ve derslere öğretmen ata.", "Öğrenci kayıtlarını yönet ve teslimleri incele."],
  },
];

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={`${styles.wrap} ${styles.bar}`}>
          <Link className={styles.brand} href="/">
            <span className={styles.brandIcon} aria-hidden="true" />
            Kampüs Portalı
          </Link>
          <nav aria-label="Ana menü" className={styles.nav}>
            <a href="#roller">Roller</a>
            <Link href="/dersler">Dersler</Link>
            <Link href="/giris" className={styles.navAction}>Oturum aç</Link>
          </nav>
        </div>
      </header>

      <main>
        <section aria-labelledby="hero-title" className={styles.hero}>
          <div className={`${styles.wrap} ${styles.heroBody}`}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>WEB 203 · ÜNİVERSİTE DERS YÖNETİMİ</p>
              <h1 id="hero-title">Derslerini yönet, <em>ilerlemeni izle.</em></h1>
              <p className={styles.intro}>
                Ders kayıtları, ödev teslimleri ve puanlar için üniversite portalı.
              </p>
              <div className={styles.actions}>
                <Link href="/giris" className={styles.primaryAction}>
                  Portala giriş <span aria-hidden="true">→</span>
                </Link>
                <Link href="/kayit" className={styles.secondaryAction}>Öğrenci hesabı aç</Link>
              </div>
            </div>
            <div className={styles.heroVisual}>
              <Image
                src="/kampus.webp"
                alt="Ağaçlarla çevrili üniversite kütüphanesi ve kampüs yolu"
                fill
                sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1320px) 52vw, 680px"
                loading="eager"
              />
            </div>
          </div>
        </section>

        <section id="roller" aria-labelledby="roles-title" className={`${styles.wrap} ${styles.roles}`}>
          <h2 id="roles-title">Portalda neler yapabilirsin?</h2>
          <ul className={styles.roleList}>
            {roles.map(({ name, eyebrow, items }) => (
              <li className={styles.card} key={name}>
                <p className={styles.cardLabel}>{eyebrow}</p>
                <h3>{name}</h3>
                <ul className={styles.taskList}>
                  {items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.wrap} ${styles.bar}`}>
          <span className={styles.footerBrand}>Kampüs Portalı</span>
          <span>WEB 203 · Veritabanı Yönetim Sistemleri</span>
        </div>
      </footer>
    </div>
  );
}
