"use server";

import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/portal";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function authMessage(path: string, message: string, error = true): never {
  const query = new URLSearchParams({ mesaj: message });
  if (error) query.set("hata", "1");
  redirect(`${path}?${query}`);
}

function signupError(error: AuthError) {
  switch (error.code) {
    case "weak_password":
      return "Supabase bu şifreyi kabul etmedi. En az 8 karakterli, harf ve rakam içeren bir şifre dene.";
    case "email_address_invalid":
    case "email_address_not_authorized":
      return "Bu e-posta adresi kayıt için kabul edilmedi. Kullanabildiğin geçerli bir adres gir.";
    case "email_exists":
    case "user_already_exists":
      return "Bu e-postayla bir hesap var. Oturum aç sayfasından giriş yap.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "Supabase projesinde e-posta ile yeni kayıt kapalı.";
    case "over_email_send_rate_limit":
      return "Supabase e-posta gönderim sınırına ulaştı. Biraz bekleyip tekrar dene.";
    case "over_request_rate_limit":
      return "Çok fazla kayıt denemesi yapıldı. Biraz sonra yeniden dene.";
  }

  if (/database error (saving|creating) new user/i.test(error.message)) {
    return "Supabase yeni hesabın profilini oluşturamadı. Auth günlüklerindeki veritabanı hatası kontrol edilmeli.";
  }
  if (/error sending .*email/i.test(error.message)) {
    return "Supabase onay e-postasını gönderemedi. Projenin e-posta gönderim ayarları kontrol edilmeli.";
  }
  if (error.name === "AuthRetryableFetchError" || (error.status !== undefined && error.status >= 500)) {
    return "Kayıt servisine şu anda ulaşılamıyor. Biraz sonra tekrar dene.";
  }
  return "Kayıt tamamlanamadı. Supabase Auth günlüğünden kayıt denemesinin nedeni kontrol edilebilir.";
}

export async function signIn(form: FormData) {
  if (!hasSupabaseConfig()) redirect("/giris");
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({
    email: field(form, "email").trim(),
    password: field(form, "sifre"),
  });
  if (error) {
    if (error.code === "email_not_confirmed") {
      authMessage("/giris", "Bu hesabın e-posta onayı tamamlanmamış. Gelen kutundaki onay bağlantısını aç.");
    }
    if (error.code === "invalid_credentials") authMessage("/giris", "E-posta adresi veya şifre yanlış.");
    if (error.status === 429) authMessage("/giris", "Çok fazla giriş denemesi yapıldı. Biraz sonra yeniden dene.");
    authMessage("/giris", "Şu anda giriş yapılamadı. Biraz sonra yeniden dene.");
  }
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
  if (error) {
    console.warn("Supabase signup failed", { code: error.code ?? error.name, status: error.status });
    authMessage("/kayit", signupError(error));
  }
  if (data.session) redirect("/panel");
  authMessage("/giris", "Onay e-postası geldiyse bağlantıyı aç. Hesabın zaten açıksa oturum açabilirsin.", false);
}

export async function signOut() {
  if (!hasSupabaseConfig()) redirect("/");
  const db = await createClient();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) authMessage("/giris", "Oturum kapatılamadı. Tekrar dene.");
  redirect("/");
}
