import { supabaseAdmin } from "@/lib/supabase-admin";

export const BUCKET = "product-images";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function uploadProductImage(id: string, file: File): Promise<string> {
  const path = `products/${id}-${Date.now()}.${EXT[file.type]}`;
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function deleteProductImage(url: string | null | undefined): Promise<void> {
  const marker = `/object/public/${BUCKET}/`;
  const i = url ? url.indexOf(marker) : -1;
  if (!url || i < 0) return;
  const path = decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
  const { error } = await supabaseAdmin.storage.from(BUCKET).remove([path]);
  if (error) console.error("deleteProductImage failed", error);
}
