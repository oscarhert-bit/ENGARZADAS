import { useCallback, useEffect, useRef, useState } from 'react';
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
  isPurchasable,
} from '../types/catalog';
import {
  fetchCatalog,
  removeCategory,
  removeProduct,
  replaceAll,
  saveCategories,
  saveProduct,
  saveSettings,
} from '../lib/catalogApi';
import { supabase } from '../lib/supabase';
import { slugifyCategory } from '../utils/formatters';

const PRODUCTS_STORAGE_KEY = 'engarzadas_catalog_products_v1';
const CATEGORIES_STORAGE_KEY = 'engarzadas_catalog_categories_v1';
const SETTINGS_STORAGE_KEY = 'engarzadas_store_settings_v1';
const SELECTION_STORAGE_KEY = 'engarzadas_my_selection_v1';

function loadProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCategories(): CategoryConfig[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    const parsed = JSON.parse(raw);
    const savedPhone = parsed.whatsappPhone;
    const resolvedPhone =
      !savedPhone || savedPhone === '+56 9 1234 5678'
        ? DEFAULT_STORE_SETTINGS.whatsappPhone
        : savedPhone;

    return {
      whatsappPhone: resolvedPhone,
      instagramHandle:
        parsed.instagramHandle || DEFAULT_STORE_SETTINGS.instagramHandle,
      tiktokHandle:
        parsed.tiktokHandle || DEFAULT_STORE_SETTINGS.tiktokHandle,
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

export type LoginTarget = { email: string } | { phone: string };

export function useCatalogStore() {
  const [products, setProducts] = useState<Product[]>(loadProducts);
  const [categories, setCategories] = useState<CategoryConfig[]>(loadCategories);
  const [settings, setSettings] = useState<StoreSettings>(loadSettings);
  const [selectedIds, setSelectedIds] = useState<string[]>(loadSelection);

  // --- Sincronización con Supabase ---
  const [ready, setReady] = useState<boolean>(() => loadProducts().length > 0);
  const [signedIn, setSignedIn] = useState(false);
  const [syncError, setSyncError] = useState('');
  const pendingWrites = useRef(0);
  const productsRef = useRef(products);
  const categoriesRef = useRef(categories);
  const settingsRef = useRef(settings);
  productsRef.current = products;
  categoriesRef.current = categories;
  settingsRef.current = settings;

  const refreshFromServer = useCallback(async () => {
    if (pendingWrites.current > 0) return; // no pisar cambios que se están guardando
    try {
      const remote = await fetchCatalog();
      setProducts(remote.products);
      setCategories(remote.categories);
      if (remote.settings) setSettings(remote.settings);
      setSelectedIds((prev) =>
        prev.filter((id) => remote.products.some((p) => p.id === id))
      );
    } catch {
      // Sin internet o servidor caído: se queda con lo último guardado en el celular
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refreshFromServer();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshFromServer();
    };
    document.addEventListener('visibilitychange', onVisible);

    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      sub.subscription.unsubscribe();
    };
  }, [refreshFromServer]);

  /** Guarda en Supabase; si falla, avisa y vuelve a bajar lo que hay en el servidor. */
  const runWrite = useCallback(
    async (job: () => Promise<void>) => {
      pendingWrites.current += 1;
      try {
        await job();
        setSyncError('');
      } catch (err) {
        setSyncError(
          `No se pudo guardar en la nube (${err instanceof Error ? err.message : 'error'}). Revisa tu conexión e inicia sesión de nuevo.`
        );
        pendingWrites.current -= 1;
        await refreshFromServer();
        pendingWrites.current += 1;
      } finally {
        pendingWrites.current -= 1;
      }
    },
    [refreshFromServer]
  );

  const requestLoginCode = useCallback(async (target: LoginTarget) => {
    const { error } =
      'email' in target
        ? await supabase.auth.signInWithOtp({
            email: target.email,
            options: { shouldCreateUser: false },
          })
        : await supabase.auth.signInWithOtp({
            phone: target.phone,
            options: { shouldCreateUser: false, channel: 'whatsapp' },
          });
    if (!error) return null;
    const msg = error.message.toLowerCase();
    if (msg.includes('signup') || msg.includes('not found') || msg.includes('not allowed')) {
      return 'Ese dato no tiene acceso de administradora.';
    }
    if (msg.includes('rate') || msg.includes('seconds') || msg.includes('too many')) {
      return 'Espera un minuto antes de pedir otro código.';
    }
    return 'No se pudo enviar el código. Intenta de nuevo en un momento.';
  }, []);

  const verifyLoginCode = useCallback(async (target: LoginTarget, code: string) => {
    const { error } =
      'email' in target
        ? await supabase.auth.verifyOtp({ email: target.email, token: code, type: 'email' })
        : await supabase.auth.verifyOtp({ phone: target.phone, token: code, type: 'sms' });
    if (!error) return null;
    return 'El código no es correcto o ya venció. Pide uno nuevo.';
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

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
    runWrite(async () => {
      const saved = await saveProduct(newProduct);
      setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    });
    return newProduct;
  }, [runWrite]);

  const updateProduct = useCallback((updated: Product) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    runWrite(async () => {
      const saved = await saveProduct(updated);
      setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    });
  }, [runWrite]);

  const toggleProductAvailability = useCallback((productId: string) => {
    const current = productsRef.current.find((item) => item.id === productId);
    if (!current) return;
    const nextStatus: StockStatus =
      current.status === 'Agotado' ? 'Disponible' : 'Agotado';
    const next = { ...current, status: nextStatus };
    setProducts((prev) => prev.map((item) => (item.id === productId ? next : item)));
    runWrite(async () => {
      await saveProduct(next);
    });
  }, [runWrite]);

  const setProductStatus = useCallback((productId: string, status: StockStatus) => {
    const current = productsRef.current.find((item) => item.id === productId);
    if (!current || current.status === status) return;
    const next = { ...current, status };
    setProducts((prev) => prev.map((item) => (item.id === productId ? next : item)));
    if (!isPurchasable(status)) {
      setSelectedIds((prev) => prev.filter((id) => id !== productId));
    }
    runWrite(async () => {
      await saveProduct(next);
    });
  }, [runWrite]);

  /** Mete en pantalla una pieza que el servidor ya actualizó (por una venta, reserva o cancelación). */
  const applyServerProduct = useCallback((updated: Product) => {
    setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    if (!isPurchasable(updated.status)) {
      setSelectedIds((prev) => prev.filter((id) => id !== updated.id));
    }
  }, []);

  const deleteProduct = useCallback((productId: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== productId));
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
    runWrite(() => removeProduct(productId));
  }, [runWrite]);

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
      runWrite(() => saveCategories([newCategory], [categories.length]));
      return newCategory;
    },
    [categories, runWrite]
  );

  const persistCategory = useCallback(
    (category: CategoryConfig) => {
      const order = Math.max(
        0,
        categoriesRef.current.findIndex((c) => c.id === category.id)
      );
      runWrite(() => saveCategories([category], [order]));
    },
    [runWrite]
  );

  const toggleCategoryVisibility = useCallback((categoryId: string) => {
    const current = categoriesRef.current.find((cat) => cat.id === categoryId);
    if (!current) return;
    const next = { ...current, visible: !current.visible };
    setCategories((prev) => prev.map((cat) => (cat.id === categoryId ? next : cat)));
    persistCategory(next);
  }, [persistCategory]);

  const updateCategory = useCallback((updated: CategoryConfig) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === updated.id ? updated : cat))
    );
    persistCategory(updated);
  }, [persistCategory]);

  const deleteCategory = useCallback((categoryId: string) => {
    if (categoriesRef.current.length <= 1) return;
    setCategories((prev) => prev.filter((cat) => cat.id !== categoryId));
    runWrite(() => removeCategory(categoryId));
  }, [runWrite]);

  const setAllCategoriesVisibility = useCallback((visible: boolean) => {
    const next = categoriesRef.current.map((cat) => ({ ...cat, visible }));
    setCategories(next);
    runWrite(() => saveCategories(next, next.map((_, i) => i)));
  }, [runWrite]);

  const replaceCatalog = useCallback(
    (importedProducts: Product[], importedCategories?: CategoryConfig[]) => {
      setProducts(importedProducts);
      if (Array.isArray(importedCategories) && importedCategories.length > 0) {
        setCategories(importedCategories);
      }
      setSelectedIds((prev) =>
        prev.filter((id) => importedProducts.some((p) => p.id === id))
      );
      const finalCategories =
        Array.isArray(importedCategories) && importedCategories.length > 0
          ? importedCategories
          : categoriesRef.current;
      runWrite(async () => {
        const saved = await replaceAll(importedProducts, finalCategories);
        setProducts(saved);
      });
    },
    [runWrite]
  );

  const resetToSeedCatalog = useCallback(() => {
    setProducts(SEED_PRODUCTS);
    setCategories(SEED_CATEGORIES);
    setSelectedIds([]);
    runWrite(async () => {
      await replaceAll(SEED_PRODUCTS, SEED_CATEGORIES);
    });
  }, [runWrite]);

  const updateSettings = useCallback((next: Partial<StoreSettings>) => {
    const merged = { ...settingsRef.current, ...next };
    setSettings(merged);
    runWrite(() => saveSettings(merged));
  }, [runWrite]);

  const selectedProducts = products.filter(
    (p) => selectedIds.includes(p.id) && isPurchasable(p.status)
  );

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
  };
}
