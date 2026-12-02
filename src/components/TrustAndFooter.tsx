import { Bell, Instagram, Lock, MessageCircle, Music2 } from 'lucide-react';
import { StoreSettings } from '../types/catalog';
import {
  formatWhatsappDisplay,
  normalizeWhatsappNumber,
} from '../utils/formatters';

interface TrustAndFooterProps {
  settings: StoreSettings;
  onOpenAdmin: () => void;
  onOpenNotify: () => void;
}

export function TrustAndFooter({
  settings,
  onOpenAdmin,
  onOpenNotify,
}: TrustAndFooterProps) {
  const cleanPhone = normalizeWhatsappNumber(settings.whatsappPhone);
  const directWhatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    '¡Hola Engarzadas! 💜 Estuve viendo el catálogo y quiero hacer una compra.'
  )}`;
  const igHandle = settings.instagramHandle.replace(/^@/, '');
  const instagramUrl = `https://www.instagram.com/${igHandle}`;
  const tiktokHandle = (settings.tiktokHandle || '@engarzadas.cl').replace(
    /^@/,
    ''
  );
  const tiktokUrl = `https://www.tiktok.com/@${tiktokHandle}`;

  return (
    <footer className="mt-10 bg-white border-t border-[#E8DDF0] pb-24 sm:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col items-center text-center gap-4">
        <img
          src="/assets/brand/logo_avatar.png"
          alt="Engarzadas"
          referrerPolicy="no-referrer"
          className="w-12 h-12 object-contain"
        />

        <p className="text-xs sm:text-sm text-[#593C68] font-medium">
          Empaque listo para regalar · Envíos a todo Chile · Garantía 6 meses
        </p>

        <button
          type="button"
          onClick={onOpenNotify}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-full border border-[#C6A8D8] bg-white hover:bg-[#F2EAF3] text-xs sm:text-sm font-semibold text-[#593C68] transition-colors"
        >
          <Bell className="w-4 h-4" strokeWidth={1.75} />
          <span>Avísame de piezas nuevas y reposiciones</span>
        </button>

        {/* Visible & Clickable Official Channels */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <a
            href={directWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-full bg-[#593C68] hover:bg-[#79538C] text-xs sm:text-sm font-semibold text-white transition-colors tabular-nums"
          >
            <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
            <span>WhatsApp {formatWhatsappDisplay(settings.whatsappPhone)}</span>
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs sm:text-sm font-medium text-[#593C68] transition-colors"
          >
            <Instagram className="w-4 h-4" strokeWidth={1.5} />
            <span>Instagram @{igHandle}</span>
          </a>

          <a
            href={tiktokUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs sm:text-sm font-medium text-[#593C68] transition-colors"
          >
            <Music2 className="w-4 h-4" strokeWidth={1.5} />
            <span>TikTok @{tiktokHandle}</span>
          </a>
        </div>

        <div className="pt-3 border-t border-[#E8DDF0] w-full max-w-lg flex items-center justify-between text-xs text-[#79538C]">
          <span>© {new Date().getFullYear()} Engarzadas</span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 hover:text-[#593C68] transition-colors py-1.5 px-2 rounded-lg"
          >
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Cargar inventario</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
