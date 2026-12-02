import { Bell, Check, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  LeadInterest,
  normalizeChileanMobile,
  submitLead,
} from '../lib/leadsApi';

export interface NotifyTarget {
  interest: LeadInterest;
  productSku?: string;
  productName?: string;
}

interface NotifyModalProps {
  target: NotifyTarget | null;
  onClose: () => void;
}

export function NotifyModal({ target, onClose }: NotifyModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!target) return;
    setError('');
    setDone(false);
    setBusy(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const isRestock = target.interest === 'reposicion';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Cuéntanos tu nombre.');
      return;
    }
    const mobile = normalizeChileanMobile(phone);
    if (!mobile) {
      setError('Escribe un celular chileno válido, por ejemplo 9 1234 5678.');
      return;
    }
    if (!consent) {
      setError('Marca la casilla para que podamos escribirte.');
      return;
    }
    // Campo trampa para bots: si viene lleno, fingimos éxito sin guardar
    if (trap) {
      setDone(true);
      return;
    }
    setBusy(true);
    const err = await submitLead({
      name,
      whatsapp: mobile,
      interest: target.interest,
      productSku: target.productSku,
      productName: target.productName,
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setDone(true);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#593C68]/40 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notify-title"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E8DDF0] shadow-2xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center text-[#593C68] hover:bg-[#F2EAF3]"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>

        {done ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#E8DDF0] text-[#593C68] flex items-center justify-center">
              <Check className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#593C68]">
              ¡Listo! 💜
            </h2>
            <p className="mt-2 text-sm text-[#593C68]/85">
              {isRestock
                ? 'Te escribiremos por WhatsApp si esta pieza vuelve a estar disponible.'
                : 'Te escribiremos por WhatsApp cuando lleguen piezas nuevas.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 px-6 py-2.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-sm font-semibold"
            >
              Seguir mirando
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex items-center gap-2 pr-10">
              <Bell className="w-5 h-5 text-[#79538C]" strokeWidth={1.75} />
              <h2
                id="notify-title"
                className="font-display text-2xl font-semibold text-[#593C68] leading-tight"
              >
                {isRestock ? 'Avísame si vuelve' : 'Entérate de las novedades'}
              </h2>
            </div>
            <p className="text-sm text-[#593C68]/85">
              {isRestock
                ? `Déjanos tu WhatsApp y te avisamos si «${target.productName}» vuelve a estar disponible.`
                : 'Déjanos tu WhatsApp y te avisamos cuando lleguen piezas nuevas o vuelva alguna que estaba agotada.'}
            </p>

            <div>
              <label
                htmlFor="notify-name"
                className="block text-xs font-semibold text-[#593C68] mb-1"
              >
                Tu nombre
              </label>
              <input
                id="notify-name"
                type="text"
                autoComplete="given-name"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68]"
              />
            </div>

            <div>
              <label
                htmlFor="notify-phone"
                className="block text-xs font-semibold text-[#593C68] mb-1"
              >
                Tu WhatsApp
              </label>
              <div className="flex items-center gap-2">
                <span className="h-11 px-3 inline-flex items-center rounded-xl bg-[#E8DDF0] text-sm text-[#593C68] tabular-nums">
                  +56
                </span>
                <input
                  id="notify-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="9 1234 5678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="flex-1 h-11 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] tabular-nums"
                />
              </div>
            </div>

            {/* Campo trampa: invisible para personas */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Sitio web
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                />
              </label>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#593C68]/90 leading-snug cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#593C68] shrink-0"
              />
              <span>
                Acepto que Engarzadas me escriba por WhatsApp para avisarme de
                piezas nuevas o reposiciones. Usarán mi número solo para eso y
                puedo pedir que lo borren cuando quiera.
              </span>
            </label>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-full bg-[#593C68] hover:bg-[#79538C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Guardando…' : 'Avísenme 💜'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
