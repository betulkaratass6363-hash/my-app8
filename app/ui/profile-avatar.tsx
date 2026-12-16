import type { Profile } from "@/lib/portal";

export function ProfileAvatar({ profile }: { profile: Pick<Profile, "ad" | "soyad"> }) {
  const initials = [profile.ad, profile.soyad]
    .map((name) => Array.from(name.trim())[0] ?? "")
    .join("")
    .toLocaleUpperCase("tr-TR");

  return <span aria-hidden="true" className="profile-avatar">{initials}</span>;
}
