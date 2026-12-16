import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "ogrenci" | "ogretmen" | "yonetici";

export const roleLabels: Record<Role, string> = {
  ogrenci: "Öğrenci",
  ogretmen: "Öğretmen",
  yonetici: "Yönetici",
};

export const rolePanels = {
  ogrenci: { href: "/panel", label: "Panelim" },
  ogretmen: { href: "/ogretmen", label: "Öğretmen paneli" },
  yonetici: { href: "/yonetim", label: "Yönetim paneli" },
} as const satisfies Record<Role, { href: string; label: string }>;

export type Profile = { id: string; ad: string; soyad: string; rol: Role };
export type Course = {
  id: number;
  ad: string;
  aciklama: string;
  ogretmen_id: string;
};
export type Assignment = {
  id: number;
  baslik: string;
  aciklama: string;
  son_teslim: string;
};
export type Submission = {
  id: number;
  odev_id: number;
  ogrenci_id: string;
  ogrenci_adi: string;
  icerik: string;
  dosya_yolu: string | null;
  teslim_tarihi: string;
  puan: number | null;
};

export function fullName(profile: Pick<Profile, "ad" | "soyad">) {
  return `${profile.ad} ${profile.soyad}`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}

export function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export const getPortalSession = cache(async () => {
  if (!hasSupabaseConfig()) return { status: "setup" } as const;

  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (!user) {
    return { status: error && error.name !== "AuthSessionMissingError" ? "error" : "guest" } as const;
  }

  const { data: profile, error: profileError } = await db
    .from("kullanicilar")
    .select("id, ad, soyad, rol")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (profileError || !profile) return { status: "profile", user } as const;
  return { status: "ready", db, user, profile } as const;
});

export async function requirePortalSession() {
  const session = await getPortalSession();
  if (session.status !== "ready") redirect("/giris");
  return session;
}
