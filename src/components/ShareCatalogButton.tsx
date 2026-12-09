import { Check, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** Link público del catálogo, sin parámetros (nunca el enlace de administradora). */
const catalogUrl = (): string => window.location.origin + '/';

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

/** Botón de la administradora: abre el menú de compartir del celular (WhatsApp, etc.) con el link del catálogo. */
export function ShareCatalogButton({ variant = 'pill' }: { variant?: 'pill' | 'icon' }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleShare = async () => {
    const url = catalogUrl();
    const text = 'Conoce el catálogo de Engarzadas 💜 Pequeños detalles, grandes significados.';

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Engarzadas · Catálogo', text, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    if (await copyToClipboard(`${text}\n${url}`)) {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    }
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={() => void handleShare()}
        aria-label={copied ? 'Link copiado' : 'Compartir el link del catálogo'}
        title="Compartir el link del catálogo"
        className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#593C68] text-white hover:bg-[#79538C] transition-colors"
      >
        {copied ? <Check className="w-4 h-4" strokeWidth={2} /> : <Share2 className="w-4 h-4" strokeWidth={1.75} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      title="Compartir el link del catálogo"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#593C68] text-white text-xs font-semibold hover:bg-[#79538C]"
    >
      {copied ? <Check className="w-3.5 h-3.5" strokeWidth={2} /> : <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} />}
      {copied ? (
        <span>Link copiado</span>
      ) : (
        <>
          <span className="sm:hidden">Compartir</span>
          <span className="hidden sm:inline">Compartir catálogo</span>
        </>
      )}
    </button>
  );
}
