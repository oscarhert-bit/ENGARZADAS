export type ProductCategory = string;

export type StockStatus =
  | 'Disponible'
  | 'Pocas unidades'
  | 'Reservado'
  | 'Vendido'
  | 'Agotado';

/** Se puede pedir por WhatsApp / sumar a la selección. */
export const isPurchasable = (status: StockStatus): boolean =>
  status === 'Disponible' || status === 'Pocas unidades';

export type OriginBadge = 'Hecho a mano' | 'Selección Engarzadas';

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
  /** Unidades disponibles. null = sin dato (no se muestra al cliente). */
  stock?: number | null;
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
  tiktokHandle: string;
  showCategoryFilters: boolean;
}
