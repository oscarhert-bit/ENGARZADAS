import { Instagram, Lock, MessageCircle } from 'lucide-react';
import { StoreSettings } from '../types/catalog';
import { normalizeWhatsappNumber } from '../utils/formatters';

interface TrustAndFooterProps {
  settings: StoreSettings;
  onOpenAdmin: () => void;
}

export function TrustAndFooter({
  settings,
  onOpenAdmin,
}: TrustAndFooterProps) {
  const cleanPhone = normalizeWhatsappNumber(settings.whatsappPhone);
  const directWhatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    '¡Hola Engarzadas! 💜 Estuve viendo el catálogo y quiero hacer un pedido.'
  )}`;
  const igHandle = settings.instagramHandle.replace(/^@/, '');
  const instagramUrl = `https://instagram.com/${igHandle}`;

  return (
    <footer className="mt-10 bg-white border-t border-[#E8DDF0] pb-20 sm:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 flex flex-col items-center text-center gap-3.5">
        <img
          src="/assets/brand/logo_avatar.png"
          alt="Engarzadas"
          referrerPolicy="no-referrer"
          className="w-12 h-12 object-contain"
        />

        <p className="text-xs text-[#79538C]">
          Empaque de regalo incluido · Envíos en Chile · Garantía 6 meses
        </p>

        <div className="flex items-center gap-2.5">
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs font-medium text-[#593C68] transition-colors"
          >
            <Instagram className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{settings.instagramHandle}</span>
          </a>
          <a
            href={directWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#593C68] hover:bg-[#79538C] text-xs font-medium text-white transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>WhatsApp</span>
          </a>
        </div>

        <div className="pt-2 border-t border-[#E8DDF0] w-full max-w-md flex items-center justify-between text-[11px] text-[#79538C]">
          <span>© {new Date().getFullYear()} Engarzadas</span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1 hover:text-[#593C68] transition-colors py-1"
          >
            <Lock className="w-3 h-3" strokeWidth={1.5} />
            <span>Administrar Catálogo</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
