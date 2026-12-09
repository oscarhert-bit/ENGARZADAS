import { Copy, Download, MessageCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Product, isPurchasable } from '../types/catalog';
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
  setSaleShipping,
} from '../lib/salesApi';
import { ShippingCalculator } from './ShippingCalculator';
import { formatClp, formatWhatsappDisplay } from '../utils/formatters';

interface SalesPanelProps {
  products: Product[];
  onSetStock: (product: Product, units: number) => void;
  onProductChanged: (product: Product) => void;
  onToast: (message: string) => void;
}

type View = 'vendidas' | 'reservadas' | 'disponibles' | 'compradoras';
type OrderFilter = 'despachar' | 'despachadas' | 'todas';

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

/** Foto en miniatura de la pieza, para reconocerla de un vistazo. */
function PieceThumb({ src, name }: { src?: string; name: string }) {
  return src ? (
    <img
      src={src}
      alt={name}
      loading="lazy"
      className="w-14 h-14 rounded-xl object-cover shrink-0 bg-[#F2EAF3] border border-[#E8DDF0]"
    />
  ) : (
    <div className="w-14 h-14 rounded-xl shrink-0 bg-[#F2EAF3] border border-[#E8DDF0] flex items-center justify-center text-[10px] text-[#79538C] text-center leading-tight">
      Sin foto
    </div>
  );
}

