import type { Category, Concentration } from "@/types";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

export type ProductRow = {
  id: string; brand: string; name: string; description: string; price: number; volume: number;
  concentration: Concentration; categories: Category[]; stock_count: number; is_new: boolean;
};
export type FormErrors = Partial<Record<keyof ProductRow | "image" | "form", string>>;

const CATEGORIES: Category[] = ["hombre", "mujer", "unisex"];
const CONCENTRATIONS: Concentration[] = ["EDP", "EDT"];

export function parseProduct(fd: FormData): { row: ProductRow; image: File | null; errors: FormErrors } {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const errors: FormErrors = {};
  const int = (k: "price" | "stock_count" | "volume", min: number) => {
    const v = s(k);
    const n = /^\d+$/.test(v) ? Number(v) : NaN;
    if (!Number.isSafeInteger(n) || n < min) errors[k] = k === "price" ? "Precio inválido" : `${k === "volume" ? "Volumen" : "Stock"} inválido`;
    return Number.isSafeInteger(n) ? n : 0;
  };

  const id = s("id"), brand = s("brand"), name = s("name"), description = s("description");
  if (!/^[a-z0-9-]+$/.test(id)) errors.id = "ID inválido (minúsculas, números y guiones)";
  if (!brand) errors.brand = "Marca requerida";
  if (!name) errors.name = "Nombre requerido";
  if (!description) errors.description = "Descripción requerida";
  const price = int("price", 0), volume = int("volume", 1), stock_count = int("stock_count", 0);

  const concentration = s("concentration") as Concentration;
  if (!CONCENTRATIONS.includes(concentration)) errors.concentration = "Concentración inválida";
  const categories = fd.getAll("categories").map(String) as Category[];
  if (!categories.length || !categories.every((c) => CATEGORIES.includes(c))) errors.categories = "Elegí al menos una categoría válida";

  const file = fd.get("image");
  const image = file instanceof File && file.size > 0 ? file : null;
  if (image && !IMAGE_TYPES.includes(image.type)) errors.image = "Imagen: sólo PNG, JPEG o WebP";
  else if (image && image.size > MAX_IMAGE_BYTES) errors.image = "Imagen: máximo 4 MB";

  return {
    row: { id, brand, name, description, price, volume, concentration, categories,
      stock_count, is_new: fd.get("is_new") !== null },
    image, errors,
  };
}
