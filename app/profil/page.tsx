import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { signOut } from "@/app/auth-actions";
import { Notice, Portal } from "@/app/ui/portal";
import { ProfileAvatar } from "@/app/ui/profile-avatar";
import { fullName, getPortalSession, roleLabels } from "@/lib/portal";

export const instant = false;

export default async function ProfilePage() {
  await connection();
  const session = await getPortalSession();

  if (session.status === "profile") {
    return (
      <main className="auth-page portal">
        <div className="auth-card">
          <Link className="portal-link" href="/">← Ana sayfa</Link>
          <h1>Profilim</h1>
          {session.user.email && <p>{session.user.email}</p>}
          <Notice error message="Oturumun açık. Portal profilin şu anda yüklenemiyor." />
          <form action={signOut}>
            <button className="portal-button">Çıkış yap</button>
          </form>
        </div>
      </main>
    );
  }

  if (session.status !== "ready") redirect("/giris");

  const { profile, user } = session;
  return (
    <Portal profile={profile} title="Profilim">
      <section className="portal-card profile-card" aria-labelledby="account-heading">
        <div className="profile-summary">
          <ProfileAvatar profile={profile} />
          <div>
            <p className="portal-meta">Kampüs Portalı hesabı</p>
            <h2 id="account-heading">{fullName(profile)}</h2>
          </div>
        </div>
        <dl className="profile-details">
          <div>
            <dt>E-posta adresi</dt>
            <dd>{user.email ?? "E-posta adresi bulunamadı"}</dd>
          </div>
          <div>
            <dt>Rol</dt>
            <dd>{roleLabels[profile.rol]}</dd>
          </div>
        </dl>
      </section>
    </Portal>
  );
}
