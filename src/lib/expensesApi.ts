import { supabase } from './supabase';

/** Un gasto de la operación (privado: solo lo ve la administradora). */
export interface Expense {
  id: string;
  createdAt: string;
  spentOn: string; // YYYY-MM-DD
  item: string;
  category: string;
  amountClp: number;
  /** Lo que se le cobró a la clienta por este gasto (solo despachos). Cuenta como ingreso. */
  chargedClp: number;
}

export const SHIPPING_CATEGORY = 'Despacho';

export const EXPENSE_CATEGORIES = [
  'Piezas y materiales',
  SHIPPING_CATEGORY,
  'Empaque',
  'Herramientas digitales',
  'Correo y dominio',
  'Alojamiento web',
  'Inteligencia artificial',
  'Otros',
] as const;

const toExpense = (r: any): Expense => ({
  id: r.id,
  createdAt: r.created_at,
  spentOn: r.spent_on,
  item: r.item,
  category: r.category,
  amountClp: r.amount_clp,
  chargedClp: r.charged_clp ?? 0,
});

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Fecha de hoy en Santiago, como YYYY-MM-DD. */
export function todayInSantiago(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
}

export async function fetchExpenses(): Promise<Expense[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(2000);
  fail(error);
  return (data ?? []).map(toExpense);
}

export async function addExpense(input: {
  spentOn: string;
  item: string;
  category: string;
  amountClp: number;
  chargedClp?: number;
}): Promise<void> {
  const { error } = await supabase.from('expenses').insert({
    spent_on: input.spentOn,
    item: input.item.trim(),
    category: input.category,
    amount_clp: Math.round(input.amountClp),
    charged_clp: Math.round(input.chargedClp ?? 0),
  });
  fail(error);
}

export async function deleteExpense(id: string): Promise<void> {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  fail(error);
}
