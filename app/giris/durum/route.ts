import { connection } from "next/server";

function result(durum: string, mesaj: string, supabaseHttp?: number) {
  return Response.json(
    { durum, mesaj, ...(supabaseHttp === undefined ? {} : { supabase_http: supabaseHttp }) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  await connection();
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!value || !key) {
    return result("ayar_eksik", "Vercel Production ortamındaki Supabase adresi ve publishable key kontrol edilmeli.");
  }

  const project = URL.parse(value);
  if (!project || !["https:", "http:"].includes(project.protocol) || project.username || project.password) {
    return result("adres_gecersiz", "Vercel’deki Supabase proje adresi geçersiz.");
  }

  try {
    const health = await fetch(new URL("/auth/v1/health", project), {
      headers: { apikey: key },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });

    if (health.ok) {
      return result("auth_erisilebilir", "Vercel Supabase Auth’a ulaşabiliyor. Kayıt hatasının ayrıntısı için Supabase Auth Logs’u kontrol et.", health.status);
    }

    if ([401, 403].includes(health.status)) {
      return result("istek_reddedildi", "Supabase isteği reddetti. Vercel’deki proje adresi ile publishable key’in aynı projeye ait olduğunu kontrol et.", health.status);
    }

    return result("auth_hatasi", "Supabase Auth hata döndürdü. Supabase panelinde projenin çalışır durumda olduğunu kontrol et.", health.status);
  } catch {
    return result("baglanti_kurulamadi", "Vercel Supabase Auth’a bağlanamadı. Proje adresini ve projenin durumunu kontrol et.");
  }
}
