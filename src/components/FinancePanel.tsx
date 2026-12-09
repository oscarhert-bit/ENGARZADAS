import { ExternalLink, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Product } from '../types/catalog';
import {
  EXPENSE_CATEGORIES,
  Expense,
  SHIPPING_CATEGORY,
  addExpense,
  deleteExpense,
  fetchExpenses,
  todayInSantiago,
} from '../lib/expensesApi';
import { Sale, fetchSales } from '../lib/salesApi';
import { formatClp } from '../utils/formatters';
import { ShippingCalculator } from './ShippingCalculator';

interface FinancePanelProps {
  products: Product[];
  onToast: (message: string) => void;
}

const inputCls =
  'w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] focus:outline-none focus:bg-white focus:border-[#593C68]';
const labelCls = 'block text-xs font-semibold text-[#593C68] mb-1';

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const monthLabel = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
};
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[(m || 1) - 1].slice(0, 3)}`;
};

function Stat({
  label,
  value,
  hint,
  tone = 'normal',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'normal' | 'good' | 'bad';
}) {
  const color = tone === 'bad' ? 'text-rose-700' : 'text-[#593C68]';
  return (
    <div className="rounded-2xl border border-[#E8DDF0] bg-white p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#79538C]">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] leading-snug text-[#79538C]">{hint}</p>}
    </div>
  );
}

export function FinancePanel({ products, onToast }: FinancePanelProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [spentOn, setSpentOn] = useState(todayInSantiago());
  const [item, setItem] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [charged, setCharged] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const isShipping = category === SHIPPING_CATEGORY;

  const load = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([fetchSales(), fetchExpenses()]);
      setSales(s);
      setExpenses(e);
      setError('');
    } catch {
      setError('No pudimos cargar los datos. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /* ---------- Cálculos ---------- */

  const money = useMemo(() => {
    const soldSales = sales.filter((s) => s.status === 'Vendido');
    const reservedSales = sales.filter((s) => s.status === 'Reservado');

    // Piezas marcadas Vendido/Reservado antes de existir las fichas: se cuentan a su precio de lista.
    const idsWith = (list: Sale[]) => new Set(list.filter((s) => s.productId).map((s) => s.productId as string));
    const soldIds = idsWith(soldSales);
    const reservedIds = idsWith(reservedSales);
    const unrecordedSold = products.filter((p) => p.status === 'Vendido' && !soldIds.has(p.id));
    const unrecordedReserved = products.filter((p) => p.status === 'Reservado' && !reservedIds.has(p.id));

    const sum = (list: Sale[]) => list.reduce((t, s) => t + s.priceClp * s.qty, 0);
    const sumP = (list: Product[]) => list.reduce((t, p) => t + p.priceClp, 0);

    const sold = sum(soldSales) + sumP(unrecordedSold);
    const reserved = sum(reservedSales) + sumP(unrecordedReserved);
    const shippingCharged = expenses.reduce((t, x) => t + x.chargedClp, 0);
    const spent = expenses.reduce((t, x) => t + x.amountClp, 0);
    const income = sold + shippingCharged;
    const profit = income - spent;
    const projectedIncome = income + reserved;
    const projectedProfit = projectedIncome - spent;

    const byCategory = new Map<string, number>();
    for (const x of expenses) byCategory.set(x.category, (byCategory.get(x.category) ?? 0) + x.amountClp);

    return {
      sold,
      reserved,
      shippingCharged,
      spent,
      income,
      profit,
      margin: income > 0 ? Math.round((profit / income) * 100) : null,
      projectedSales: sold + reserved,
      projectedProfit,
      projectedMargin: projectedIncome > 0 ? Math.round((projectedProfit / projectedIncome) * 100) : null,
      recovered: spent > 0 ? Math.min(100, Math.round((income / spent) * 100)) : null,
      unrecordedSold: unrecordedSold.length,
      unrecordedReserved: unrecordedReserved.length,
      reservedCount: reservedSales.reduce((t, s) => t + s.qty, 0) + unrecordedReserved.length,
      byCategory: [...byCategory.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [sales, expenses, products]);

  const months = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const x of expenses) {
      const key = x.spentOn.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    return [...map.entries()];
  }, [expenses]);

  /* ---------- Acciones ---------- */

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amountNum = Number(amount);
    if (!item.trim()) return setError('Escribe en qué gastaste.');
    if (!amountNum || amountNum <= 0) return setError('Escribe cuánto fue, solo números.');
    setBusy(true);
    try {
      await addExpense({
        spentOn,
        item,
        category,
        amountClp: amountNum,
        chargedClp: isShipping ? Number(charged) || 0 : 0,
      });
      setItem('');
      setAmount('');
      setCharged('');
      setShowCalc(false);
      setSpentOn(todayInSantiago());
      await load();
      onToast('Gasto anotado');
    } catch {
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteExpense(id);
      setConfirmId(null);
      await load();
      onToast('Gasto borrado');
    } catch {
      setError('No se pudo borrar. Intenta de nuevo.');
    }
  };

  /* ---------- Vista ---------- */

  const profitTone = money.profit < 0 ? 'bad' : 'normal';

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-xl font-semibold text-[#593C68]">Finanzas</h3>
        <p className="text-xs text-[#79538C]">
          Cuánto has gastado, cuánto has vendido y con cuánto cuentas para reinvertir. Solo tú puedes ver esto.
        </p>
      </div>

      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
      {loading && <p className="text-sm text-[#79538C]">Cargando…</p>}

      {!loading && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#79538C]">Lo que ya está vendido</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat
              label="Vendido"
              value={formatClp(money.sold)}
              hint={
                money.unrecordedSold > 0
                  ? `Incluye ${money.unrecordedSold} ${money.unrecordedSold === 1 ? 'pieza marcada' : 'piezas marcadas'} como vendida sin ficha, a su precio de lista.`
                  : undefined
              }
            />
            <Stat label="Gastado" value={formatClp(money.spent)} />
            <Stat
              label="Ganancia real"
              value={formatClp(money.profit)}
              tone={profitTone}
              hint={
                money.shippingCharged > 0
                  ? `Suma ${formatClp(money.shippingCharged)} de despachos cobrados a clientas.`
                  : 'Vendido menos gastado.'
              }
            />
            <Stat
              label="Margen real"
              value={money.margin == null ? '—' : `${money.margin}%`}
              tone={money.margin != null && money.margin < 0 ? 'bad' : 'normal'}
              hint="Qué parte de lo vendido queda como ganancia."
            />
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#79538C]">
            Si se concretan las reservas
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat
              label="Reservado"
              value={formatClp(money.reserved)}
              hint={`${money.reservedCount} ${money.reservedCount === 1 ? 'pieza' : 'piezas'}${
                money.unrecordedReserved > 0
                  ? `. Incluye ${money.unrecordedReserved} sin ficha, a su precio de lista.`
                  : '.'
              }`}
            />
            <Stat
              label="Vendido proyectado"
              value={formatClp(money.projectedSales)}
              hint="Vendido más reservado."
            />
            <Stat
              label="Ganancia proyectada"
              value={formatClp(money.projectedProfit)}
              tone={money.projectedProfit < 0 ? 'bad' : 'normal'}
              hint="Sin contar los despachos de las reservas."
            />
            <Stat
              label="Margen proyectado"
              value={money.projectedMargin == null ? '—' : `${money.projectedMargin}%`}
              tone={money.projectedMargin != null && money.projectedMargin < 0 ? 'bad' : 'normal'}
              hint="Con las reservas ya vendidas."
            />
          </div>

          <div className="rounded-2xl bg-[#593C68] text-white p-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#E8DDF0]">
              Para reinvertir
            </p>
            {money.profit > 0 ? (
              <p className="font-display text-3xl font-semibold tabular-nums">{formatClp(money.profit)}</p>
            ) : (
              <>
                <p className="font-display text-xl font-semibold">
                  {money.spent === 0
                    ? 'Anota tus gastos para ver este número'
                    : `Aún faltan ${formatClp(-money.profit)} para recuperar lo invertido`}
                </p>
                {money.recovered != null && (
                  <div>
                    <div className="h-2 rounded-full bg-white/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C4A36B]"
                        style={{ width: `${money.recovered}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#E8DDF0]">
                      Llevas recuperado el {money.recovered}% de lo gastado. Al comienzo es normal que falte.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {money.byCategory.length > 0 && (
            <div className="rounded-2xl border border-[#E8DDF0] bg-white p-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#79538C]">
                En qué se fue la plata
              </p>
              {money.byCategory.map(([cat, total]) => (
                <div key={cat}>
                  <div className="flex items-baseline justify-between text-xs text-[#593C68]">
                    <span className="font-semibold">{cat}</span>
                    <span className="tabular-nums">{formatClp(total)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-[#F2EAF3] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#79538C]"
                      style={{ width: `${money.spent > 0 ? Math.max(3, Math.round((total / money.spent) * 100)) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submit} className="rounded-2xl border border-[#E8DDF0] p-4 space-y-3 bg-white">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#79538C]">Anotar un gasto</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls} htmlFor="exp-item">¿En qué gastaste?</label>
                <input
                  id="exp-item"
                  className={inputCls}
                  placeholder="Ej: compra de cadenitas, bolsitas, dominio"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="exp-category">Tipo de gasto</label>
                <select
                  id="exp-category"
                  className={inputCls}
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setShowCalc(false);
                  }}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="exp-amount">¿Cuánto fue?</label>
                <input
                  id="exp-amount"
                  className={inputCls}
                  inputMode="numeric"
                  placeholder="$0"
                  value={amount ? formatClp(Number(amount)) : ''}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="exp-date">Fecha</label>
                <input
                  id="exp-date"
                  type="date"
                  className={inputCls}
                  value={spentOn}
                  max={todayInSantiago()}
                  onChange={(e) => setSpentOn(e.target.value)}
                />
              </div>
              {isShipping && (
                <div>
                  <label className={labelCls} htmlFor="exp-charged">Lo que le cobraste a la clienta</label>
                  <input
                    id="exp-charged"
                    className={inputCls}
                    inputMode="numeric"
                    placeholder="$0"
                    value={charged ? formatClp(Number(charged)) : ''}
                    onChange={(e) => setCharged(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
              )}
            </div>

            {isShipping && !showCalc && (
              <button
                type="button"
                onClick={() => setShowCalc(true)}
                className="text-xs font-semibold text-[#593C68] underline"
              >
                Calcular valor de despacho
              </button>
            )}
            {isShipping && showCalc && (
              <ShippingCalculator
                onApply={(cost, chargedValue) => {
                  setAmount(String(cost));
                  setCharged(String(chargedValue));
                  setShowCalc(false);
                }}
                onCancel={() => setShowCalc(false)}
              />
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] disabled:opacity-60 text-white text-sm font-semibold"
            >
              {busy ? 'Guardando…' : 'Guardar gasto'}
            </button>
          </form>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#79538C]">Tus gastos</h4>
            {expenses.length === 0 && (
              <p className="text-sm text-[#79538C]">
                Todavía no hay gastos anotados. Cuando anotes el primero, aparecen aquí y en las cuentas de arriba.
              </p>
            )}
            {months.map(([key, list]) => (
              <div key={key} className="rounded-2xl border border-[#E8DDF0] bg-white overflow-hidden">
                <div className="flex items-baseline justify-between px-4 py-2.5 bg-[#F2EAF3]">
                  <span className="text-xs font-semibold capitalize text-[#593C68]">{monthLabel(key)}</span>
                  <span className="text-xs font-semibold tabular-nums text-[#593C68]">
                    {formatClp(list.reduce((t, x) => t + x.amountClp, 0))}
                  </span>
                </div>
                <ul className="divide-y divide-[#F2EAF3]">
                  {list.map((x) => (
                    <li key={x.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#593C68] truncate">{x.item}</p>
                        <p className="text-[11px] text-[#79538C]">
                          {dayLabel(x.spentOn)} · {x.category}
                          {x.chargedClp > 0 && ` · cobrado a la clienta ${formatClp(x.chargedClp)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold tabular-nums text-[#593C68]">
                          {formatClp(x.amountClp)}
                        </span>
                        {confirmId === x.id ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void remove(x.id)}
                              className="px-2.5 py-1 rounded-full bg-rose-700 text-white font-semibold"
                            >
                              Sí, borrar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(null)}
                              className="px-2.5 py-1 rounded-full border border-[#C6A8D8] text-[#593C68] font-semibold"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmId(x.id)}
                            aria-label={`Borrar gasto ${x.item}`}
                            className="w-8 h-8 rounded-full text-[#79538C] hover:bg-[#F2EAF3] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-[11px] leading-snug text-[#79538C]">
            Los despachos con Blue usan el{' '}
            <a
              href="https://www.blue.cl/s/tarifario-pyme"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 underline font-semibold"
            >
              tarifario público de Blue <ExternalLink className="w-3 h-3" />
            </a>{' '}
            como referencia.
          </p>
        </>
      )}
    </div>
  );
}
