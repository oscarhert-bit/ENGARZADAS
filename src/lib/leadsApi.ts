import { supabase } from './supabase';

export type LeadInterest = 'nuevas' | 'reposicion';

export interface Lead {
  id: string;
  createdAt: string;
  name: string;
  whatsapp: string;
  interest: LeadInterest;
  productSku: string | null;
  productName: string | null;
  handled: boolean;
}

/** Devuelve el celular chileno como 569XXXXXXXX, o null si no es válido. */
export function normalizeChileanMobile(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('56')) digits = digits.slice(2);
  if (digits.length === 9 && digits.startsWith('9')) return `56${digits}`;
  return null;
}

export async function submitLead(input: {
  name: string;
  whatsapp: string;
  interest: LeadInterest;
  productSku?: string;
  productName?: string;
}): Promise<string | null> {
  const { error } = await supabase.from('leads').insert({
    name: input.name.trim().slice(0, 80),
    whatsapp: input.whatsapp,
    interest: input.interest,
    product_sku: input.productSku ?? null,
    product_name: input.productName ?? null,
    consent: true,
  });
  return error ? 'No pudimos guardar tus datos. Intenta de nuevo en un momento.' : null;
}

interface LeadRow {
  id: string;
  created_at: string;
  name: string;
  whatsapp: string;
  interest: LeadInterest;
  product_sku: string | null;
  product_name: string | null;
  handled: boolean;
}

export async function fetchLeads(): Promise<Lead[]> {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return ((data ?? []) as LeadRow[]).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    name: r.name,
    whatsapp: r.whatsapp,
    interest: r.interest,
    productSku: r.product_sku,
    productName: r.product_name,
    handled: r.handled,
  }));
}

export async function countPendingLeads(): Promise<number> {
  const { count, error } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('handled', false);
  if (error) return 0;
  return count ?? 0;
}

export async function setLeadHandled(id: string, handled: boolean): Promise<void> {
  const { error } = await supabase.from('leads').update({ handled }).eq('id', id);
  if (error) throw error;
}

export async function deleteLead(id: string): Promise<void> {
  const { error } = await supabase.from('leads').delete().eq('id', id);
  if (error) throw error;
}
