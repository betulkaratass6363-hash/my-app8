import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function DersListesi() {
  await connection();

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return <p className="mt-4">Ders listesi için Supabase bağlantısı henüz ayarlanmadı.</p>;
  }

  const supabase = await createClient();
  const { data: dersler, error } = await supabase
    .from("dersler")
    .select("id, ad")
    .order("id");

  if (error) {
    const message =
      error.code === "PGRST205"
        ? "Ders listesi henüz hazırlanmadı."
        : "Ders listesi şu anda yüklenemiyor.";

    return <p className="mt-4">{message}</p>;
  }

  if (dersler.length === 0) {
    return <p className="mt-4">Listelenecek ders bulunamadı.</p>;
  }

  return (
    <ul className="mt-4 list-disc pl-6">
      {dersler.map((ders) => (
        <li key={ders.id}>{ders.ad}</li>
      ))}
    </ul>
  );
}

export default function Dersler() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Dersler</h1>
      <Suspense fallback={<p className="mt-4">Yükleniyor...</p>}>
        <DersListesi />
      </Suspense>
      <Link href="/" className="mt-4 inline-block underline">
        Ana sayfa
      </Link>
    </main>
  );
}
