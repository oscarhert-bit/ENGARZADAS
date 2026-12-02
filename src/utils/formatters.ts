import { SEED_CATEGORIES } from '../data/seedCatalog';
import { CategoryConfig, Product, ProductCategory } from '../types/catalog';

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
  if (!digits) return '56900000000';
  if (digits.startsWith('56')) return digits;
  if (digits.startsWith('9') && digits.length === 9) return `56${digits}`;
  return digits;
}

export function buildSingleProductWhatsappUrl(
  phone: string,
  product: Product
): string {
  const cleanPhone = normalizeWhatsappNumber(phone);
  const priceText = Math.round(product.priceClp).toLocaleString('es-CL');
  const message = `¡Hola Engarzadas! 💜 Quiero comprar o consultar por ${product.name} (Cód: ${product.sku} - $${priceText}). ¿Está disponible?`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildSelectionWhatsappUrl(
  phone: string,
  products: Product[],
  giftNote?: { isGift: boolean; para: string; de: string }
): string {
  const cleanPhone = normalizeWhatsappNumber(phone);
  const total = products.reduce((sum, item) => sum + item.priceClp, 0);
  const lines = products.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (Cód: ${item.sku}) — ${formatClp(item.priceClp)}`
  );

  const header = '¡Hola Engarzadas! 💜 Quiero pedir esta selección del catálogo:\n\n';
  let footer = `\nTotal referencial: ${formatClp(total)}\n`;

  if (giftNote?.isGift) {
    const paraText = giftNote.para.trim() ? `Para: ${giftNote.para.trim()}` : '';
    const deText = giftNote.de.trim() ? `De: ${giftNote.de.trim()}` : '';
    const giftDetails = [paraText, deText].filter(Boolean).join(' · ');
    footer += `\n🎁 Es para regalo${giftDetails ? ` (${giftDetails})` : ''}.`;
  } else {
    footer += '\n✨ ¿Coordinamos pago y entrega?';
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
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;
}
