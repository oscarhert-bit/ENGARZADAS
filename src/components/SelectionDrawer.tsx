import { Gift, Heart, MessageCircle, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Product } from '../types/catalog';
import { buildSelectionWhatsappUrl, formatClp } from '../utils/formatters';

interface SelectionDrawerProps {
  isOpen: boolean;
  products: Product[];
  whatsappPhone: string;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export function SelectionDrawer({
  isOpen,
  products,
  whatsappPhone,
  onRemoveItem,
  onClearAll,
  onClose,
}: SelectionDrawerProps) {
  const [isGift, setIsGift] = useState(false);
  const [para, setPara] = useState('');
  const [de, setDe] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalClp = products.reduce((sum, item) => sum + item.priceClp, 0);
  const whatsappUrl = buildSelectionWhatsappUrl(whatsappPhone, products, {
    isGift,
    para,
    de,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#593C68]/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="selection-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E8DDF0] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E8DDF0] flex items-center justify-between gap-3 bg-[#F2EAF3]/60">
          <div>
            <h2
              id="selection-drawer-title"
              className="font-display text-2xl font-semibold text-[#593C68]"
            >
              Tus piezas elegidas
            </h2>
            <p className="text-xs text-[#79538C] tabular-nums">
              {products.length}{' '}
              {products.length === 1 ? 'pieza lista' : 'piezas listas'} para pedir por WhatsApp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Mi Selección"
            className="w-10 h-10 rounded-full bg-white border border-[#E8DDF0] text-[#593C68] hover:bg-[#E8DDF0]/50 flex items-center justify-center"
          >
            <X className="w-4.5 h-4.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {products.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#F2EAF3] flex items-center justify-center text-[#79538C]">
                <Heart className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <p className="font-display text-xl font-semibold text-[#593C68] mb-1">
                Aún no eliges piezas
              </p>
              <p className="text-xs sm:text-sm text-[#79538C] max-w-xs mx-auto leading-relaxed">
                Toca el botón <strong>+ Elegir</strong> en las piezas que te
                gusten y luego presiona <strong>Ir a WhatsApp</strong> para
                comprar.
              </p>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {products.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/35"
                  >
                    <img
                      src={item.images[0]}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover bg-[#E8DDF0] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-medium text-[#79538C] tabular-nums">
                        {item.sku}
                      </p>
                      <p className="font-display font-semibold text-base text-[#593C68] truncate">
                        {item.name}
                      </p>
                      <p className="text-sm font-semibold text-[#593C68] tabular-nums">
                        {formatClp(item.priceClp)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Quitar ${item.name}`}
                      className="w-10 h-10 rounded-full text-[#79538C] hover:text-[#593C68] hover:bg-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="rounded-2xl border border-[#E8DDF0] p-3.5 bg-white space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-[#593C68]">
                  <input
                    type="checkbox"
                    checked={isGift}
                    onChange={(e) => setIsGift(e.target.checked)}
                    className="rounded border-[#C6A8D8] text-[#593C68] focus:ring-[#593C68]"
                  />
                  <Gift className="w-4 h-4 text-[#79538C]" strokeWidth={1.5} />
                  <span>¿Es para regalo? Agregar Para / De</span>
                </label>

                {isGift && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      value={para}
                      onChange={(e) => setPara(e.target.value)}
                      placeholder="Para:"
                      aria-label="Destinatario del regalo"
                      className="px-3 py-2 rounded-xl bg-[#F2EAF3]/70 border border-[#E8DDF0] text-xs text-[#593C68] placeholder:text-[#79538C]/70 focus:outline-none focus:border-[#79538C]"
                    />
                    <input
                      type="text"
                      value={de}
                      onChange={(e) => setDe(e.target.value)}
                      placeholder="De:"
                      aria-label="Remitente del regalo"
                      className="px-3 py-2 rounded-xl bg-[#F2EAF3]/70 border border-[#E8DDF0] text-xs text-[#593C68] placeholder:text-[#79538C]/70 focus:outline-none focus:border-[#79538C]"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {products.length > 0 && (
          <div className="p-5 border-t border-[#E8DDF0] bg-[#F2EAF3]/50 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#79538C] font-medium">Total</span>
              <span className="text-xl font-semibold text-[#593C68] tabular-nums">
                {formatClp(totalClp)}
              </span>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-sm sm:text-base font-semibold transition-colors shadow-sm"
            >
              <MessageCircle className="w-4.5 h-4.5" strokeWidth={1.75} />
              <span>Ir a WhatsApp para comprar 💜</span>
            </a>

            <p className="text-[11px] text-center text-[#79538C] leading-snug">
              Se abrirá tu WhatsApp con las fotos y precios listos para enviar a
              nuestra vendedora.
            </p>

            <button
              type="button"
              onClick={onClearAll}
              className="w-full py-1.5 text-xs font-medium text-[#79538C] hover:text-[#593C68] transition-colors"
            >
              Vaciar selección
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
