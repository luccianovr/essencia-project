import type { BadgeVariant, Product, StockStatus } from "@/types";

export const LOW_STOCK_THRESHOLD = 3;

export function deriveStockStatus(count: number): StockStatus {
  if (count <= 0) return "out-of-stock";
  return count <= LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock";
}

export function deriveBadge(status: StockStatus, isNew: boolean): BadgeVariant | undefined {
  if (status === "out-of-stock") return "out";
  if (status === "low-stock") return "low";
  return isNew ? "new" : undefined;
}

export function formatPrice(n: number): string {
  return "$" + new Intl.NumberFormat("es-AR").format(n);
}

export function mapProduct(row: Record<string, unknown>): Product {
  const stockCount = row.stock_count as number;
  const isNew = Boolean(row.is_new);
  const stockStatus = deriveStockStatus(stockCount);
  return {
    id: row.id as string,
    brand: row.brand as string,
    name: row.name as string,
    description: row.description as string,
    price: row.price as number,
    volume: row.volume as number,
    concentration: row.concentration as Product["concentration"],
    image: (row.image as string) ?? undefined,
    emoji: (row.emoji as string) ?? undefined,
    categories: row.categories as Product["categories"],
    stockStatus,
    stockCount,
    badge: deriveBadge(stockStatus, isNew),
    isNew,
  };
}
