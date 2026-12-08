import { SEED_CATEGORIES } from '../data/seedCatalog';
import { CategoryConfig, Product, ProductCategory, isPurchasable } from '../types/catalog';

export function getCategoryMeta(
  categoryId: ProductCategory,
  categories: CategoryConfig[] = SEED_CATEGORIES
): CategoryConfig {
  return (
    categories.find((c) => c.id === categoryId) ??
    categories[0] ??
    SEED_CATEGORIES[0]
  );
}

export function formatClp(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return '$' + safe.toLocaleString('es-CL');
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '56999272083';
  if (digits.startsWith('56')) return digits;
  if (digits.startsWith('9') && digits.length === 9) return `56${digits}`;
  return digits;
}

export function formatWhatsappDisplay(raw: string): string {
  const digits = normalizeWhatsappNumber(raw);
  if (digits.length === 11 && digits.startsWith('569')) {
    return `+56 9 ${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return raw;
}

function resolveShareableImageOrDetailUrl(product: Product): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const firstImg = product.images[0] || '';

  if (firstImg.startsWith('http://') || firstImg.startsWith('https://')) {
    return firstImg;
  }
  if (firstImg.startsWith('/') && origin) {
    return `${origin}${firstImg}`;
  }
  if (origin) {
    return `${origin}/?pieza=${encodeURIComponent(product.sku)}`;
  }
  return '';
}

export function buildSingleProductWhatsappUrl(
  phone: string,
  product: Product
): string {
  const cleanPhone = normalizeWhatsappNumber(phone);
  const priceText = formatClp(product.priceClp);
  const photoUrl = resolveShareableImageOrDetailUrl(product);

  const lines = [
    '¡Hola Engarzadas! 💜 Quiero comprar esta pieza:',
    `• ${product.name} (Cód: ${product.sku})`,
    `• Precio: ${priceText}`,
  ];

  if (photoUrl) {
    lines.push(`• Foto: ${photoUrl}`);
  }

  lines.push('', '¿Me ayudas a coordinar el pago y la entrega?');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildSelectionWhatsappUrl(
  phone: string,
  products: Product[],
  giftNote?: { isGift: boolean; para: string; de: string }
): string {
  const cleanPhone = normalizeWhatsappNumber(phone);
  const total = products.reduce((sum, item) => sum + item.priceClp, 0);

  const lines = products.map((item, idx) => {
    const photoUrl = resolveShareableImageOrDetailUrl(item);
    const base = `${idx + 1}. ${item.name} (Cód: ${item.sku}) — ${formatClp(item.priceClp)}`;
    return photoUrl ? `${base}\n   Foto: ${photoUrl}` : base;
  });

  const header = '¡Hola Engarzadas! 💜 Elegí estas piezas del catálogo para comprar:\n\n';
  let footer = `\n\nTotal: ${formatClp(total)}`;

  if (giftNote?.isGift) {
    const paraText = giftNote.para.trim() ? `Para: ${giftNote.para.trim()}` : '';
    const deText = giftNote.de.trim() ? `De: ${giftNote.de.trim()}` : '';
    const giftDetails = [paraText, deText].filter(Boolean).join(' · ');
    footer += `\n🎁 Es para regalo${giftDetails ? ` (${giftDetails})` : ''}.`;
  } else {
    footer += '\n¿Me ayudas a cerrar mi compra?';
  }

  const message = `${header}${lines.join('\n')}${footer}`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function generateNextSku(
  categoryId: ProductCategory,
  existingProducts: Product[],
  categories: CategoryConfig[] = SEED_CATEGORIES
): string {
  const meta = getCategoryMeta(categoryId, categories);
  const prefix = meta.codePrefix;
  let maxNum = 0;

  for (const item of existingProducts) {
    if (item.sku.toUpperCase().startsWith(prefix.toUpperCase())) {
      const suffix = item.sku.slice(prefix.length).replace(/\D/g, '');
      const parsed = Number.parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const next = String(maxNum + 1).padStart(2, '0');
  return `${prefix}${next}`;
}

export function slugifyCategory(label: string): string {
  return (
    label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`
  );
}

/** Unidades que siguen contadas en una pieza reservada (puede liberarse). */
export function reservedStockLabel(product: Product): string | null {
  if (product.status !== 'Reservado') return null;
  const n = product.stock;
  if (n == null || n < 1) return null;
  return n === 1 ? '1 unidad' : `${n} unidades`;
}

/** Texto de stock para el cliente: solo si la pieza se puede pedir y hay un número cargado. */
export function stockLabel(product: Product): string | null {
  if (!isPurchasable(product.status)) return null;
  const n = product.stock;
  if (n == null || n < 1) return null;
  return n === 1 ? '¡Última disponible!' : `${n} disponibles`;
}
