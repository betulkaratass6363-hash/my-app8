import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";

const roles = [
  {
    name: "Öğrenci",
    icon: styles.student,
    description:
      "Derslere kaydolur, ödevlerini teslim eder ve aldığı puanları takip eder.",
  },
  {
    name: "Öğretmen",
    icon: styles.teacher,
    description:
      "Kendi derslerini yönetir, ödev ekler ve öğrenci teslimlerini puanlar.",
  },
  {
    name: "Yönetici",
    icon: styles.admin,
    description:
      "Kullanıcı rollerini, derslere öğretmen atamalarını ve öğrenci kayıtlarını yönetir.",
  },
];

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.container + " " + styles.headerInner}>
          <Link className={styles.brand} href="/" aria-label="Ders Portalı ana sayfa">
            <span className={styles.brandIcon} aria-hidden="true" />
            Ders Portalı
          </Link>
          <nav aria-label="Ana menü" className={styles.nav}>
            <a href="#roller">Roller</a>
            <Link href="/dersler" className={styles.navAction}>
              Dersler <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section aria-labelledby="hero-title" className={styles.container + " " + styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>WEB 203 · FİNAL PROJESİ</p>
            <h1 id="hero-title" className={styles.title}>
              Üniversite ders <em>yönetim sistemi</em>
            </h1>
            <p className={styles.intro}>
              Öğrenciler, öğretmenler ve yöneticiler için ders kayıtlarını,
              ödevleri ve teslimleri bir araya getiren üniversite portalı.
            </p>
            <div className={styles.actions}>
              <Link href="/dersler" className={styles.primaryAction}>
                Dersleri görüntüle <span aria-hidden="true">→</span>
              </Link>
              <a href="#roller" className={styles.secondaryAction}>
                Rolleri keşfet <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image
              src="/kampus.webp"
              alt=""
              fill
              sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1280px) 50vw, 600px"
              loading="eager"
            />
          </div>
        </section>

        <section id="roller" aria-labelledby="roles-title" className={styles.roles}>
          <div className={styles.container}>
            <h2 id="roles-title">Kullanıcı rolleri</h2>
            <ul className={styles.roleList}>
              {roles.map(({ name, icon, description }) => (
                <li key={name} className={styles.card}>
                  <span className={styles.roleIcon + " " + icon} aria-hidden="true">
                    <span />
                  </span>
                  <h3>{name}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.container + " " + styles.footerInner}>
          <span className={styles.footerBrand}>Ders Portalı</span>
          <span>WEB 203 · Veritabanı Yönetim Sistemleri</span>
        </div>
      </footer>
    </div>
  );
}
