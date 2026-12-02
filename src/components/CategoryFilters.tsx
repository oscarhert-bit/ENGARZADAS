import { CategoryConfig, ProductCategory } from '../types/catalog';

interface CategoryFiltersProps {
  visibleCategories: CategoryConfig[];
  showCategoryFilters: boolean;
  activeCategory: ProductCategory | 'all';
  onSelectCategory: (cat: ProductCategory | 'all') => void;
}

export function CategoryFilters({
  visibleCategories,
  showCategoryFilters,
  activeCategory,
  onSelectCategory,
}: CategoryFiltersProps) {
  if (!showCategoryFilters || visibleCategories.length === 0) {
    return null;
  }

  return (
    <section
      id="catalogo"
      aria-label="Categorías del catálogo"
      className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-1"
    >
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors border ${
            activeCategory === 'all'
              ? 'bg-[#593C68] text-white border-[#593C68]'
              : 'bg-white text-[#593C68] border-[#E8DDF0] hover:border-[#C6A8D8]'
          }`}
        >
          Todo
        </button>

        {visibleCategories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors border ${
                isActive
                  ? 'bg-[#593C68] text-white border-[#593C68]'
                  : 'bg-white text-[#593C68] border-[#E8DDF0] hover:border-[#C6A8D8]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
