import { ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BLUE_QUOTER_URL,
  DeliveryType,
  SIZE_OPTIONS,
  ShippingSize,
  ShippingZone,
  ZONE_OPTIONS,
  blueRate,
} from '../lib/blueShipping';
import { detectCommune } from '../lib/chileCommunes';
import { formatClp } from '../utils/formatters';

interface ShippingCalculatorProps {
  /** Comuna y dirección escritas en la ficha (la comuna se puede corregir aquí). */
  commune?: string;
  address?: string;
  onApply: (cost: number, charged: number) => void;
  onCancel: () => void;
}

const fieldCls =
  'w-full h-10 px-3 rounded-xl bg-white border border-[#E8DDF0] text-sm text-[#593C68] focus:outline-none focus:border-[#593C68]';
const labelCls = 'block text-xs font-semibold text-[#593C68] mb-1';

const digits = (v: string) => v.replace(/\D/g, '');

const ZONE_LABEL: Record<ShippingZone, string> = {
  misma: 'Santiago (misma zona)',
  centro: 'centro del país',
  extremo: 'zona extrema',
};

/** Estima el despacho con Blue Express a partir de la comuna (o la dirección) y deja corregir el monto. */
export function ShippingCalculator({ commune = '', address = '', onApply, onCancel }: ShippingCalculatorProps) {
  const [communeText, setCommuneText] = useState(commune);
  const [delivery, setDelivery] = useState<DeliveryType>('domicilio');
  const [size, setSize] = useState<ShippingSize>('XS');
  const [manualZone, setManualZone] = useState<ShippingZone | ''>('');
  const [cost, setCost] = useState('');
  const [charged, setCharged] = useState('');

  const match = useMemo(() => detectCommune(communeText, address), [communeText, address]);
  const zone: ShippingZone | null = manualZone || match?.zone || null;
  const estimate = zone ? blueRate(delivery, size, zone) : null;

  // Cada vez que cambia el cálculo, los montos vuelven al valor estimado (se pueden corregir después).
  useEffect(() => {
    if (estimate == null) {
      setCost('');
      setCharged('');
    } else {
      setCost(String(estimate));
      setCharged(String(estimate));
    }
  }, [estimate]);

  const costNum = Number(cost) || 0;
  const chargedNum = Number(charged) || 0;

  return (
    <div className="rounded-2xl border border-[#C6A8D8] bg-[#F2EAF3]/60 p-3.5 space-y-3">
      <p className="text-xs font-semibold text-[#593C68]">Valor de despacho con Blue Express (desde Santiago)</p>

      <div>
        <label className={labelCls} htmlFor="ship-commune">Comuna de destino</label>
        <input
          id="ship-commune"
          className={fieldCls}
          value={communeText}
          onChange={(e) => {
            setCommuneText(e.target.value);
            setManualZone('');
          }}
          placeholder="Ej: Ñuñoa, Concepción, Punta Arenas"
          autoComplete="off"
        />
        {match ? (
          <p className="mt-1 text-[11px] text-[#79538C]">
            Detecté <strong>{match.commune}</strong> ({match.region})
            {match.zone ? ` · ${ZONE_LABEL[match.zone]}` : ''}.
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-[#79538C]">
            No reconocí la comuna. Revisa cómo está escrita o elige la zona más abajo.
          </p>
        )}
        {match?.warning && <p className="mt-1 text-[11px] font-semibold text-amber-800">{match.warning}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className={labelCls} htmlFor="ship-delivery">Entrega</label>
          <select
            id="ship-delivery"
            className={fieldCls}
            value={delivery}
            onChange={(e) => setDelivery(e.target.value as DeliveryType)}
          >
            <option value="domicilio">A domicilio</option>
            <option value="punto">En Punto Blue o Copec</option>
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="ship-size">Tamaño del paquete</label>
          <select
            id="ship-size"
            className={fieldCls}
            value={size}
            onChange={(e) => setSize(e.target.value as ShippingSize)}
          >
            {SIZE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="ship-zone">Zona (se llena sola; cámbiala si no calza)</label>
          <select
            id="ship-zone"
            className={fieldCls}
            value={zone ?? ''}
            onChange={(e) => setManualZone(e.target.value as ShippingZone | '')}
          >
            {!zone && <option value="">Elige una zona…</option>}
            {ZONE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {estimate != null && (
        <div className="space-y-2.5">
          <p className="text-sm text-[#593C68]">
            Valor estimado con Blue: <strong>{formatClp(estimate)}</strong>{' '}
            <span className="text-xs text-[#79538C]">(IVA incluido)</span>
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls} htmlFor="ship-cost">Lo que le pagas a Blue</label>
              <input
                id="ship-cost"
                className={fieldCls}
                inputMode="numeric"
                value={cost ? formatClp(Number(cost)) : ''}
                onChange={(e) => setCost(digits(e.target.value))}
                placeholder="$0"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="ship-charged">Lo que le cobras a la clienta</label>
              <input
                id="ship-charged"
                className={fieldCls}
                inputMode="numeric"
                value={charged ? formatClp(Number(charged)) : ''}
                onChange={(e) => setCharged(digits(e.target.value))}
                placeholder="$0"
              />
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[#79538C]">
            Es una estimación con el tarifario público de Blue. Si en la etiqueta te cobran otro monto,
            corrígelo aquí.{' '}
            <a
              href={BLUE_QUOTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 underline font-semibold"
            >
              Cotizador de Blue <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={estimate == null || costNum <= 0}
          onClick={() => onApply(costNum, chargedNum)}
          className="flex-1 py-2.5 rounded-full bg-[#593C68] hover:bg-[#79538C] disabled:opacity-50 text-white text-sm font-semibold"
        >
          Usar estos valores
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-full border border-[#C6A8D8] text-[#593C68] text-sm font-semibold"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
