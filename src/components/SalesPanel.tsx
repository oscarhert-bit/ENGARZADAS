import { Copy, Download, MessageCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Product } from '../types/catalog';
import {
  Buyer,
  Sale,
  buildBuyersCsv,
  buildDispatchText,
  cancelSale,
  deleteBuyer,
  fetchBuyers,
  fetchSales,
  markSaleSold,
  setBuyerMarketing,
  setSaleDispatched,
} from '../lib/salesApi';
import { formatClp, formatWhatsappDisplay } from '../utils/formatters';

interface SalesPanelProps {
  onProductChanged: (product: Product) => void;
  onToast: (message: string) => void;
}

type View = 'pedidos' | 'compradoras';
type OrderFilter = 'despachar' | 'reservadas' | 'despachadas' | 'todas';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const pill = (active: boolean) =>
  `px-3 py-1.5 rounded-full text-xs font-semibold ${active ? 'bg-[#593C68] text-white' : 'text-[#593C68]'}`;

export function SalesPanel({ onProductChanged, onToast }: SalesPanelProps) {
  const [view, setView] = useState<View>('pedidos');
  const [sales, setSales] = useState<Sale[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('despachar');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmBuyerId, setConfirmBuyerId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyOptIn, setOnlyOptIn] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, b] = await Promise.all([fetchSales(), fetchBuyers()]);
      setSales(s);
      setBuyers(b);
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

  const buyerById = useMemo(() => new Map(buyers.map((b) => [b.id, b])), [buyers]);

  const run = async (job: () => Promise<Product | null | void>, okMsg: string) => {
    try {
      const product = await job();
      if (product) onProductChanged(product);
      await load();
      onToast(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  /* ---------- Pedidos ---------- */

  const matchesFilter = (s: Sale): boolean => {
    if (filter === 'todas') return true;
    if (filter === 'reservadas') return s.status === 'Reservado';
    if (filter === 'despachadas') return s.status === 'Vendido' && s.dispatched;
    return s.status === 'Vendido' && !s.dispatched; // por despachar
  };

  const counts = useMemo(
    () => ({
      despachar: sales.filter((s) => s.status === 'Vendido' && !s.dispatched).length,
      reservadas: sales.filter((s) => s.status === 'Reservado').length,
    }),
    [sales]
  );

  const groups = useMemo(() => {
    const map = new Map<string, Sale[]>();
    for (const s of sales.filter(matchesFilter)) {
      const key = s.buyerId ?? 'sin-datos';
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, filter]);

  /* ---------- Compradoras ---------- */

  const purchasesOf = (id: string) =>
    sales.filter((s) => s.buyerId === id && s.status !== 'Cancelado').length;
  const hasPendingDispatch = (id: string) =>
    sales.some(
      (s) => s.buyerId === id && (s.status === 'Reservado' || (s.status === 'Vendido' && !s.dispatched))
    );

  const shownBuyers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return buyers.filter(
      (b) =>
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        (digits.length >= 3 && b.phone.includes(digits))
    );
  }, [buyers, search]);

  const campaignList = (onlyOptIn ? buyers.filter((b) => b.marketingOk) : buyers);

  const downloadCsv = () => {
    const blob = new Blob([buildBuyersCsv(campaignList)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compradoras-engarzadas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyList = async (kind: 'phones' | 'emails') => {
    const items =
      kind === 'phones'
        ? campaignList.map((b) => `+${b.phone}`)
        : campaignList.map((b) => b.email).filter(Boolean);
    if (items.length === 0) return onToast('No hay a quién copiar con ese filtro.');
    const ok = await copyText(items.join(kind === 'phones' ? '\n' : ', '));
    onToast(ok ? `Copiados ${items.length}` : 'No se pudo copiar');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#593C68]">Ventas</h3>
          <p className="text-xs text-[#79538C]">
            Pedidos para despachar y datos de compradoras. Solo tú puedes ver esto.
          </p>
        </div>
        <div className="inline-flex rounded-full bg-[#F2EAF3] p-1">
          <button type="button" onClick={() => setView('pedidos')} className={pill(view === 'pedidos')}>
            Pedidos
          </button>
          <button type="button" onClick={() => setView('compradoras')} className={pill(view === 'compradoras')}>
            Compradoras
          </button>
        </div>
      </div>

      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
      {loading && <p className="text-sm text-[#79538C]">Cargando…</p>}

      {/* ---------------- PEDIDOS ---------------- */}
      {!loading && view === 'pedidos' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['despachar', `Por despachar (${counts.despachar})`],
                ['reservadas', `Reservadas (${counts.reservadas})`],
                ['despachadas', 'Despachadas'],
                ['todas', 'Todas'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  filter === key
                    ? 'bg-[#593C68] text-white border-[#593C68]'
                    : 'bg-white text-[#593C68] border-[#E8DDF0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {groups.length === 0 && !error && (
            <p className="text-sm text-[#79538C] py-6 text-center">
              {filter === 'despachar' ? 'No hay pedidos por despachar 💜' : 'No hay nada en esta lista.'}
            </p>
          )}

          {groups.map(([key, items]) => {
            const buyer = key === 'sin-datos' ? null : buyerById.get(key) ?? null;
            const waText = buyer
              ? `https://wa.me/${buyer.phone}?text=${encodeURIComponent(`¡Hola ${buyer.name.split(' ')[0]}! 💜 Te escribo de Engarzadas por tu pedido.`)}`
              : '';
            return (
              <div key={key} className="rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30 p-3 space-y-2.5">
                {buyer ? (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0 text-xs text-[#593C68]">
                      <p className="font-semibold text-sm truncate">{buyer.name}</p>
                      <p className="tabular-nums">{formatWhatsappDisplay(buyer.phone)}{buyer.email && ` · ${buyer.email}`}</p>
                      <p className="text-[#79538C]">
                        {buyer.pickup
                          ? 'Retira en persona'
                          : [buyer.address, buyer.commune].filter(Boolean).join(', ') || 'Sin dirección'}
                      </p>
                      {buyer.notes && <p className="text-[#79538C]">Nota: {buyer.notes}</p>}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () =>
                          onToast(
                            (await copyText(buildDispatchText(buyer, items.filter((s) => s.status !== 'Cancelado'))))
                              ? 'Datos de despacho copiados'
                              : 'No se pudo copiar'
                          )
                        }
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-white border border-[#C6A8D8] text-[#593C68] text-xs font-semibold"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copiar despacho
                      </button>
                      <a
                        href={waText}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#593C68] text-white text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Escribir
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-[#79538C]">Sin datos de compradora</p>
                )}

                {items.map((s) => (
                  <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white border border-[#E8DDF0] px-3 py-2">
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${s.status === 'Cancelado' ? 'line-through text-[#79538C]' : 'text-[#593C68]'}`}>
                        {s.productName}
                        {s.qty > 1 && ` ×${s.qty}`}
                      </p>
                      <p className="text-[11px] text-[#79538C] tabular-nums">
                        {s.productSku} · {formatClp(s.priceClp * s.qty)} ·{' '}
                        {new Date(s.createdAt).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })} ·{' '}
                        <span className="font-semibold">
                          {s.status === 'Reservado' ? 'Reservada' : s.status === 'Vendido' ? 'Vendida' : 'Cancelada'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {s.status === 'Reservado' && (
                        <button
                          type="button"
                          onClick={() => void run(() => markSaleSold(s.id), 'Marcada como vendida')}
                          className="px-3 min-h-[34px] rounded-full bg-[#593C68] text-white text-xs font-semibold"
                        >
                          Ya pagó (vendida)
                        </button>
                      )}
                      {s.status === 'Vendido' && (
                        <label className="inline-flex items-center gap-1.5 text-xs text-[#593C68] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={s.dispatched}
                            onChange={() =>
                              void run(() => setSaleDispatched(s.id, !s.dispatched), s.dispatched ? 'Vuelve a por despachar' : 'Marcada como despachada')
                            }
                            className="w-4 h-4 accent-[#593C68]"
                          />
                          Despachada
                        </label>
                      )}
                      {s.status !== 'Cancelado' &&
                        (confirmCancelId === s.id ? (
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmCancelId(null);
                                void run(() => cancelSale(s.id), 'Pedido cancelado, la pieza vuelve al stock');
                              }}
                              className="px-3 min-h-[34px] rounded-full bg-rose-600 text-white font-semibold"
                            >
                              Sí, cancelar
                            </button>
                            <button type="button" onClick={() => setConfirmCancelId(null)} className="underline text-[#593C68]">
                              No
                            </button>
                          </span>
                        ) : (
                          <button type="button" onClick={() => setConfirmCancelId(s.id)} className="text-xs text-[#79538C] underline">
                            Cancelar
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}

      {/* ---------------- COMPRADORAS ---------------- */}
      {!loading && view === 'compradoras' && (
        <>
          <div className="rounded-2xl border border-[#E8DDF0] p-3 space-y-2">
            <p className="text-xs font-semibold text-[#593C68]">
              Para campañas de WhatsApp o correo
            </p>
            <p className="text-xs text-[#79538C]">
              Usa solo a quienes aceptaron recibir novedades. Con el archivo puedes armar una lista de difusión en WhatsApp Business o cargarlo en tu programa de correos.
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-[#593C68] cursor-pointer">
              <input type="checkbox" checked={onlyOptIn} onChange={(e) => setOnlyOptIn(e.target.checked)} className="w-4 h-4 accent-[#593C68]" />
              Solo las que aceptaron novedades ({buyers.filter((b) => b.marketingOk).length} de {buyers.length})
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-[#593C68] text-white text-xs font-semibold">
                <Download className="w-3.5 h-3.5" /> Descargar lista (Excel)
              </button>
              <button type="button" onClick={() => void copyList('phones')} className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-white border border-[#C6A8D8] text-[#593C68] text-xs font-semibold">
                <Copy className="w-3.5 h-3.5" /> Copiar celulares
              </button>
              <button type="button" onClick={() => void copyList('emails')} className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-white border border-[#C6A8D8] text-[#593C68] text-xs font-semibold">
                <Copy className="w-3.5 h-3.5" /> Copiar correos
              </button>
            </div>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar compradora por nombre, celular o correo"
            className="w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68]"
          />

          {shownBuyers.length === 0 && !error && (
            <p className="text-sm text-[#79538C] py-6 text-center">
              {buyers.length === 0
                ? 'Aún no hay compradoras. Aparecen aquí cuando anotes una venta o reserva.'
                : 'No encontré a nadie con eso.'}
            </p>
          )}

          {shownBuyers.map((b) => (
            <div key={b.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30">
              <div className="min-w-0 text-xs text-[#593C68]">
                <p className="font-semibold text-sm truncate">{b.name}</p>
                <p className="tabular-nums">{formatWhatsappDisplay(b.phone)}{b.email && ` · ${b.email}`}</p>
                <p className="text-[#79538C]">
                  {purchasesOf(b.id)} {purchasesOf(b.id) === 1 ? 'compra' : 'compras'}
                  {b.commune && ` · ${b.commune}`}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#593C68] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={b.marketingOk}
                    onChange={() =>
                      void run(() => setBuyerMarketing(b.id, !b.marketingOk), b.marketingOk ? 'Ya no recibirá novedades' : 'Aceptó novedades')
                    }
                    className="w-4 h-4 accent-[#593C68]"
                  />
                  Acepta novedades
                </label>
                <a
                  href={`https://wa.me/${b.phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-[#593C68] text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Escribir
                </a>
                {confirmBuyerId === b.id ? (
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmBuyerId(null);
                        void run(() => deleteBuyer(b.id), 'Datos de la compradora eliminados');
                      }}
                      className="px-3 min-h-[34px] rounded-full bg-rose-600 text-white font-semibold"
                    >
                      Sí, borrar sus datos
                    </button>
                    <button type="button" onClick={() => setConfirmBuyerId(null)} className="underline text-[#593C68]">
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Borrar datos de ${b.name}`}
                    onClick={() =>
                      hasPendingDispatch(b.id)
                        ? onToast('Tiene un pedido sin despachar. Despáchalo antes de borrar sus datos.')
                        : setConfirmBuyerId(b.id)
                    }
                    className="w-9 h-9 rounded-full bg-white border border-[#E8DDF0] text-[#79538C] hover:bg-rose-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
