import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/portal";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token_hash");
  if (token && url.searchParams.get("type") === "email" && hasSupabaseConfig()) {
    const db = await createClient();
    const { error } = await db.auth.verifyOtp({ token_hash: token, type: "email" });
    if (!error) return NextResponse.redirect(new URL("/panel", url));
  }

  const target = new URL("/giris", url);
  target.searchParams.set("mesaj", "Onay bağlantısı kullanılamadı. E-postandaki güncel bağlantıyı aç.");
  return NextResponse.redirect(target);
}
