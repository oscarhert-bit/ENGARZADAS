import { Check, Minus, Plus, Search, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Product } from '../types/catalog';
import { normalizeChileanMobile } from '../lib/leadsApi';
import { Buyer, BuyerInput, fetchBuyers, registerSale } from '../lib/salesApi';
import { SHIPPING_CATEGORY, addExpense, todayInSantiago } from '../lib/expensesApi';
import { ShippingCalculator } from './ShippingCalculator';
import { formatClp, formatWhatsappDisplay } from '../utils/formatters';

interface SaleDialogProps {
  product: Product;
  initialStatus: 'Reservado' | 'Vendido';
  onClose: () => void;
  /** Se llama con la pieza ya actualizada por el servidor. */
  onDone: (product: Product, message: string) => void;
}

const inputCls =
  'w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] focus:outline-none focus:bg-white focus:border-[#593C68]';
const labelCls = 'block text-xs font-semibold text-[#593C68] mb-1';

export function SaleDialog({ product, initialStatus, onClose, onDone }: SaleDialogProps) {
  const [status, setStatus] = useState<'Reservado' | 'Vendido'>(initialStatus);
  const [qty, setQty] = useState(1);

  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [query, setQuery] = useState('');
  const [buyerId, setBuyerId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [commune, setCommune] = useState('');
  const [pickup, setPickup] = useState(false);
  const [notes, setNotes] = useState('');
  const [marketingOk, setMarketingOk] = useState(false);

  const [showCalc, setShowCalc] = useState(false);
  const [shipping, setShipping] = useState<{ cost: number; charged: number } | null>(null);

  const [skipData, setSkipData] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const maxQty = product.stock != null ? Math.max(product.stock, 1) : 99;

  useEffect(() => {
    let alive = true;
    fetchBuyers()
      .then((list) => alive && setBuyers(list))
      .catch(() => undefined); // si falla, se puede escribir una compradora nueva igual
    return () => {
      alive = false;
    };
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    if (!q) return buyers.slice(0, 4); // las más recientes
    return buyers
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.email.toLowerCase().includes(q) ||
          (digits.length >= 3 && b.phone.includes(digits))
      )
      .slice(0, 5);
  }, [buyers, query]);

  const pickBuyer = (b: Buyer) => {
    setBuyerId(b.id);
    setName(b.name);
    setPhone(formatWhatsappDisplay(b.phone));
    setEmail(b.email);
    setAddress(b.address);
    setCommune(b.commune);
    setPickup(b.pickup);
    setNotes(b.notes);
    setMarketingOk(b.marketingOk);
    setQuery('');
    setError('');
  };

  const clearBuyer = () => {
    setBuyerId(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setCommune('');
    setPickup(false);
    setNotes('');
    setMarketingOk(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    let buyer: BuyerInput | null = null;
    if (!skipData) {
      const cleanPhone = normalizeChileanMobile(phone);
      if (!name.trim()) return setError('Escribe el nombre de la compradora.');
      if (!cleanPhone) return setError('El celular debe ser de Chile, por ejemplo 9 1234 5678.');
      if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()))
        return setError('El correo no parece completo. Revísalo o déjalo en blanco.');
      if (status === 'Vendido' && !pickup && !address.trim())
        return setError('Falta la dirección de despacho (o marca «Retira en persona»).');
      buyer = {
        id: buyerId ?? undefined,
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim().toLowerCase(),
        address: pickup ? '' : address.trim(),
        commune: pickup ? '' : commune.trim(),
        pickup,
        notes: notes.trim(),
        marketingOk,
      };
    }

    setBusy(true);
    try {
      const updated = await registerSale({ productId: product.id, status, qty, buyer });
      let message = `${status === 'Vendido' ? 'Venta' : 'Reserva'} guardada${buyer ? ` para ${buyer.name.split(' ')[0]}` : ''}`;
      if (shipping && status === 'Vendido' && buyer && !buyer.pickup) {
        try {
          await addExpense({
            spentOn: todayInSantiago(),
            item: `Despacho · ${buyer.name.split(' ')[0]}`,
            category: SHIPPING_CATEGORY,
            amountClp: shipping.cost,
            chargedClp: shipping.charged,
          });
          message += ' y despacho anotado en Finanzas';
        } catch {
          message += '. El despacho no se pudo anotar: agrégalo en Finanzas';
        }
      }
      onDone(updated, message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        msg.includes('buyers_phone_key')
          ? 'Ese celular ya está guardado con otra compradora. Búscala arriba para usar sus datos.'
          : msg.includes('Solo quedan')
            ? msg
            : 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.'
      );
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-[#593C68]/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E8DDF0]"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 pt-4 pb-3 bg-white border-b border-[#E8DDF0]">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-[#593C68]">
              Anotar {status === 'Vendido' ? 'venta' : 'reserva'}
            </h3>
            <p className="text-xs text-[#79538C] truncate">
              {product.name} · {product.sku} · {formatClp(product.priceClp)}
              {product.stock != null && ` · quedan ${product.stock}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 shrink-0 rounded-full bg-[#F2EAF3] text-[#593C68] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="inline-flex rounded-full bg-[#F2EAF3] p-1 text-xs font-semibold">
            {(['Reservado', 'Vendido'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`px-4 py-2 rounded-full ${status === s ? 'bg-[#593C68] text-white' : 'text-[#593C68]'}`}
              >
                {s === 'Reservado' ? 'Reservada' : 'Vendida'}
              </button>
            ))}
          </div>

          {maxQty > 1 && (
            <div>
              <span className={labelCls}>¿Cuántas unidades?</span>
              <div className="inline-flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 rounded-full border border-[#C6A8D8] text-[#593C68] flex items-center justify-center"
                  aria-label="Menos"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-6 text-center font-semibold text-[#593C68] tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  className="w-9 h-9 rounded-full border border-[#C6A8D8] text-[#593C68] flex items-center justify-center"
                  aria-label="Más"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {!skipData && (
            <>
              {/* Reutilizar compradora anterior */}
              {buyerId ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#E8DDF0] px-3.5 py-2.5 text-xs text-[#593C68]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Check className="w-4 h-4" /> Usando los datos de {name || 'la compradora'}
                  </span>
                  <button type="button" onClick={clearBuyer} className="underline font-semibold">
                    Es otra persona
                  </button>
                </div>
              ) : (
                buyers.length > 0 && (
                  <div className="rounded-2xl border border-[#E8DDF0] p-3 space-y-2">
                    <p className="text-xs font-semibold text-[#593C68]">
                      ¿Ya te compró antes? Toca su nombre y se llenan los datos:
                    </p>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#79538C]" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar por nombre, celular o correo"
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {matches.length === 0 && (
                        <span className="text-xs text-[#79538C]">No encontré a nadie con eso.</span>
                      )}
                      {matches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => pickBuyer(b)}
                          className="px-3 py-1.5 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs font-semibold text-[#593C68]"
                        >
                          {b.name}
                          <span className="font-normal text-[#79538C]"> · {formatWhatsappDisplay(b.phone)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="sale-name">Nombre y apellido *</label>
                  <input id="sale-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="sale-phone">Celular (WhatsApp) *</label>
                  <input
                    id="sale-phone"
                    className={inputCls}
                    type="tel"
                    inputMode="tel"
                    placeholder="9 1234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="off"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor="sale-email">Correo (opcional)</label>
                  <input id="sale-email" className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#593C68] cursor-pointer">
                <input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} className="w-4 h-4 accent-[#593C68]" />
                Retira en persona (no hay despacho)
              </label>

              {!pickup && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className={labelCls} htmlFor="sale-address">Dirección de despacho (calle, número, depto)</label>
                    <input id="sale-address" className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls} htmlFor="sale-commune">Comuna o ciudad</label>
                    <input id="sale-commune" className={inputCls} value={commune} onChange={(e) => setCommune(e.target.value)} autoComplete="off" />
                  </div>
                </div>
              )}

              {!pickup && status === 'Vendido' && (
                <div className="space-y-2">
                  {shipping && !showCalc ? (
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#E8DDF0] px-3.5 py-2.5 text-xs text-[#593C68]">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Check className="w-4 h-4" /> Despacho: pagas {formatClp(shipping.cost)}, cobras {formatClp(shipping.charged)}
                      </span>
                      <span className="inline-flex gap-3">
                        <button type="button" onClick={() => setShowCalc(true)} className="underline font-semibold">
                          Cambiar
                        </button>
                        <button type="button" onClick={() => setShipping(null)} className="underline font-semibold">
                          Quitar
                        </button>
                      </span>
                    </div>
                  ) : showCalc ? (
                    <ShippingCalculator
                      commune={commune}
                      address={address}
                      onApply={(cost, charged) => {
                        setShipping({ cost, charged });
                        setShowCalc(false);
                      }}
                      onCancel={() => setShowCalc(false)}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowCalc(true)}
                      className="w-full py-2.5 rounded-full border border-[#593C68] text-[#593C68] text-sm font-semibold hover:bg-[#F2EAF3]"
                    >
                      Calcular valor de despacho
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className={labelCls} htmlFor="sale-notes">Nota (opcional)</label>
                <input
                  id="sale-notes"
                  className={inputCls}
                  placeholder="Ej: regalo, entregar después de las 18:00"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  autoComplete="off"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-[#593C68] cursor-pointer rounded-2xl bg-[#F2EAF3]/60 p-3">
                <input type="checkbox" checked={marketingOk} onChange={(e) => setMarketingOk(e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#593C68]" />
                <span>
                  Ella aceptó recibir novedades y promociones de Engarzadas por WhatsApp o correo.
                  <span className="block text-[#79538C]">Márcalo solo si te lo dijo o lo aceptó por escrito.</span>
                </span>
              </label>
            </>
          )}

          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] disabled:opacity-60 text-white text-sm font-semibold"
            >
              {busy ? 'Guardando…' : skipData ? 'Guardar sin datos de compradora' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSkipData((v) => !v);
                setError('');
              }}
              className="text-xs text-[#79538C] underline"
            >
              {skipData ? 'Mejor anotar los datos de la compradora' : 'Guardar sin datos de la compradora'}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
