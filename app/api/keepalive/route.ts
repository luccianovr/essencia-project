// Ping diario (Vercel Cron, ver vercel.json) para que Supabase free no pause el proyecto por inactividad.
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await supabase.from("products").select("id").limit(1);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
