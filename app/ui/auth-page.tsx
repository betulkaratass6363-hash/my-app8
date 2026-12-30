import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { signIn, signUp } from "@/app/auth-actions";
import { getPortalSession } from "@/lib/portal";
import { Notice, type PageQuery } from "./portal";

export async function AuthPage({ register, searchParams }: { register?: boolean; searchParams: PageQuery }) {
  await connection();
  const [{ mesaj, hata }, session] = await Promise.all([searchParams, getPortalSession()]);
  if (session.status === "ready") redirect("/panel");

  return (
    <main className="auth-page portal">
      <div className="auth-card">
        <Link className="portal-link" href="/">← Ana sayfa</Link>
        <h1>{register ? "Öğrenci hesabı aç" : "Oturum aç"}</h1>
        <Notice message={mesaj} error={hata === "1"} />
        {session.status === "setup" ? (
          <Notice error message="Supabase bağlantısı henüz yapılandırılmadı." />
        ) : session.status === "profile" ? (
          <>
            <Notice error message="Oturumun açık. Portal profilin şu anda yüklenemiyor." />
            <Link className="portal-link" href="/profil">Profilime git →</Link>
          </>
        ) : (
          <form className="portal-form" action={register ? signUp : signIn}>
            {register && (
              <div className="portal-pair">
                <label>Ad<input name="ad" autoComplete="given-name" required maxLength={80} /></label>
                <label>Soyad<input name="soyad" autoComplete="family-name" required maxLength={80} /></label>
              </div>
            )}
            <label>E-posta adresi<input name="email" type="email" autoComplete="email" required /></label>
            <label>Şifre<input name="sifre" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required /></label>
            {register && <p className="portal-meta">Şifren en az 8 karakter olmalı.</p>}
            <button>{register ? "Hesabı oluştur" : "Oturum aç"}</button>
          </form>
        )}
        {session.status !== "profile" && (
          <Link className="portal-link" href={register ? "/giris" : "/kayit"}>
            {register ? "Hesabın var mı? Oturum aç" : "Hesabın yok mu? Öğrenci hesabı aç"}
          </Link>
        )}
        <Link className="portal-link" href="/ornek">Hesapsız örnek kampüsü gez →</Link>
      </div>
    </main>
  );
}
