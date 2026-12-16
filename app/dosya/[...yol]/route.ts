import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/portal";

export async function GET(_request: Request, { params }: RouteContext<"/dosya/[...yol]">) {
  const { yol } = await params;
  if (yol.length !== 3 || !hasSupabaseConfig()) return new Response(null, { status: 404 });

  const [student, assignment, filename] = yol;
  if (!/^[\da-f-]{36}$/i.test(student) || !/^\d+$/.test(assignment)
    || !/^[a-z\d][a-z\d._-]{0,199}$/i.test(filename)) {
    return new Response(null, { status: 404 });
  }

  const db = await createClient();
  const { data, error } = await db.storage.from("ders-teslimleri").download(yol.join("/"));
  if (error) return new Response(null, { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
