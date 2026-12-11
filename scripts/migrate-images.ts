// Sube las imágenes locales (public/images) a Supabase Storage y actualiza products.image.
// Uso: npx tsx scripts/migrate-images.ts   (idempotente: las filas con URL se saltean)
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });

// Copia de BUCKET en lib/storage.ts: importarlo arrastraría supabaseAdmin (crea el cliente al importar).
const BUCKET = "product-images";
const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}
const supabase = createClient(url, key);

async function main() {
  const { data, error } = await supabase.from("products").select("id, image");
  if (error) throw new Error(error.message);

  let migrated = 0;
  let skipped = 0;
  const missing: string[] = [];
  const failed: string[] = [];
  const deletable: string[] = [];

  for (const row of data ?? []) {
    const image: string | null = row.image;
    if (!image || !image.startsWith("/images/")) {
      skipped++;
      continue;
    }
    const ext = path.extname(image).toLowerCase();
    const contentType = TYPES[ext];
    let body: Buffer;
    try {
      if (!contentType) throw new Error("extensión no soportada");
      body = await readFile(path.join(process.cwd(), "public", image));
    } catch (e) {
      console.log(`faltante ${row.id}: ${image} (${(e as Error).message})`);
      missing.push(row.id);
      continue;
    }

    const objectPath = `products/${row.id}-${Date.now()}${ext === ".jpeg" ? ".jpg" : ext}`;
    const up = await supabase.storage.from(BUCKET).upload(objectPath, body, { contentType, upsert: false });
    if (up.error) {
      console.error(`error subiendo ${row.id}: ${up.error.message}`);
      failed.push(row.id);
      continue;
    }
    const publicUrl = supabase.storage.from(BUCKET).getPublicUrl(objectPath).data.publicUrl;
    const upd = await supabase.from("products").update({ image: publicUrl }).eq("id", row.id);
    if (upd.error) {
      console.error(`error actualizando ${row.id}: ${upd.error.message}`);
      const rm = await supabase.storage.from(BUCKET).remove([objectPath]);
      if (rm.error) console.error(`no se pudo borrar ${objectPath}: ${rm.error.message}`);
      failed.push(row.id);
      continue;
    }
    migrated++;
    deletable.push(`public${image}`);
  }

  console.log(`migradas ${migrated}, salteadas ${skipped}, faltantes [${missing.join(", ")}]`);
  if (failed.length) console.log(`fallidas [${failed.join(", ")}]`);
  console.log("Archivos locales que ya se pueden borrar:");
  for (const f of deletable) console.log(`  ${f}`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
