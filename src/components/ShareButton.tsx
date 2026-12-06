import { Check, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Product } from '../types/catalog';
import { formatClp } from '../utils/formatters';

interface ShareButtonProps {
  product: Product;
  /** 'icon' = botón redondo sobre la foto; 'full' = botón ancho del detalle */
  variant: 'icon' | 'full';
}

/** Link directo a la pieza: la app abre su detalle gracias a ?pieza=SKU. */
function buildProductLink(sku: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('pieza', sku);
  return url.toString();
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function ShareButton({ product, variant }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = buildProductLink(product.sku);
    const text = `${product.name} · ${formatClp(product.priceClp)}\nMírala en Engarzadas 💜`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${product.name} · Engarzadas`, text, url });
        return;
      } catch (err) {
        // La persona cerró el menú de compartir: no hacemos nada más.
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    if (await copyToClipboard(`${text}\n${url}`)) {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const label = copied ? 'Enlace copiado' : `Compartir ${product.name}`;

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleShare}
        aria-label={label}
        title={copied ? 'Enlace copiado' : 'Compartir'}
        className="absolute bottom-2 right-2 h-9 min-w-9 px-2.5 rounded-full inline-flex items-center justify-center gap-1 bg-white/95 text-[#593C68] hover:bg-white border border-[#C6A8D8] shadow-sm text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#593C68]"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4" strokeWidth={2.25} />
            <span>Copiado</span>
          </>
        ) : (
          <Share2 className="w-4 h-4" strokeWidth={1.9} />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-[#C6A8D8] bg-white text-[#593C68] hover:bg-[#F2EAF3] text-xs font-medium transition-colors"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Enlace copiado</span>
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Compartir esta pieza</span>
        </>
      )}
    </button>
  );
}
