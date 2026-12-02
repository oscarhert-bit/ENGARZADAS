import { RotateCcw, SearchX } from 'lucide-react';
import { Product } from '../types/catalog';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  whatsappPhone: string;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onOpenDetail: (product: Product) => void;
  onNotify: (product: Product) => void;
  onResetFilters: () => void;
}

export function ProductGrid({
  products,
  whatsappPhone,
  selectedIds,
  onToggleSelect,
  onOpenDetail,
  onNotify,
  onResetFilters,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="max-w-sm mx-auto bg-white rounded-3xl border border-[#E8DDF0] p-7 text-center">
          <div className="w-11 h-11 mx-auto mb-3 rounded-full bg-[#F2EAF3] flex items-center justify-center text-[#79538C]">
            <SearchX className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#593C68] mb-2">
            Sin resultados
          </h2>
          <p className="text-xs sm:text-sm text-[#79538C] mb-4">
            No encontramos piezas con ese filtro.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#593C68] text-white text-xs font-medium hover:bg-[#79538C] transition-colors"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
            <span>Ver todo</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Catálogo de productos"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6"
    >
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            whatsappPhone={whatsappPhone}
            isSelected={selectedIds.includes(product.id)}
            onToggleSelect={onToggleSelect}
            onOpenDetail={onOpenDetail}
            onNotify={onNotify}
          />
        ))}
      </div>
    </section>
  );
}