export function SalesPanel({ products, onSetStock, onProductChanged, onToast }: SalesPanelProps) {
  const [view, setView] = useState<View>('vendidas');
  const [sales, setSales] = useState<Sale[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('despachar');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [shipOpenId, setShipOpenId] = useState<string | null>(null);
  const [confirmBuyerId, setConfirmBuyerId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stockSearch, setStockSearch] = useState('');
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
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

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
    if (view === 'reservadas') return s.status === 'Reservado';
    if (filter === 'todas') return true;
    if (filter === 'despachadas') return s.status === 'Vendido' && s.dispatched;
    return s.status === 'Vendido' && !s.dispatched; // por despachar
  };

  // Piezas marcadas Reservado/Vendido que no tienen pedido anotado (marcadas antes de esta función).
  const productIdsWithOrder = (status: 'Reservado' | 'Vendido') =>
    new Set(sales.filter((s) => s.status === status && s.productId).map((s) => s.productId as string));
  const unrecorded = (status: 'Reservado' | 'Vendido') => {
    const withOrder = productIdsWithOrder(status);
    return products.filter((p) => p.status === status && !withOrder.has(p.id));
  };

  const counts = useMemo(
    () => ({
      despachar: sales.filter((s) => s.status === 'Vendido' && !s.dispatched).length,
      vendidas:
        sales.filter((s) => s.status === 'Vendido').length +
        unrecorded('Vendido').length,
      reservadas:
        sales.filter((s) => s.status === 'Reservado').length +
        unrecorded('Reservado').length,
      disponibles: products.filter((p) => isPurchasable(p.status)).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sales, products]
  );

  const groups = useMemo(() => {
    const map = new Map<string, Sale[]>();
    for (const s of sales.filter(matchesFilter)) {
      const key = s.buyerId ?? 'sin-datos';
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, filter, view]);

  /* ---------- Disponibles ---------- */

  const availableList = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return products
      .filter((p) => isPurchasable(p.status))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .sort((x, y) => x.sku.localeCompare(y.sku, 'es', { numeric: true }));
  }, [products, stockSearch]);
  const totalUnits = availableList.reduce((sum, p) => sum + (p.stock ?? 0), 0);
  const withoutStockData = availableList.filter((p) => p.stock == null).length;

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
            Vendidas, reservadas y disponibles, más los datos de compradoras. Solo tú puedes ver esto.
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-2xl bg-[#F2EAF3] p-1">
          {(
            [
              ['vendidas', `Vendidas (${counts.vendidas})`],
              ['reservadas', `Reservadas (${counts.reservadas})`],
              ['disponibles', `Disponibles (${counts.disponibles})`],
              ['compradoras', 'Compradoras'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setView(key)} className={pill(view === key)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
      {loading && <p className="text-sm text-[#79538C]">Cargando…</p>}

      {/* ---------------- VENDIDAS / RESERVADAS ---------------- */}
      {!loading && (view === 'vendidas' || view === 'reservadas') && (
        <>
          {view === 'vendidas' && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['despachar', `Por despachar (${counts.despachar})`],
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
          )}

          {groups.length === 0 && !error && (
            <p className="text-sm text-[#79538C] py-6 text-center">
              {view === 'vendidas' && filter === 'despachar' ? 'No hay pedidos por despachar 💜' : 'No hay nada en esta lista.'}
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
                  <div key={s.id} className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white border border-[#E8DDF0] px-3 py-2">
                    <div className="flex items-center gap-3 min-w-0">
                    <PieceThumb src={(s.productId && productById.get(s.productId)?.images[0]) || undefined} name={s.productName} />
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold break-words ${s.status === 'Cancelado' ? 'line-through text-[#79538C]' : 'text-[#593C68]'}`}>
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

                  {s.status === 'Vendido' && buyer && !buyer.pickup && (
                    <div className="px-1">
                      {shipOpenId === s.id ? (
                        <ShippingCalculator
                          commune={buyer.commune}
                          address={buyer.address}
                          onApply={(cost, charged) => {
                            setShipOpenId(null);
                            void run(() => setSaleShipping(s.id, cost, charged), 'Despacho anotado en la venta');
                          }}
                          onCancel={() => setShipOpenId(null)}
                        />
                      ) : s.shippingCostClp > 0 || s.shippingChargedClp > 0 ? (
                        <p className="text-[11px] text-[#79538C]">
                          Despacho: pagas {formatClp(s.shippingCostClp)} a Blue · cobras {formatClp(s.shippingChargedClp)} a la clienta{' '}
                          <button type="button" onClick={() => setShipOpenId(s.id)} className="underline font-semibold text-[#593C68]">
                            Cambiar
                          </button>
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShipOpenId(s.id)}
                          className="text-xs font-semibold text-[#593C68] underline"
                        >
                          Calcular valor de despacho
                        </button>
                      )}
                    </div>
                  )}
                  </div>
                ))}
              </div>
            );
          })}

          {(view === 'reservadas' || filter === 'todas') &&
            unrecorded(view === 'reservadas' ? 'Reservado' : 'Vendido').length > 0 && (
              <div className="rounded-2xl border border-dashed border-[#C6A8D8] p-3 space-y-1.5">
                <p className="text-xs font-semibold text-[#593C68]">
                  Marcadas como {view === 'reservadas' ? 'reservadas' : 'vendidas'} sin datos de compradora
                </p>
                <p className="text-[11px] text-[#79538C]">
                  Se marcaron antes de que existiera la ficha de compradora. Para anotar sus datos, cambia el estado en la lista de piezas.
                </p>
                {unrecorded(view === 'reservadas' ? 'Reservado' : 'Vendido').map((p) => (
                  <div key={p.id} className="flex items-center gap-3 text-sm text-[#593C68]">
                    <PieceThumb src={p.images[0]} name={p.name} />
                    <p className="min-w-0 break-words">
                      {p.name} <span className="text-[11px] text-[#79538C] tabular-nums">· {p.sku} · {formatClp(p.priceClp)}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
        </>
      )}

      {/* ---------------- DISPONIBLES ---------------- */}
      {!loading && view === 'disponibles' && (
        <>
          <p className="text-xs text-[#79538C]">
            {availableList.length} {availableList.length === 1 ? 'pieza' : 'piezas'} a la venta
            {` · ${totalUnits} ${totalUnits === 1 ? 'unidad' : 'unidades'} contadas`}
            {withoutStockData > 0 && ` · ${withoutStockData} sin stock cargado (escribe las unidades y toca fuera del cuadro)`}
          </p>
          <input
            type="search"
            value={stockSearch}
            onChange={(e) => setStockSearch(e.target.value)}
            placeholder="Buscar por nombre o código"
            className="w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68]"
          />
          {availableList.length === 0 && (
            <p className="text-sm text-[#79538C] py-6 text-center">No hay piezas disponibles con eso.</p>
          )}
          {availableList.map((p) => (
            <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30">
              {p.images[0] && (
                <img src={p.images[0]} alt="" loading="lazy" className="w-12 h-12 rounded-xl object-cover shrink-0 bg-white" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#593C68] truncate">{p.name}</p>
                <p className="text-[11px] text-[#79538C] tabular-nums">{p.sku} · {formatClp(p.priceClp)}</p>
              </div>
              <label className="shrink-0 flex flex-col items-end gap-0.5 text-[10px] text-[#79538C]">
                Unidades
                <input
                  key={`${p.id}-${p.stock ?? 'x'}`}
                  type="text"
                  inputMode="numeric"
                  placeholder="—"
                  defaultValue={p.stock ?? ''}
                  aria-label={`Unidades de ${p.name}`}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
                  }}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v === '' || Number(v) === p.stock) return;
                    onSetStock(p, Number(v));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  className={`w-16 h-9 text-center rounded-xl border text-sm font-semibold tabular-nums ${
                    p.stock == null
                      ? 'bg-white border-[#C6A8D8] text-[#79538C]'
                      : 'bg-[#593C68] border-[#593C68] text-white'
                  }`}
                />
              </label>
            </div>
          ))}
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
