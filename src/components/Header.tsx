import { Heart, Lock, Search, X } from 'lucide-react';
import { useState } from 'react';
import { ShareCatalogButton } from './ShareCatalogButton';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectionCount: number;
  onOpenSelection: () => void;
  onOpenAdmin: () => void;
  /** Administradora con sesión iniciada: muestra el botón para compartir el catálogo. */
  isAdmin?: boolean;
}

export function Header({
  searchQuery,
  onSearchChange,
  selectionCount,
  onOpenSelection,
  onOpenAdmin,
  isAdmin = false,
}: HeaderProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E8DDF0]">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-[84px] sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Official Brand Logo (with clear space per Brand Kit page 5) */}
        <a
          href="#top"
          className="flex items-center py-1.5 px-0.5 sm:px-1 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#593C68] rounded-lg"
          aria-label="Engarzadas inicio"
        >
          <img
            src="/assets/brand/logo_horizontal.png"
            alt="Engarzadas — Pequeños detalles, grandes significados"
            className="hidden sm:block h-9 md:h-10 w-auto object-contain select-none"
            referrerPolicy="no-referrer"
          />
          <img
            src="/assets/brand/logo_completo.png"
            alt="Engarzadas"
            className="sm:hidden h-[58px] min-[380px]:h-[68px] w-auto object-contain select-none"
            referrerPolicy="no-referrer"
          />
        </a>

        {/* Zone 2: Desktop Quick Search by Name or Code */}
        <div className="hidden md:flex flex-1 max-w-md relative">
          <Search
            className="w-4 h-4 text-[#79538C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nombre o código (ej. EG-C01, resina)..."
            aria-label="Buscar productos por nombre o código"
            className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] placeholder:text-[#79538C]/70 focus:outline-none focus:bg-white focus:border-[#79538C] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#79538C] hover:text-[#593C68] rounded-full"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Zone 3: Primary Actions (Search toggle on mobile, My Selection, Admin) */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label="Abrir buscador"
            aria-expanded={mobileSearchOpen}
            className="md:hidden flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#593C68] hover:bg-[#F2EAF3] transition-colors focus-visible:outline-2 focus-visible:outline-[#593C68]"
          >
            {mobileSearchOpen ? (
              <X className="w-4.5 h-4.5" strokeWidth={1.5} />
            ) : (
              <Search className="w-4.5 h-4.5" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSelection}
            className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full bg-[#593C68] text-white text-xs sm:text-sm font-medium hover:bg-[#79538C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#593C68]"
          >
            <Heart
              className={`w-4 h-4 ${selectionCount > 0 ? 'fill-current' : ''}`}
              strokeWidth={1.5}
            />
            <span className="hidden xs:inline sm:inline">Mi Selección</span>
            <span className="tabular-nums inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-white/20 text-[11px] font-semibold">
              {selectionCount}
            </span>
          </button>

          {isAdmin && <ShareCatalogButton variant="icon" />}

          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Modo Administración"
            title="Administrar Catálogo"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#E8DDF0] text-[#79538C] hover:text-[#593C68] hover:bg-[#F2EAF3] transition-colors focus-visible:outline-2 focus-visible:outline-[#593C68]"
          >
            <Lock className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 pt-1 bg-white border-t border-[#E8DDF0]/70">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#79538C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar nombre o código (EG-C, EG-RL)..."
              aria-label="Buscar productos"
              className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] placeholder:text-[#79538C]/70 focus:outline-none focus:bg-white focus:border-[#79538C]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#79538C]"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
