export type ProductCategory = string;

export type StockStatus = 'Disponible' | 'Pocas unidades' | 'Agotado';

export type OriginBadge = 'Hecho a mano' | 'Selección Engarzadas';

export type SortOption =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'available-first';

export interface CategoryConfig {
  id: string;
  label: string;
  codePrefix: string;
  defaultOrigin: OriginBadge;
  isHandmade: boolean;
  visible: boolean;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  priceClp: number;
  status: StockStatus;
  origin: OriginBadge;
  featured: boolean;
  description: string;
  occasion: string;
  material: string;
  dimensions: string;
  careInstructions: string[];
  images: string[];
  createdAt: string;
}

export interface StoreSettings {
  whatsappPhone: string;
  instagramHandle: string;
  adminPin: string;
  showCategoryFilters: boolean;
}
