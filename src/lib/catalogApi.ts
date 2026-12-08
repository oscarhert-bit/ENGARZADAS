import { CategoryConfig, Product, StoreSettings } from '../types/catalog';
import { supabase } from './supabase';

const BUCKET = 'product-images';

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/* ---------- Conversión fila <-> objeto de la app ---------- */

export const toProduct = (r: any): Product => ({
  id: r.id,
  sku: r.sku,
  name: r.name,
  category: r.category,
  priceClp: r.price_clp,
  status: r.status,
  stock: r.stock ?? null,
  origin: r.origin,
  featured: r.featured,
  description: r.description,
  occasion: r.occasion,
  material: r.material,
  dimensions: r.dimensions,
  careInstructions: r.care_instructions ?? [],
  images: r.images ?? [],
  createdAt: r.created_at,
});

const toProductRow = (p: Product) => ({
  id: p.id,
  sku: p.sku,
  name: p.name,
  category: p.category,
  price_clp: p.priceClp,
  status: p.status,
  stock: p.stock ?? null,
  origin: p.origin,
  featured: p.featured,
  description: p.description,
  occasion: p.occasion,
  material: p.material,
  dimensions: p.dimensions,
  care_instructions: p.careInstructions,
  images: p.images,
  created_at: p.createdAt,
});

const toCategory = (r: any): CategoryConfig => ({
  id: r.id,
  label: r.label,
  codePrefix: r.code_prefix,
  defaultOrigin: r.default_origin,
  isHandmade: r.is_handmade,
  visible: r.visible,
});

const toCategoryRow = (c: CategoryConfig, order: number) => ({
  id: c.id,
  label: c.label,
  code_prefix: c.codePrefix,
  default_origin: c.defaultOrigin,
  is_handmade: c.isHandmade,
  visible: c.visible,
  sort_order: order,
});

/* ---------- Fotos ---------- */

async function uploadDataUrl(dataUrl: string, productId: string, index: number) {
  const blob = await (await fetch(dataUrl)).blob();
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${productId}/${Date.now()}-${index}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false });
  fail(error);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Las fotos subidas desde el celular llegan como data:...; se suben y se reemplazan por su URL. */
async function resolveImages(productId: string, images: string[]): Promise<string[]> {
  return Promise.all(
    images.map((src, i) => (src.startsWith('data:') ? uploadDataUrl(src, productId, i) : src))
  );
}

/* ---------- Lectura ---------- */

export async function fetchCatalog() {
  const [prods, cats, sett] = await Promise.all([
    supabase.from('products').select('*').order('created_at', { ascending: false }),
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  fail(prods.error);
  fail(cats.error);
  fail(sett.error);
  const s = sett.data;
  const settings: StoreSettings | null = s
    ? {
        whatsappPhone: s.whatsapp_phone,
        instagramHandle: s.instagram_handle,
        tiktokHandle: s.tiktok_handle,
        showCategoryFilters: s.show_category_filters,
      }
    : null;
  return {
    products: (prods.data ?? []).map(toProduct),
    categories: (cats.data ?? []).map(toCategory),
    settings,
  };
}

/* ---------- Escritura (solo con sesión de administrador) ---------- */

export async function saveProduct(product: Product): Promise<Product> {
  const images = await resolveImages(product.id, product.images);
  const saved = { ...product, images };
  const { error } = await supabase.from('products').upsert(toProductRow(saved));
  fail(error);
  return saved;
}

export async function removeProduct(id: string) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  fail(error);
}

export async function saveCategories(list: CategoryConfig[], orders: number[]) {
  if (list.length === 0) return;
  const { error } = await supabase
    .from('categories')
    .upsert(list.map((c, i) => toCategoryRow(c, orders[i])));
  fail(error);
}

export async function removeCategory(id: string) {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  fail(error);
}

export async function saveSettings(settings: StoreSettings) {
  const { error } = await supabase.from('store_settings').upsert({
    id: 1,
    whatsapp_phone: settings.whatsappPhone,
    instagram_handle: settings.instagramHandle,
    tiktok_handle: settings.tiktokHandle,
    show_category_filters: settings.showCategoryFilters,
  });
  fail(error);
}

/** Deja la base idéntica a las listas recibidas (importar catálogo / volver al ejemplo). */
export async function replaceAll(
  products: Product[],
  categories: CategoryConfig[]
): Promise<Product[]> {
  await saveCategories(categories, categories.map((_, i) => i));
  const saved: Product[] = [];
  for (const p of products) saved.push(await saveProduct(p));

  const [existingP, existingC] = await Promise.all([
    supabase.from('products').select('id'),
    supabase.from('categories').select('id'),
  ]);
  fail(existingP.error);
  fail(existingC.error);
  const keepP = new Set(products.map((p) => p.id));
  const keepC = new Set(categories.map((c) => c.id));
  const dropP = (existingP.data ?? []).map((r) => r.id).filter((id) => !keepP.has(id));
  const dropC = (existingC.data ?? []).map((r) => r.id).filter((id) => !keepC.has(id));
  if (dropP.length) fail((await supabase.from('products').delete().in('id', dropP)).error);
  if (dropC.length) fail((await supabase.from('categories').delete().in('id', dropC)).error);
  return saved;
}
