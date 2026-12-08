import { Bell, Check, Gem, MessageCircle, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Product, isPurchasable } from '../types/catalog';
import { buildSingleProductWhatsappUrl, formatClp, reservedStockLabel, stockLabel } from '../utils/formatters';
import { ShareButton } from './ShareButton';

interface ProductDetailModalProps {
  product: Product | null;
  whatsappPhone: string;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onNotify: (product: Product) => void;
  onClose: () => void;
}

export function ProductDetailModal({
  product,
  whatsappPhone,
  isSelected,
  onToggleSelect,
  onNotify,
  onClose,
}: ProductDetailModalProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<number[]>([]);

  useEffect(() => {
    setActiveImageIndex(0);
    setFailedIndices([]);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const images = product.images.length > 0 ? product.images : [''];
  const currentImage = images[activeImageIndex] || images[0] || '';
  const currentFailed = failedIndices.includes(activeImageIndex);
  const isHandmade = product.origin === 'Hecho a mano';
  const whatsappUrl = buildSingleProductWhatsappUrl(whatsappPhone, product);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#593C68]/45 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-2xl max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E8DDF0] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-white/95 border border-[#E8DDF0] text-[#593C68] hover:bg-[#F2EAF3] flex items-center justify-center shadow-sm"
        >
          <X className="w-4.5 h-4.5" strokeWidth={1.75} />
        </button>

        <div className="overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-0 md:gap-6">
            {/* Gallery */}
            <div className="bg-[#F2EAF3]/60 p-4 flex flex-col gap-2.5">
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#E8DDF0]/50 border border-[#E8DDF0]">
                {currentImage && !currentFailed ? (
                  <img
                    src={currentImage}
                    alt={product.name}
                    onError={() =>
                      setFailedIndices((prev) =>
                        prev.includes(activeImageIndex)
                          ? prev
                          : [...prev, activeImageIndex]
                      )
                    }
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#79538C]">
                    <Gem className="w-10 h-10 mb-2 opacity-60" strokeWidth={1.5} />
                    <span className="font-display text-lg text-[#593C68] text-center">
                      {product.name}
                    </span>
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {images.slice(0, 4).map((img, idx) => (
                    <button
                      key={`${product.id}-thumb-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`Foto ${idx + 1}`}
                      className={`aspect-square rounded-xl overflow-hidden border-2 transition-all bg-white ${
                        idx === activeImageIndex
                          ? 'border-[#593C68]'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info & Immediate WhatsApp Action */}
            <div className="p-5 sm:p-6 md:pl-0 flex flex-col">
              <p className="text-xs text-[#79538C] font-medium tabular-nums mb-1 pr-10">
                {product.sku} · {product.origin}
              </p>

              <h2
                id="modal-product-title"
                className="font-display font-semibold text-2xl sm:text-3xl text-[#593C68] leading-tight mb-2"
              >
                {product.name}
              </h2>

              <div className="flex items-baseline gap-3 mb-3">
                <span className="font-sans-ui font-semibold text-2xl text-[#593C68] tabular-nums">
                  {formatClp(product.priceClp)}
                </span>
                {(product.status === 'Reservado' || product.status === 'Vendido') && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#593C68] text-white text-xs font-semibold">
                    {product.status === 'Vendido' ? 'Vendida' : 'Reservada'}
                    {reservedStockLabel(product) && ` · ${reservedStockLabel(product)}`}
                  </span>
                )}
                {stockLabel(product) ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8DDF0] text-[#593C68] border border-[#C6A8D8]/60 text-xs font-semibold">
                    {stockLabel(product)}
                  </span>
                ) : (
                  product.status === 'Pocas unidades' && (
                    <span className="text-xs font-medium text-[#79538C]">
                      Últimas unidades
                    </span>
                  )
                )}
              </div>

              <p className="text-sm text-[#593C68]/90 leading-relaxed mb-4">
                {product.description}
              </p>

              {/* Concise 3-line key specs */}
              <dl className="border-t border-[#E8DDF0] pt-3 space-y-1.5 text-xs text-[#593C68]/85">
                <div>
                  <dt className="inline font-semibold text-[#593C68]">Material: </dt>
                  <dd className="inline">{product.material}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-[#593C68]">Medidas: </dt>
                  <dd className="inline">{product.dimensions}</dd>
                </div>
                {isHandmade && (
                  <p className="text-[11px] text-[#79538C] pt-1">
                    Hecho a mano: cada pieza puede variar sutilmente en sus flores.
                  </p>
                )}
              </dl>

              {!isPurchasable(product.status) ? (
                <div className="mt-auto pt-5 flex flex-col gap-3">
                  <p className="text-sm text-[#79538C]">
                    {product.status === 'Vendido'
                      ? 'Esta pieza ya encontró hogar 💜. Si quieres, te avisamos si vuelve o si llega algo parecido.'
                      : 'Esta pieza está reservada por otra persona. Si no se concreta, volverá a estar disponible.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNotify(product)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-sm font-semibold transition-colors shadow-sm"
                  >
                    <Bell className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Avísame si vuelve</span>
                  </button>
                  <ShareButton product={product} variant="full" />
                </div>
              ) : (
              <div className="mt-auto pt-5 flex flex-col gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Pedir por WhatsApp 💜</span>
                </a>

                <button
                  type="button"
                  onClick={() => onToggleSelect(product.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#E8DDF0] border-[#593C68] text-[#593C68]'
                      : 'bg-white border-[#C6A8D8] text-[#593C68] hover:bg-[#F2EAF3]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Agregado a Mi Selección</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Sumar a Mi Selección</span>
                    </>
                  )}
                </button>

                <ShareButton product={product} variant="full" />
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
