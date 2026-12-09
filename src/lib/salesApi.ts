import { Product } from '../types/catalog';
import { toProduct } from './catalogApi';
import { supabase } from './supabase';

/** Datos de una compradora (privados: solo los ve la administradora). */
export interface Buyer {
  id: string;
  createdAt: string;
  name: string;
  phone: string; // 569XXXXXXXX
  email: string;
  address: string;
  commune: string;
  pickup: boolean;
  notes: string;
  marketingOk: boolean;
}

export type SaleStatus = 'Reservado' | 'Vendido' | 'Cancelado';

export interface Sale {
  id: string;
  createdAt: string;
  productId: string | null;
  productSku: string;
  productName: string;
  priceClp: number;
  qty: number;
  status: SaleStatus;
  buyerId: string | null;
  dispatched: boolean;
  /** Lo que se le paga a Blue por el despacho de esta venta (0 si no se anotó). */
  shippingCostClp: number;
  /** Lo que se le cobra a la clienta por el despacho. */
  shippingChargedClp: number;
}

/** Lo que la administradora escribe en la ficha (id vacío = compradora nueva). */
export interface BuyerInput {
  id?: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  commune: string;
  pickup: boolean;
  notes: string;
  marketingOk: boolean;
}

const toBuyer = (r: any): Buyer => ({
  id: r.id,
  createdAt: r.created_at,
  name: r.name,
  phone: r.phone,
  email: r.email ?? '',
  address: r.address ?? '',
  commune: r.commune ?? '',
  pickup: r.pickup,
  notes: r.notes ?? '',
  marketingOk: r.marketing_ok,
});

const toSale = (r: any): Sale => ({
  id: r.id,
  createdAt: r.created_at,
  productId: r.product_id,
  productSku: r.product_sku,
  productName: r.product_name,
  priceClp: r.price_clp,
  qty: r.qty,
  status: r.status,
  buyerId: r.buyer_id,
  dispatched: r.dispatched,
  shippingCostClp: r.shipping_cost_clp ?? 0,
  shippingChargedClp: r.shipping_charged_clp ?? 0,
});

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function fetchBuyers(): Promise<Buyer[]> {
  const { data, error } = await supabase
    .from('buyers')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000);
  fail(error);
  return (data ?? []).map(toBuyer);
}

export async function fetchSales(): Promise<Sale[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000);
  fail(error);
  return (data ?? []).map(toSale);
}

/** Registra reserva/venta. Devuelve la pieza ya actualizada (stock y estado). */
export async function registerSale(input: {
  productId: string;
  status: 'Reservado' | 'Vendido';
  qty: number;
  buyer: BuyerInput | null;
  shipping?: { cost: number; charged: number } | null;
}): Promise<{ product: Product; shippingSaved: boolean }> {
  const { data, error } = await supabase.rpc('register_sale', {
    p_product_id: input.productId,
    p_status: input.status,
    p_qty: input.qty,
    p_buyer: input.buyer && {
      id: input.buyer.id ?? '',
      name: input.buyer.name,
      phone: input.buyer.phone,
      email: input.buyer.email,
      address: input.buyer.address,
      commune: input.buyer.commune,
      pickup: input.buyer.pickup,
      notes: input.buyer.notes,
      marketing_ok: input.buyer.marketingOk,
    },
  });
  fail(error);
  const result = data as { sale_id: string; product: unknown };
  let shippingSaved = true;
  if (input.shipping) {
    try {
      await setSaleShipping(result.sale_id, input.shipping.cost, input.shipping.charged);
    } catch {
      shippingSaved = false; // la venta ya quedó guardada; el despacho se puede agregar desde la lista
    }
  }
  return { product: toProduct(result.product), shippingSaved };
}

/** Anota (o corrige) el despacho de una venta: lo que se paga a Blue y lo que se cobra a la clienta. */
export async function setSaleShipping(saleId: string, cost: number, charged: number): Promise<void> {
  const { error } = await supabase
    .from('sales')
    .update({ shipping_cost_clp: Math.round(cost), shipping_charged_clp: Math.round(charged) })
    .eq('id', saleId);
  fail(error);
}

export async function markSaleSold(saleId: string): Promise<Product | null> {
  const { data, error } = await supabase.rpc('mark_sale_sold', { p_sale_id: saleId });
  fail(error);
  return data ? toProduct(data) : null;
}

export async function cancelSale(saleId: string): Promise<Product | null> {
  const { data, error } = await supabase.rpc('cancel_sale', { p_sale_id: saleId });
  fail(error);
  return data ? toProduct(data) : null;
}

export async function setSaleDispatched(saleId: string, dispatched: boolean): Promise<void> {
  const { error } = await supabase.from('sales').update({ dispatched }).eq('id', saleId);
  fail(error);
}

export async function setBuyerMarketing(buyerId: string, marketingOk: boolean): Promise<void> {
  const { error } = await supabase
    .from('buyers')
    .update({ marketing_ok: marketingOk })
    .eq('id', buyerId);
  fail(error);
}

export async function deleteBuyer(buyerId: string): Promise<void> {
  const { error } = await supabase.from('buyers').delete().eq('id', buyerId);
  fail(error);
}

/* ---------- Utilidades de texto ---------- */

/** Bloque listo para pegar al preparar el despacho. */
export function buildDispatchText(buyer: Buyer, items: Sale[]): string {
  const lines = [
    `Nombre: ${buyer.name}`,
    `Celular: +${buyer.phone}`,
    buyer.email ? `Correo: ${buyer.email}` : '',
    buyer.pickup
      ? 'Entrega: retira en persona'
      : `Dirección: ${[buyer.address, buyer.commune].filter(Boolean).join(', ') || '(sin dirección)'}`,
    buyer.notes ? `Notas: ${buyer.notes}` : '',
    'Piezas:',
    ...items.map((s) => `• ${s.productName} (${s.productSku})${s.qty > 1 ? ` x${s.qty}` : ''}`),
  ];
  return lines.filter(Boolean).join('\n');
}

function csvCell(v: string): string {
  return `"${v.replace(/"/g, '""')}"`;
}

/** CSV que abre Excel/Google Sheets y sirve para listas de difusión o mailing. */
export function buildBuyersCsv(buyers: Buyer[]): string {
  const head = ['Nombre', 'Celular', 'Correo', 'Comuna', 'Acepta novedades'];
  const rows = buyers.map((b) => [
    b.name,
    `+${b.phone}`,
    b.email,
    b.commune,
    b.marketingOk ? 'Sí' : 'No',
  ]);
  // BOM para que Excel respete las tildes
  return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}
