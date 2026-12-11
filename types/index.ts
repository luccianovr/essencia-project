export type StockStatus = "in-stock" | "low-stock" | "out-of-stock";
export type Category = "hombre" | "mujer" | "unisex";
export type BadgeVariant = "new" | "low" | "out";
export type Concentration = "EDP" | "EDT";
export type FilterOption = "all" | Category | "disponible";

export interface Product {
  id: string;
  brand: string;
  name: string;
  description: string;
  price: number;
  volume: number;
  concentration: Concentration;
  image?: string;
  emoji?: string;
  categories: Category[];
  stockStatus: StockStatus;
  stockCount: number;
  badge?: BadgeVariant;
  isNew: boolean;
}

export interface Stat {
  value: string;
  label: string;
}

export interface NavItem {
  label: string;
  href: string;
}
