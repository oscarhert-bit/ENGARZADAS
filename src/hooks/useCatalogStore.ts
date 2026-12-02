import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_STORE_SETTINGS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
} from '../data/seedCatalog';
import {
  CategoryConfig,
  Product,
  StockStatus,
  StoreSettings,
} from '../types/catalog';
import { slugifyCategory } from '../utils/formatters';

const PRODUCTS_STORAGE_KEY = 'engarzadas_catalog_products_v1';
const CATEGORIES_STORAGE_KEY = 'engarzadas_catalog_categories_v1';
const SETTINGS_STORAGE_KEY = 'engarzadas_store_settings_v1';
const SELECTION_STORAGE_KEY = 'engarzadas_my_selection_v1';

function loadProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return SEED_PRODUCTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_PRODUCTS;
  } catch {
    return SEED_PRODUCTS;
  }
}

function loadCategories(): CategoryConfig[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return SEED_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_CATEGORIES;
  } catch {
    return SEED_CATEGORIES;
  }
}

function loadSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      whatsappPhone: parsed.whatsappPhone || DEFAULT_STORE_SETTINGS.whatsappPhone,
      instagramHandle:
        parsed.instagramHandle || DEFAULT_STORE_SETTINGS.instagramHandle,
      adminPin: parsed.adminPin || DEFAULT_STORE_SETTINGS.adminPin,
      showCategoryFilters:
        typeof parsed.showCategoryFilters === 'boolean'
          ? parsed.showCategoryFilters
          : DEFAULT_STORE_SETTINGS.showCategoryFilters,
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

function loadSelection(): string[] {
  try {
    const raw = localStorage.getItem(SELECTION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function useCatalogStore() {
  const [products, setProducts] = useState<Product[]>(loadProducts);
  const [categories, setCategories] = useState<CategoryConfig[]>(loadCategories);
  const [settings, setSettings] = useState<StoreSettings>(loadSettings);
  const [selectedIds, setSelectedIds] = useState<string[]>(loadSelection);

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // Ignore quota exceeded safely
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch {
      // Ignore quota exceeded safely
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota exceeded safely
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(selectedIds));
    } catch {
      // Ignore quota exceeded safely
    }
  }, [selectedIds]);

  const toggleSelection = useCallback((productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const addProduct = useCallback((product: Omit<Product, 'id' | 'createdAt'>) => {
    const newProduct: Product = {
      ...product,
      id: `eg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setProducts((prev) => [newProduct, ...prev]);
    return newProduct;
  }, []);

  const updateProduct = useCallback((updated: Product) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }, []);

  const toggleProductAvailability = useCallback((productId: string) => {
    setProducts((prev) =>
      prev.map((item) => {
        if (item.id !== productId) return item;
        const nextStatus: StockStatus =
          item.status === 'Agotado' ? 'Disponible' : 'Agotado';
        return { ...item, status: nextStatus };
      })
    );
  }, []);

  const deleteProduct = useCallback((productId: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== productId));
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const addCategory = useCallback(
    (input: {
      label: string;
      codePrefix?: string;
      isHandmade?: boolean;
      visible?: boolean;
    }): CategoryConfig => {
      const cleanLabel = input.label.trim();
      const baseSlug = slugifyCategory(cleanLabel);
      const uniqueId = categories.some((c) => c.id === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-4)}`
        : baseSlug;

      const isHandmade = Boolean(input.isHandmade);
      const newCategory: CategoryConfig = {
        id: uniqueId,
        label: cleanLabel,
        codePrefix: (input.codePrefix?.trim() || 'EG-').toUpperCase(),
        defaultOrigin: isHandmade ? 'Hecho a mano' : 'Selección Engarzadas',
        isHandmade,
        visible: input.visible ?? true,
      };
      setCategories((prev) => [...prev, newCategory]);
      return newCategory;
    },
    [categories]
  );

  const toggleCategoryVisibility = useCallback((categoryId: string) => {
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === categoryId ? { ...cat, visible: !cat.visible } : cat
      )
    );
  }, []);

  const updateCategory = useCallback((updated: CategoryConfig) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === updated.id ? updated : cat))
    );
  }, []);

  const deleteCategory = useCallback((categoryId: string) => {
    setCategories((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((cat) => cat.id !== categoryId);
    });
  }, []);

  const setAllCategoriesVisibility = useCallback((visible: boolean) => {
    setCategories((prev) => prev.map((cat) => ({ ...cat, visible })));
  }, []);

  const replaceCatalog = useCallback(
    (importedProducts: Product[], importedCategories?: CategoryConfig[]) => {
      setProducts(importedProducts);
      if (Array.isArray(importedCategories) && importedCategories.length > 0) {
        setCategories(importedCategories);
      }
      setSelectedIds((prev) =>
        prev.filter((id) => importedProducts.some((p) => p.id === id))
      );
    },
    []
  );

  const resetToSeedCatalog = useCallback(() => {
    setProducts(SEED_PRODUCTS);
    setCategories(SEED_CATEGORIES);
    setSelectedIds([]);
  }, []);

  const updateSettings = useCallback((next: Partial<StoreSettings>) => {
    setSettings((prev) => ({ ...prev, ...next }));
  }, []);

  const selectedProducts = products.filter((p) => selectedIds.includes(p.id));

  return {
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
    deleteProduct,
    addCategory,
    updateCategory,
    toggleCategoryVisibility,
    deleteCategory,
    setAllCategoriesVisibility,
    replaceCatalog,
    resetToSeedCatalog,
    updateSettings,
  };
}
