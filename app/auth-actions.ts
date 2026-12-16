"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/portal";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function authMessage(path: string, message: string): never {
  redirect(`${path}?mesaj=${encodeURIComponent(message)}`);
}

export async function signIn(form: FormData) {
  if (!hasSupabaseConfig()) redirect("/giris");
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({
    email: field(form, "email").trim(),
    password: field(form, "sifre"),
  });
  if (error) authMessage("/giris", "Giriş yapılamadı. Bilgilerini ve e-posta onayını kontrol et.");
  redirect("/panel");
}

export async function signUp(form: FormData) {
  if (!hasSupabaseConfig()) redirect("/kayit");
  const ad = field(form, "ad").trim();
  const soyad = field(form, "soyad").trim();
  const password = field(form, "sifre");
  if (!ad || !soyad || ad.length > 80 || soyad.length > 80 || password.length < 8) {
    authMessage("/kayit", "Ad ve soyadını gir. Şifren en az 8 karakter olmalıdır.");
  }

  const db = await createClient();
  const { data, error } = await db.auth.signUp({
    email: field(form, "email").trim(),
    password,
    options: { data: { ad, soyad } },
  });
  if (error) authMessage("/kayit", "Hesap oluşturulamadı. E-posta adresini ve şifreni kontrol et.");
  if (data.session) redirect("/panel");
  authMessage("/giris", "Hesabını onaylamak için e-posta kutunu kontrol et.");
}

export async function signOut() {
  if (!hasSupabaseConfig()) redirect("/");
  const db = await createClient();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) authMessage("/giris", "Oturum kapatılamadı. Tekrar dene.");
  redirect("/");
}
