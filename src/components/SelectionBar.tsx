import { Heart, MessageCircle } from 'lucide-react';

interface SelectionBarProps {
  count: number;
  onOpenDrawer: () => void;
}

export function SelectionBar({ count, onOpenDrawer }: SelectionBarProps) {
  if (count === 0) return null;

  return (
    <div className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-40 sm:w-full sm:max-w-lg pointer-events-none">
      <button
        type="button"
        onClick={onOpenDrawer}
        className="pointer-events-auto w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white shadow-[0_10px_28px_rgba(89,60,104,0.32)] border border-white/15 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#593C68]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Heart className="w-4 h-4 fill-current shrink-0" strokeWidth={1.5} />
          <span className="text-xs sm:text-sm font-medium truncate tabular-nums">
            {count} {count === 1 ? 'pieza seleccionada' : 'piezas seleccionadas'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-3 py-1.5 rounded-full whitespace-nowrap shrink-0">
          <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Pedir por WhatsApp</span>
        </span>
      </button>
    </div>
  );
}
