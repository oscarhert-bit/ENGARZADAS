import { MessageCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { normalizeWhatsappNumber } from '../utils/formatters';

interface HelpBubbleProps {
  whatsappPhone: string;
  /** Pieza que la visitante está mirando en este momento (si hay una abierta). */
  viewingLabel?: string;
  /** Nombres de las piezas que tiene en Mi Selección. */
  selectionLabels: string[];
  /** Sube el botón cuando la barra de selección está visible. */
  raised: boolean;
  /** Segundos en la página antes de ofrecer ayuda. */
  delaySeconds?: number;
}

const SEEN_KEY = 'engarzadas_help_bubble_seen';

function readSeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Sin storage: simplemente puede volver a aparecer en otra visita
  }
}

export function HelpBubble({
  whatsappPhone,
  viewingLabel,
  selectionLabels,
  raised,
  delaySeconds = 35,
}: HelpBubbleProps) {
  const [showBubble, setShowBubble] = useState(false);

  useEffect(() => {
    if (readSeen()) return;
    let elapsed = 0;
    // Cuenta solo el tiempo con la pestaña a la vista
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      elapsed += 1;
      if (elapsed >= delaySeconds) {
        window.clearInterval(timer);
        setShowBubble(true);
        markSeen();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [delaySeconds]);

  const lines = ['¡Hola Engarzadas! 💜 Estoy viendo el catálogo y me gustaría que me ayudaran.'];
  if (viewingLabel) {
    lines.push(`Me interesa: ${viewingLabel}`);
  } else if (selectionLabels.length > 0) {
    lines.push(`Tengo en mi selección: ${selectionLabels.join(', ')}`);
  }
  const href = `https://wa.me/${normalizeWhatsappNumber(whatsappPhone)}?text=${encodeURIComponent(
    lines.join('\n')
  )}`;

  return (
    <div
      className={`fixed right-3 sm:right-5 z-40 flex flex-col items-end gap-2 transition-[bottom] duration-200 ${
        raised ? 'bottom-24' : 'bottom-4 sm:bottom-5'
      }`}
    >
      {showBubble && (
        <div
          role="status"
          className="relative max-w-[250px] rounded-2xl rounded-br-md bg-white border border-[#C6A8D8] shadow-[0_8px_24px_rgba(89,60,104,0.18)] p-3.5 pr-8"
        >
          <button
            type="button"
            onClick={() => setShowBubble(false)}
            aria-label="Cerrar mensaje"
            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center text-[#79538C] hover:bg-[#F2EAF3]"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
          <p className="text-sm font-semibold text-[#593C68] leading-snug">
            ¿Necesitas ayuda para elegir? 💜
          </p>
          <p className="mt-0.5 text-xs text-[#593C68]/80 leading-snug">
            Escríbenos por WhatsApp y te asesoramos.
          </p>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setShowBubble(false)}
            className="mt-2.5 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Hablar con la vendedora</span>
          </a>
        </div>
      )}

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escribir por WhatsApp"
        className="w-12 h-12 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white shadow-lg flex items-center justify-center transition-colors"
      >
        <MessageCircle className="w-6 h-6" strokeWidth={1.75} />
      </a>
    </div>
  );
}
