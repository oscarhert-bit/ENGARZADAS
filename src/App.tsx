import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { CategoryFilters } from './components/CategoryFilters';
import { Header } from './components/Header';
import { HelpBubble } from './components/HelpBubble';
import { NotifyModal, NotifyTarget } from './components/NotifyModal';
import { Hero } from './components/Hero';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductGrid } from './components/ProductGrid';
import { SelectionBar } from './components/SelectionBar';
import { SelectionDrawer } from './components/SelectionDrawer';
import { TrustAndFooter } from './components/TrustAndFooter';
import { useCatalogStore } from './hooks/useCatalogStore';
import { Product, ProductCategory } from './types/catalog';

export default function App() {
  const {
    products,
    categories,
    settings,
    selectedIds,
    selectedProducts,
    toggleSelection,
    clearSelection,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    setProductStatus,
    applyServerProduct,
    deleteProduct,
    addCategory,
    updateCategory,
    toggleCategoryVisibility,
    deleteCategory,
    setAllCategoriesVisibility,
    replaceCatalog,
    resetToSeedCatalog,
    updateSettings,
    ready,
    signedIn,
    syncError,
    requestLoginCode,
    verifyLoginCode,
    signOut,
  } = useCatalogStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'all'>('all');

  const [notifyTarget, setNotifyTarget] = useState<NotifyTarget | null>(null);
  const openNotifyFor = (p: Product) =>
    setNotifyTarget({ interest: 'reposicion', productSku: p.sku, productName: p.name });
  const [detailProduct, setDetailProduct] = useState<Product | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const skuParam = params.get('pieza');
      if (!skuParam) return null;
      return (
        products.find(
          (p) =>
            p.sku.toLowerCase() === skuParam.trim().toLowerCase() &&
            p.status !== 'Agotado'
        ) ?? null
      );
    } catch {
      return null;
    }
  });
  // Si el celular no tenía caché, la pieza del link (?pieza=SKU) se abre recién cuando llega el catálogo.
  const deepLinkHandled = useRef(Boolean(detailProduct));
  useEffect(() => {
    if (!ready || deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    try {
      const skuParam = new URLSearchParams(window.location.search).get('pieza');
      if (!skuParam) return;
      const match = products.find(
        (p) =>
          p.sku.toLowerCase() === skuParam.trim().toLowerCase() &&
          p.status !== 'Agotado'
      );
      if (match) setDetailProduct(match);
    } catch {
      // Ignorar link inválido
    }
  }, [ready, products]);

  const [selectionDrawerOpen, setSelectionDrawerOpen] = useState(false);
  // El enlace «?modo=admin» (app de la administradora) abre directo el panel.
  const [adminOpen, setAdminOpen] = useState(
    () => new URLSearchParams(window.location.search).get('modo') === 'admin'
  );

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible),
    [categories]
  );

  // If the active category gets hidden or category bar is turned off, reset cleanly to 'all'
  useEffect(() => {
    if (activeCategory === 'all') return;
    if (
      !settings.showCategoryFilters ||
      !visibleCategories.some((c) => c.id === activeCategory)
    ) {
      setActiveCategory('all');
    }
  }, [activeCategory, settings.showCategoryFilters, visibleCategories]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = products.filter((item) => {
      // 'Agotado' = oculta. Reservado y Vendido se muestran con su etiqueta.
      if (item.status === 'Agotado') {
        return false;
      }
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (query) {
        const haystack =
          `${item.name} ${item.sku} ${item.material} ${item.origin}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      // Las piezas vendidas quedan visibles pero al final
      const aSold = a.status === 'Vendido';
      const bSold = b.status === 'Vendido';
      if (aSold !== bSold) return aSold ? 1 : -1;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.sku.localeCompare(b.sku);
    });

    return sorted;
  }, [products, activeCategory, searchQuery]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveCategory('all');
  };

  const activeDetailProduct = detailProduct
    ? products.find((p) => p.id === detailProduct.id && p.status !== 'Agotado') ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F2EAF3] text-[#593C68]">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectionCount={selectedProducts.length}
        onOpenSelection={() => setSelectionDrawerOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        isAdmin={signedIn}
      />

      <main className="flex-1">
        <Hero />

        <CategoryFilters
          visibleCategories={visibleCategories}
          showCategoryFilters={settings.showCategoryFilters}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
        />

        {ready ? (
          <ProductGrid
            products={filteredProducts}
            whatsappPhone={settings.whatsappPhone}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelection}
            onOpenDetail={(p) => setDetailProduct(p)}
            onNotify={openNotifyFor}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <p className="py-16 text-center text-sm text-[#79538C]">
            Cargando catálogo…
          </p>
        )}
      </main>

      <TrustAndFooter
        settings={settings}
        onOpenAdmin={() => setAdminOpen(true)}
        onOpenNotify={() => setNotifyTarget({ interest: 'nuevas' })}
      />

      <SelectionBar
        count={selectedProducts.length}
        onOpenDrawer={() => setSelectionDrawerOpen(true)}
      />

      <HelpBubble
        whatsappPhone={settings.whatsappPhone}
        viewingLabel={
          activeDetailProduct
            ? `${activeDetailProduct.name} (Cód: ${activeDetailProduct.sku})`
            : undefined
        }
        selectionLabels={selectedProducts.map((p) => `${p.name} (${p.sku})`)}
        raised={selectedProducts.length > 0}
      />

      <ProductDetailModal
        product={activeDetailProduct}
        whatsappPhone={settings.whatsappPhone}
        isSelected={
          activeDetailProduct ? selectedIds.includes(activeDetailProduct.id) : false
        }
        onToggleSelect={toggleSelection}
        onNotify={openNotifyFor}
        onClose={() => setDetailProduct(null)}
      />

      <NotifyModal target={notifyTarget} onClose={() => setNotifyTarget(null)} />

      <SelectionDrawer
        isOpen={selectionDrawerOpen}
        products={selectedProducts}
        whatsappPhone={settings.whatsappPhone}
        onRemoveItem={toggleSelection}
        onClearAll={clearSelection}
        onClose={() => setSelectionDrawerOpen(false)}
      />

      <AdminModal
        isOpen={adminOpen}
        products={products}
        categories={categories}
        settings={settings}
        isSignedIn={signedIn}
        syncError={syncError}
        onRequestCode={requestLoginCode}
        onVerifyCode={verifyLoginCode}
        onSignOut={signOut}
        onAddProduct={addProduct}
        onUpdateProduct={updateProduct}
        onToggleAvailability={toggleProductAvailability}
        onSetStatus={setProductStatus}
        onProductChanged={applyServerProduct}
        onDeleteProduct={deleteProduct}
        onAddCategory={addCategory}
        onUpdateCategory={updateCategory}
        onToggleCategoryVisibility={toggleCategoryVisibility}
        onDeleteCategory={deleteCategory}
        onSetAllCategoriesVisibility={setAllCategoriesVisibility}
        onReplaceCatalog={replaceCatalog}
        onResetSeed={resetToSeedCatalog}
        onUpdateSettings={updateSettings}
        onClose={() => setAdminOpen(false)}
      />
    </div>
  );
}
