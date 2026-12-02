import { Check, Gem, MessageCircle, Plus } from 'lucide-react';
import { useState } from 'react';
import { Product } from '../types/catalog';
import { buildSingleProductWhatsappUrl, formatClp } from '../utils/formatters';

interface ProductCardProps {
  product: Product;
  whatsappPhone: string;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (product: Product) => void;
}

export function ProductCard({
  product,
  whatsappPhone,
  isSelected,
  onToggleSelect,
  onOpenDetail,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const primaryImage = product.images[0] || '';
  const whatsappUrl = buildSingleProductWhatsappUrl(whatsappPhone, product);
  const cornerLabel =
    product.origin === 'Hecho a mano' ? 'Hecho a mano ✨' : null;

  return (
    <article className="group flex flex-col bg-white rounded-2xl sm:rounded-3xl border border-[#E8DDF0] overflow-hidden shadow-[0_2px_10px_rgba(89,60,104,0.04)] hover:shadow-[0_10px_24px_rgba(89,60,104,0.09)] hover:-translate-y-0.5 transition-all duration-200">
      {/* Image Frame */}
      <div className="relative aspect-square bg-[#E8DDF0]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="block w-full h-full text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#593C68]"
          aria-label={`Ver ${product.name}`}
        >
          {primaryImage && !imgError ? (
            <img
              src={primaryImage}
              alt={product.name}
              onError={() => setImgError(true)}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#E8DDF0] to-[#F2EAF3] text-[#79538C]">
              <Gem className="w-8 h-8 mb-2 opacity-60" strokeWidth={1.5} />
              <span className="font-display text-sm text-center text-[#593C68] line-clamp-2">
                {product.name}
              </span>
            </div>
          )}
        </button>

        {cornerLabel && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-medium backdrop-blur-sm pointer-events-none bg-[#E8DDF0]/95 text-[#593C68] border border-[#C6A8D8]/50">
            {cornerLabel}
          </span>
        )}

        {/* Quick Add / Selected Button */}
        <button
          type="button"
          onClick={() => onToggleSelect(product.id)}
          aria-label={
            isSelected
              ? `Quitar ${product.name} de Mi Selección`
              : `Agregar ${product.name} a Mi Selección`
          }
          aria-pressed={isSelected}
          className={`absolute top-2 right-2 w-10 h-10 rounded-full flex items-center justify-center transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-[#593C68] ${
            isSelected
              ? 'bg-[#593C68] text-white'
              : 'bg-white/95 text-[#593C68] hover:bg-white border border-[#E8DDF0]'
          }`}
        >
          {isSelected ? (
            <Check className="w-4 h-4" strokeWidth={2.25} />
          ) : (
            <Plus className="w-4 h-4" strokeWidth={2} />
          )}
        </button>
      </div>

      {/* Product Info — Direct & Scannable */}
      <div className="flex flex-col flex-1 p-3 sm:p-4">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#593C68] rounded"
        >
          <h2 className="font-display font-semibold text-[18px] sm:text-[21px] leading-snug text-[#593C68] line-clamp-2 group-hover:text-[#79538C] transition-colors">
            {product.name}
          </h2>
        </button>

        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#79538C] tabular-nums">
          <span>{product.sku}</span>
          {product.status === 'Pocas unidades' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#593C68] font-medium">Últimas unidades</span>
            </>
          )}
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <span className="font-sans-ui font-semibold text-base sm:text-lg text-[#593C68] tabular-nums">
            {formatClp(product.priceClp)}
          </span>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Pedir ${product.name} por WhatsApp`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Pedir</span>
          </a>
        </div>
      </div>
    </article>
  );
}
