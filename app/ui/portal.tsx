import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/auth-actions";
import { formatDate, fullName, roleLabels, rolePanels, type Profile, type Submission } from "@/lib/portal";

export type PageQuery = Promise<{ mesaj?: string; hata?: string }>;

export function Portal({ profile, title, intro, children }: {
  profile: Profile; title?: string; intro?: string; children: ReactNode;
}) {
  const panel = rolePanels[profile.rol];

  return (
    <div className="portal">
      <header className="portal-header">
        <div className="portal-wrap portal-bar">
          <Link className="portal-brand" href="/">Kampüs Portalı</Link>
          <nav aria-label="Portal menüsü">
            <Link href={panel.href}>{panel.label}</Link>
            <Link href="/dersler">Dersler</Link>
            <Link href="/ornek">Örnek kampüs</Link>
            <Link href="/profil">Profilim</Link>
            <form action={signOut}><button className="portal-text-button">Çıkış yap</button></form>
          </nav>
        </div>
      </header>
      <main className="portal-wrap portal-main">
        {title && <div className="portal-heading">
          <p className="portal-kicker">{roleLabels[profile.rol]} · {fullName(profile)}</p>
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </div>}
        {children}
      </main>
    </div>
  );
}

export function Notice({ message, error = false }: { message?: string; error?: boolean }) {
  return message
    ? <p className={`portal-notice${error ? " portal-error" : ""}`} role={error ? "alert" : "status"}>{message}</p>
    : null;
}

export function SubmissionDetails({ submission }: { submission: Submission }) {
  const content = submission.icerik;
  const link = /^https?:\/\/\S+$/i.test(content.trim()) ? URL.parse(content.trim()) : null;
  return (
    <>
      <p className="portal-copy">
        {link
          ? <a className="portal-link" href={link.href} rel="noreferrer noopener" target="_blank">{content}</a>
          : content}
      </p>
      <p className="portal-meta">Teslim · {formatDate(submission.teslim_tarihi)} · {submission.puan === null ? "Puan bekleniyor" : `Puan ${submission.puan}/100`}</p>
      {submission.dosya_yolu && (
        <a className="portal-link" href={`/dosya/${submission.dosya_yolu}`}>Teslim dosyasını indir ↓</a>
      )}
    </>
  );
}
