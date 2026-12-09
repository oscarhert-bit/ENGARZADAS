import {
  Camera,
  Bell,
  Check,
  ChevronDown,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  LogOut,
  MessageCircle,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { LeadsPanel } from './LeadsPanel';
import { SaleDialog } from './SaleDialog';
import { SalesPanel } from './SalesPanel';
import { FinancePanel } from './FinancePanel';
import { InstallAdminApp } from './InstallAdminApp';
import { ShareCatalogButton } from './ShareCatalogButton';
import type { LoginTarget } from '../hooks/useCatalogStore';
import { countPendingLeads, normalizeChileanMobile } from '../lib/leadsApi';
import { RESIN_CARE_DEFAULT, SILVER_CARE_DEFAULT } from '../data/seedCatalog';
import {
  CategoryConfig,
  OriginBadge,
  Product,
  ProductCategory,
  StockStatus,
  StoreSettings,
  isPurchasable,
} from '../types/catalog';
import {
  formatClp,
  formatWhatsappDisplay,
  generateNextSku,
  getCategoryMeta,
  normalizeWhatsappNumber,
} from '../utils/formatters';

interface AdminModalProps {
  isOpen: boolean;
  products: Product[];
  categories: CategoryConfig[];
  settings: StoreSettings;
  isSignedIn: boolean;
  syncError: string;
  onRequestCode: (target: LoginTarget) => Promise<string | null>;
  onVerifyCode: (target: LoginTarget, code: string) => Promise<string | null>;
  onSignOut: () => Promise<void>;
  onAddProduct: (product: Omit<Product, 'id' | 'createdAt'>) => void;
  onUpdateProduct: (product: Product) => void;
  onToggleAvailability: (id: string) => void;
  onSetStatus: (id: string, status: StockStatus) => void;
  /** Pieza ya actualizada por el servidor (venta, reserva o cancelación). */
  onProductChanged: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onAddCategory: (input: {
    label: string;
    codePrefix?: string;
    isHandmade?: boolean;
    visible?: boolean;
  }) => CategoryConfig;
  onUpdateCategory: (category: CategoryConfig) => void;
  onToggleCategoryVisibility: (id: string) => void;
  onDeleteCategory: (id: string) => void;
  onSetAllCategoriesVisibility: (visible: boolean) => void;
  onReplaceCatalog: (products: Product[], categories?: CategoryConfig[]) => void;
  onResetSeed: () => void;
  onUpdateSettings: (next: Partial<StoreSettings>) => void;
  onClose: () => void;
}

type AdminTab = 'list' | 'editor' | 'categories' | 'sales' | 'finance' | 'leads' | 'settings';

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido'));
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function AdminModal({
  isOpen,
  products,
  categories,
  settings,
  isSignedIn,
  syncError,
  onRequestCode,
  onVerifyCode,
  onSignOut,
  onAddProduct,
  onUpdateProduct,
  onToggleAvailability,
  onSetStatus,
  onProductChanged,
  onDeleteProduct,
  onAddCategory,
  onUpdateCategory,
  onToggleCategoryVisibility,
  onDeleteCategory,
  onSetAllCategoriesVisibility,
  onReplaceCatalog,
  onResetSeed,
  onUpdateSettings,
  onClose,
}: AdminModalProps) {
  const unlocked = isSignedIn;
  const whatsappLogin = import.meta.env.VITE_WHATSAPP_LOGIN === 'true';
  const [loginMode, setLoginMode] = useState<'email' | 'whatsapp'>(
    whatsappLogin ? 'whatsapp' : 'email'
  );
  const [loginStep, setLoginStep] = useState<'ask' | 'code'>('ask');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('list');
  const [pendingLeads, setPendingLeads] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<ProductCategory>(
    categories[0]?.id || 'collares-plata'
  );
  const [sku, setSku] = useState('EG-C03');
  const [name, setName] = useState('');
  const [priceClp, setPriceClp] = useState('');
  const [status, setStatus] = useState<StockStatus>('Disponible');
  const [stockInput, setStockInput] = useState('');
  const [saleTarget, setSaleTarget] = useState<{
    product: Product;
    status: 'Reservado' | 'Vendido';
  } | null>(null);
  const [origin, setOrigin] = useState<OriginBadge>('Selección Engarzadas');
  const [featured, setFeatured] = useState(false);
  const [description, setDescription] = useState('');
  const [material, setMaterial] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [careText, setCareText] = useState(SILVER_CARE_DEFAULT.join('\n'));
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  // Inline quick category creator
  const [inlineNewCatOpen, setInlineNewCatOpen] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatPrefix, setNewCatPrefix] = useState('EG-');
  const [newCatHandmade, setNewCatHandmade] = useState(false);
  const [newCatVisible, setNewCatVisible] = useState(true);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatLabel, setEditingCatLabel] = useState('');

  // Settings form state
  const [waInput, setWaInput] = useState(settings.whatsappPhone);
  const [igInput, setIgInput] = useState(settings.instagramHandle);
  const [tkInput, setTkInput] = useState(settings.tiktokHandle);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWaInput(settings.whatsappPhone);
    setIgInput(settings.instagramHandle);
    setTkInput(settings.tiktokHandle);
  }, [settings]);

  useEffect(() => {
    if (!isOpen) {
      setAuthError('');
      setFeedback('');
      setConfirmDeleteId(null);
      setConfirmResetSeed(false);
      setInlineNewCatOpen(false);
      setEditingCatId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isSignedIn) return;
    void countPendingLeads().then(setPendingLeads);
  }, [isOpen, isSignedIn]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const buildTarget = (): LoginTarget | null => {
    if (loginMode === 'email') {
      const email = emailInput.trim().toLowerCase();
      return /^\S+@\S+\.\S+$/.test(email) ? { email } : null;
    }
    const n = normalizeChileanMobile(phoneInput);
    return n ? { phone: `+${n}` } : null;
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const target = buildTarget();
    if (!target) {
      setAuthError(
        loginMode === 'email'
          ? 'Escribe tu correo completo.'
          : 'Escribe tu celular, por ejemplo 9 1234 5678.'
      );
      return;
    }
    setAuthBusy(true);
    if (loginStep === 'ask') {
      const error = await onRequestCode(target);
      setAuthBusy(false);
      if (error) {
        setAuthError(error);
        return;
      }
      setAuthError('');
      setCodeInput('');
      setLoginStep('code');
      return;
    }
    const code = codeInput.replace(/\D/g, '');
    if (code.length < 6) {
      setAuthBusy(false);
      setAuthError('Escribe el código de 6 números que te llegó.');
      return;
    }
    const error = await onVerifyCode(target, code);
    setAuthBusy(false);
    if (error) {
      setAuthError(error);
      return;
    }
    setAuthError('');
    setCodeInput('');
    setLoginStep('ask');
  };

  const backToAsk = () => {
    setLoginStep('ask');
    setCodeInput('');
    setAuthError('');
  };

  const handleLogout = async () => {
    await onSignOut();
    setEmailInput('');
    setPhoneInput('');
    setCodeInput('');
    setLoginStep('ask');
  };

  /** Cambia las unidades de una pieza. En 0 queda «Vendido»; si vuelve a haber, «Disponible». */
  const changeStock = (item: Product, next: number) => {
    const n = Math.max(0, next);
    let nextStatus = item.status;
    if (n === 0 && isPurchasable(item.status)) nextStatus = 'Vendido';
    if (n > 0 && (item.status === 'Vendido' || item.status === 'Agotado')) nextStatus = 'Disponible';
    onUpdateProduct({ ...item, stock: n, status: nextStatus });
  };

  const startNewProduct = () => {
    const defaultCat = categories[0]?.id || 'collares-plata';
    const meta = getCategoryMeta(defaultCat, categories);
    setEditingId(null);
    setCategory(defaultCat);
    setSku(generateNextSku(defaultCat, products, categories));
    setName('');
    setPriceClp('');
    setStatus('Disponible');
    setStockInput('1');
    setOrigin(meta.defaultOrigin);
    setFeatured(false);
    setDescription('');
    setMaterial('');
    setDimensions('');
    setCareText(
      (meta.isHandmade ? RESIN_CARE_DEFAULT : SILVER_CARE_DEFAULT).join('\n')
    );
    setImages([]);
    setImageUrlInput('');
    setShowOptionalDetails(false);
    setInlineNewCatOpen(false);
    setActiveTab('editor');
  };

  const startEditProduct = (product: Product) => {
    setEditingId(product.id);
    setCategory(product.category);
    setSku(product.sku);
    setName(product.name);
    setPriceClp(String(product.priceClp));
    setStatus(product.status);
    setStockInput(product.stock == null ? '' : String(product.stock));
    setOrigin(product.origin);
    setFeatured(product.featured);
    setDescription(product.description);
    setMaterial(product.material);
    setDimensions(product.dimensions);
    setCareText(product.careInstructions.join('\n'));
    setImages(product.images);
    setImageUrlInput('');
    setShowOptionalDetails(false);
    setInlineNewCatOpen(false);
    setActiveTab('editor');
  };

  const handleCategoryChange = (nextCategory: ProductCategory) => {
    setCategory(nextCategory);
    const meta = getCategoryMeta(nextCategory, categories);
    if (!editingId) {
      setSku(generateNextSku(nextCategory, products, categories));
      setOrigin(meta.defaultOrigin);
      setCareText(
        (meta.isHandmade ? RESIN_CARE_DEFAULT : SILVER_CARE_DEFAULT).join('\n')
      );
    }
  };

  const handleCreateCategory = (selectInEditor: boolean, e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!newCatLabel.trim()) {
      showToast('Escribe un nombre para la categoría.');
      return;
    }
    const created = onAddCategory({
      label: newCatLabel,
      codePrefix: newCatPrefix,
      isHandmade: newCatHandmade,
      visible: newCatVisible,
    });
    if (selectInEditor) {
      setCategory(created.id);
      if (!editingId) {
        setSku(generateNextSku(created.id, products, [...categories, created]));
        setOrigin(created.defaultOrigin);
        setCareText(
          (created.isHandmade ? RESIN_CARE_DEFAULT : SILVER_CARE_DEFAULT).join(
            '\n'
          )
        );
      }
      setInlineNewCatOpen(false);
    }
    setNewCatLabel('');
    setNewCatPrefix('EG-');
    setNewCatHandmade(false);
    setNewCatVisible(true);
    showToast(`Categoría "${created.label}" creada`);
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput('');
  };

  const handleLocalImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const compressedList = await Promise.all(
        Array.from(files).slice(0, 4).map(compressImageFile)
      );
      setImages((prev) => [...prev, ...compressedList]);
      showToast('Foto lista');
    } catch {
      showToast('No se pudo procesar la foto');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProduct = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !priceClp.trim()) {
      showToast('Escribe el nombre y el precio del producto.');
      return;
    }

    const parsedPrice = Math.max(
      0,
      Number.parseInt(priceClp.replace(/\D/g, ''), 10) || 0
    );
    const careList = careText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: Omit<Product, 'id' | 'createdAt'> = {
      sku: (sku.trim() || generateNextSku(category, products, categories)).toUpperCase(),
      name: name.trim(),
      category,
      priceClp: parsedPrice,
      status,
      stock: stockInput.trim() === '' ? null : Math.max(0, Number.parseInt(stockInput.replace(/\D/g, ''), 10) || 0),
      origin,
      featured,
      description:
        description.trim() ||
        'Detalle seleccionado de Engarzadas, listo para regalar.',
      occasion: 'Para ti o alguien especial.',
      material: material.trim() || 'Según ficha Engarzadas.',
      dimensions: dimensions.trim() || 'Medida estándar.',
      careInstructions:
        careList.length > 0
          ? careList
          : origin === 'Hecho a mano'
            ? RESIN_CARE_DEFAULT
            : SILVER_CARE_DEFAULT,
      images:
        images.length > 0 ? images : ['/assets/brand/prod_empaque.jpg'],
    };

    if (editingId) {
      const existing = products.find((p) => p.id === editingId);
      onUpdateProduct({
        ...(existing || { id: editingId, createdAt: new Date().toISOString() }),
        ...payload,
      });
      showToast(`Actualizado: ${payload.name}`);
    } else {
      onAddProduct(payload);
      showToast(`Publicado: ${payload.name}`);
    }

    setActiveTab('list');
  };

  const handleExportJson = () => {
    const data = {
      brand: 'Engarzadas',
      exportedAt: new Date().toISOString(),
      categories,
      products,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `engarzadas-catalogo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Catálogo exportado en JSON');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.products;
      const cats = Array.isArray(parsed?.categories)
        ? parsed.categories
        : undefined;
      if (
        !Array.isArray(list) ||
        list.length === 0 ||
        !list.every(
          (item) =>
            item && typeof item.name === 'string' && typeof item.sku === 'string'
        )
      ) {
        showToast('El archivo JSON no tiene un formato válido.');
        return;
      }
      onReplaceCatalog(list, cats);
      showToast(`Catálogo importado (${list.length} piezas)`);
    } catch {
      showToast('No se pudo leer el archivo JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      whatsappPhone: waInput.trim() || settings.whatsappPhone,
      instagramHandle: igInput.trim() || settings.instagramHandle,
      tiktokHandle: tkInput.trim() || settings.tiktokHandle,
    });
    showToast('Datos de contacto actualizados');
  };

  const selectedCategoryMeta = getCategoryMeta(category, categories);
  const visibleCount = categories.filter((c) => c.visible).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#593C68]/50 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl border border-[#E8DDF0] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-5 py-4 bg-[#F2EAF3] border-b border-[#E8DDF0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className="w-5 h-5 text-[#593C68]"
              strokeWidth={1.5}
            />
            <h2
              id="admin-modal-title"
              className="font-display text-xl sm:text-2xl font-semibold text-[#593C68]"
            >
              Cargar Inventario
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {unlocked && <ShareCatalogButton />}
            {unlocked && (
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#E8DDF0] text-xs font-medium text-[#79538C] hover:text-[#593C68]"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Salir</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="w-9 h-9 rounded-full bg-white border border-[#E8DDF0] text-[#593C68] hover:bg-[#E8DDF0]/50 flex items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <InstallAdminApp />

        {/* Acceso de la administradora: código por WhatsApp o correo, sin contraseña */}
        {!unlocked ? (
          <div className="p-6 sm:p-8 max-w-md mx-auto w-full space-y-4">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="text-center space-y-1">
                <p className="font-display text-2xl font-semibold text-[#593C68]">
                  Ingreso de administradora
                </p>
                <p className="text-xs sm:text-sm text-[#79538C]">
                  Solo para cargar y editar productos. Si eres cliente, no
                  necesitas entrar aquí.
                </p>
              </div>

              {whatsappLogin && loginStep === 'ask' && (
                <div className="flex gap-1.5 justify-center">
                  {(['whatsapp', 'email'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setLoginMode(m);
                        setAuthError('');
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                        loginMode === m
                          ? 'bg-[#593C68] text-white'
                          : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                      }`}
                    >
                      {m === 'whatsapp' ? 'WhatsApp' : 'Correo'}
                    </button>
                  ))}
                </div>
              )}

              {loginStep === 'ask' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-login-input"
                    className="block text-xs font-semibold text-[#593C68]"
                  >
                    {loginMode === 'email' ? 'Tu correo' : 'Tu celular'}
                  </label>
                  {loginMode === 'email' ? (
                    <input
                      id="admin-login-input"
                      type="email"
                      autoComplete="email"
                      autoFocus
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] focus:outline-none focus:bg-white focus:border-[#593C68]"
                    />
                  ) : (
                    <input
                      id="admin-login-input"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      autoFocus
                      placeholder="9 1234 5678"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68] focus:outline-none focus:bg-white focus:border-[#593C68]"
                    />
                  )}
                  <p className="text-xs text-[#79538C]">
                    Te enviaremos un código de 6 números{' '}
                    {loginMode === 'email' ? 'a tu correo' : 'por WhatsApp'}.
                    No necesitas contraseña.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-code-input"
                    className="block text-xs font-semibold text-[#593C68]"
                  >
                    Código que te llegó
                  </label>
                  <input
                    id="admin-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={8}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full h-12 px-4 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-lg tracking-[0.4em] text-center text-[#593C68] focus:outline-none focus:bg-white focus:border-[#593C68]"
                  />
                  <p className="text-xs text-[#79538C]">
                    Lo enviamos {loginMode === 'email' ? 'a tu correo (revisa también spam)' : 'a tu WhatsApp'}.{' '}
                    <button
                      type="button"
                      onClick={backToAsk}
                      className="underline font-semibold"
                    >
                      Cambiar o reenviar
                    </button>
                  </p>
                </div>
              )}

              {authError && (
                <p className="text-xs text-rose-700 font-medium">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {authBusy
                  ? 'Un momento…'
                  : loginStep === 'ask'
                    ? 'Enviarme el código'
                    : 'Entrar'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            {syncError && (
              <p className="px-5 py-2 text-xs font-medium text-rose-700 bg-rose-50 border-b border-rose-100">
                {syncError}
              </p>
            )}
            <div className="px-5 pt-3 pb-2 border-b border-[#E8DDF0] flex flex-wrap items-center justify-between gap-2 bg-white">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'list'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  Productos ({products.length})
                </button>
                <button
                  type="button"
                  onClick={startNewProduct}
                  className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'editor'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{editingId ? 'Editando' : 'Subir producto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('categories')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'categories'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  {settings.showCategoryFilters && visibleCount > 0 ? (
                    <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                  )}
                  <span>
                    Categorías ({visibleCount}/{categories.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sales')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'sales'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Ventas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('finance')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'finance'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Finanzas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('leads')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'leads'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Interesadas{pendingLeads > 0 ? ` (${pendingLeads})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
                    activeTab === 'settings'
                      ? 'bg-[#593C68] text-white'
                      : 'bg-[#F2EAF3] text-[#593C68] hover:bg-[#E8DDF0]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Redes y Respaldo</span>
                </button>
              </div>

              {feedback && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#593C68] bg-[#E8DDF0] px-3 py-1 rounded-full">
                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{feedback}</span>
                </span>
              )}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-5">
              {activeTab === 'list' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F2EAF3]/70 border border-[#E8DDF0]">
                    <div className="text-xs text-[#593C68]">
                      <span className="font-semibold">
                        Categorías en tienda:
                      </span>{' '}
                      {settings.showCategoryFilters && visibleCount > 0
                        ? `Mostrando ${visibleCount} de ${categories.length}`
                        : 'Ocultas para el cliente'}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            showCategoryFilters: !settings.showCategoryFilters,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#C6A8D8] text-xs font-medium text-[#593C68] hover:bg-[#E8DDF0]/50"
                      >
                        {settings.showCategoryFilters ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Ocultar categorías</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Mostrar categorías</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={startNewProduct}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#593C68] text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Subir producto</span>
                      </button>
                    </div>
                  </div>

                  {products.map((item) => {
                    const isAvailable = item.status !== 'Agotado';
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={item.images[0]}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover bg-[#E8DDF0] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-[#79538C] font-medium tabular-nums">
                              <span>{item.sku}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {getCategoryMeta(item.category, categories).label}
                              </span>
                            </div>
                            <p className="font-display text-lg font-semibold text-[#593C68] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs font-semibold text-[#593C68] tabular-nums">
                              {formatClp(item.priceClp)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 justify-end flex-wrap">
                          <div
                            className="inline-flex items-center rounded-full border border-[#E8DDF0] bg-white text-[#593C68]"
                            role="group"
                            aria-label={`Unidades en stock de ${item.name}`}
                          >
                            <button
                              type="button"
                              disabled={item.stock == null || item.stock <= 0}
                              onClick={() => changeStock(item, (item.stock ?? 0) - 1)}
                              className="w-8 h-9 text-base font-semibold disabled:opacity-30"
                              aria-label="Una unidad menos"
                            >
                              −
                            </button>
                            <span className="min-w-[3.2rem] text-center text-xs font-semibold tabular-nums">
                              {item.stock == null ? 'Stock —' : `Stock ${item.stock}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeStock(item, (item.stock ?? 0) + 1)}
                              className="w-8 h-9 text-base font-semibold"
                              aria-label="Una unidad más"
                            >
                              +
                            </button>
                          </div>

                          <select
                            aria-label={`Estado de ${item.name}`}
                            value={item.status === 'Agotado' ? 'Disponible' : item.status}
                            disabled={item.status === 'Agotado'}
                            onChange={(e) => {
                              const next = e.target.value as StockStatus;
                              if (next === 'Reservado' || next === 'Vendido') {
                                // Se abre la ficha para anotar a quién; el estado cambia al guardar.
                                setSaleTarget({ product: item, status: next });
                                return;
                              }
                              onSetStatus(item.id, next);
                              showToast(`Marcada como ${next.toLowerCase()}`);
                            }}
                            className={`h-9 px-2.5 rounded-full border text-xs font-semibold disabled:opacity-40 ${
                              item.status === 'Vendido'
                                ? 'bg-[#593C68] text-white border-[#593C68]'
                                : item.status === 'Reservado'
                                  ? 'bg-[#E8DDF0] text-[#593C68] border-[#79538C]'
                                  : 'bg-white text-[#593C68] border-[#E8DDF0]'
                            }`}
                          >
                            <option value="Disponible">Disponible</option>
                            <option value="Pocas unidades">Pocas unidades</option>
                            <option value="Reservado">Reservado</option>
                            <option value="Vendido">Vendido</option>
                          </select>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={isAvailable}
                            onClick={() => onToggleAvailability(item.id)}
                            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white border border-[#E8DDF0] text-xs font-medium text-[#593C68] hover:border-[#79538C]"
                          >
                            <span
                              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                                isAvailable ? 'bg-[#593C68]' : 'bg-[#C6A8D8]/70'
                              }`}
                            >
                              <span
                                className={`inline-block h-3 w-3 rounded-full bg-white transition-transform ${
                                  isAvailable
                                    ? 'translate-x-3.5'
                                    : 'translate-x-0.5'
                                }`}
                              />
                            </span>
                            <span>{isAvailable ? 'Visible' : 'Oculto'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => startEditProduct(item)}
                            aria-label={`Editar ${item.name}`}
                            className="w-9 h-9 rounded-full bg-white border border-[#E8DDF0] text-[#593C68] hover:bg-[#E8DDF0]/50 flex items-center justify-center"
                          >
                            <Edit3 className="w-4 h-4" strokeWidth={1.5} />
                          </button>

                          {confirmDeleteId === item.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProduct(item.id);
                                setConfirmDeleteId(null);
                                showToast('Pieza eliminada');
                              }}
                              className="px-3 py-1.5 rounded-full bg-rose-700 text-white text-xs font-semibold"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Eliminar ${item.name}`}
                              className="w-9 h-9 rounded-full bg-white border border-[#E8DDF0] text-[#79538C] hover:text-rose-700 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'editor' && (
                <form onSubmit={handleSaveProduct} className="space-y-4">
                  {/* Step 1: Big Friendly Photo Picker */}
                  <div className="rounded-2xl border-2 border-dashed border-[#C6A8D8] p-4 bg-[#F2EAF3]/40 text-center space-y-3">
                    <label className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors shadow-sm">
                      <Camera className="w-4 h-4" strokeWidth={1.75} />
                      <span>Tocar aquí para subir foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleLocalImageUpload}
                        className="sr-only"
                      />
                    </label>

                    {images.length > 0 && (
                      <div className="flex items-center justify-center gap-2.5 overflow-x-auto pt-1">
                        {images.map((src, idx) => (
                          <div
                            key={`${idx}-${src.slice(0, 20)}`}
                            className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#C6A8D8] shrink-0 bg-white"
                          >
                            <img
                              src={src}
                              alt={`Foto ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setImages((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              aria-label="Quitar foto"
                              className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#593C68]/85 text-white flex items-center justify-center"
                            >
                              <X className="w-3 h-3" strokeWidth={2} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2 max-w-md mx-auto">
                      <input
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder="O pega un enlace de foto (https://...)"
                        className="flex-1 h-9 px-3 rounded-full bg-white border border-[#E8DDF0] text-xs text-[#593C68]"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        className="px-3.5 h-9 rounded-full bg-white border border-[#C6A8D8] text-[#593C68] text-xs font-medium"
                      >
                        Agregar
                      </button>
                    </div>
                  </div>

                  {/* Step 2 & 3: Name & Price (Super Simple) */}
                  <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#593C68] mb-1">
                        Nombre del producto
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej. Collar Amatista"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#593C68] mb-1">
                        Precio ($ CLP)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        required
                        value={priceClp}
                        onChange={(e) => setPriceClp(e.target.value)}
                        placeholder="19990"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm font-semibold text-[#593C68] tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="product-stock"
                        className="block text-xs font-semibold text-[#593C68] mb-1"
                      >
                        Unidades en stock
                      </label>
                      <select
                        id="product-stock"
                        value={
                          stockInput === '' || /^([0-9]|10)$/.test(stockInput) ? stockInput : 'otra'
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'otra') {
                            setStockInput('11');
                            return;
                          }
                          setStockInput(v);
                          if (v === '') return;
                          const n = Number.parseInt(v, 10);
                          // En 0 la pieza queda «Vendido»; si vuelve a haber, «Disponible».
                          if (n === 0 && isPurchasable(status)) setStatus('Vendido');
                          if (n > 0 && (status === 'Vendido' || status === 'Agotado'))
                            setStatus('Disponible');
                        }}
                        className="w-full h-11 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm font-semibold text-[#593C68] tabular-nums"
                      >
                        <option value="">Sin dato (no se muestra)</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <option key={n} value={String(n)}>
                            {n} {n === 1 ? 'unidad' : 'unidades'}
                          </option>
                        ))}
                        <option value="otra">Más de 10…</option>
                        <option value="0">0 (sin unidades)</option>
                      </select>
                      {stockInput !== '' && !/^([0-9]|10)$/.test(stockInput) && (
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label="Cantidad de unidades"
                          value={stockInput}
                          onChange={(e) => setStockInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          className="mt-1.5 w-full h-11 px-3.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm font-semibold text-[#593C68] tabular-nums"
                        />
                      )}
                      <p className="mt-1 text-[11px] text-[#79538C]">
                        El cliente verá cuántas quedan. «Sin dato» = no se muestra.
                      </p>
                    </div>
                  </div>

                  {/* Category Selector + Quick Show/Hide + Create */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-[#593C68]">
                        Categoría
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onToggleCategoryVisibility(selectedCategoryMeta.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#79538C] hover:text-[#593C68]"
                        >
                          {selectedCategoryMeta.visible ? (
                            <>
                              <Eye className="w-3 h-3" strokeWidth={1.75} />
                              <span>Visible en tienda</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" strokeWidth={1.75} />
                              <span>Oculta en tienda</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInlineNewCatOpen((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#593C68] hover:text-[#79538C]"
                        >
                          <FolderPlus className="w-3 h-3" strokeWidth={1.75} />
                          <span>+ Crear categoría</span>
                        </button>
                      </div>
                    </div>

                    <select
                      value={category}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-sm text-[#593C68]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} {c.visible ? '' : '(Oculta)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {inlineNewCatOpen && (
                    <div className="rounded-2xl border border-[#C6A8D8] bg-[#F2EAF3]/70 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#593C68]">
                          Nueva categoría
                        </span>
                        <button
                          type="button"
                          onClick={() => setInlineNewCatOpen(false)}
                          className="text-xs text-[#79538C]"
                        >
                          Cerrar
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={newCatLabel}
                          onChange={(e) => setNewCatLabel(e.target.value)}
                          placeholder="Ej. Aros de Plata"
                          className="sm:col-span-2 h-9 px-3 rounded-xl bg-white border border-[#E8DDF0] text-xs text-[#593C68]"
                        />
                        <input
                          type="text"
                          value={newCatPrefix}
                          onChange={(e) => setNewCatPrefix(e.target.value)}
                          placeholder="Prefijo (EG-A)"
                          className="h-9 px-3 rounded-xl bg-white border border-[#E8DDF0] text-xs text-[#593C68] tabular-nums"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-4 text-xs text-[#593C68]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newCatHandmade}
                              onChange={(e) =>
                                setNewCatHandmade(e.target.checked)
                              }
                            />
                            <span>Hecho a mano</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newCatVisible}
                              onChange={(e) =>
                                setNewCatVisible(e.target.checked)
                              }
                            />
                            <span>Mostrar en tienda</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCreateCategory(true)}
                          className="px-4 py-1.5 rounded-full bg-[#593C68] text-white text-xs font-semibold"
                        >
                          Crear y usar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Optional extra details collapsed so loading a product is effortless */}
                  <div className="border border-[#E8DDF0] rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowOptionalDetails((prev) => !prev)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#F2EAF3]/60 text-xs font-semibold text-[#593C68]"
                    >
                      <span>Detalles opcionales (código, stock, medidas)</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          showOptionalDetails ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>

                    {showOptionalDetails && (
                      <div className="p-3.5 space-y-3 bg-white">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#593C68] mb-1">
                              Código SKU
                            </label>
                            <input
                              type="text"
                              value={sku}
                              onChange={(e) => setSku(e.target.value)}
                              className="w-full h-9 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#593C68] mb-1">
                              Estado
                            </label>
                            <select
                              value={status}
                              onChange={(e) =>
                                setStatus(e.target.value as StockStatus)
                              }
                              className="w-full h-9 px-2.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                            >
                              <option value="Disponible">Disponible</option>
                              <option value="Pocas unidades">
                                Pocas unidades
                              </option>
                              <option value="Reservado">Reservado</option>
                              <option value="Vendido">Vendido</option>
                              <option value="Agotado">
                                Sin stock (oculto)
                              </option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#593C68] mb-1">
                              Etiqueta
                            </label>
                            <select
                              value={origin}
                              onChange={(e) =>
                                setOrigin(e.target.value as OriginBadge)
                              }
                              className="w-full h-9 px-2.5 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                            >
                              <option value="Selección Engarzadas">
                                Selección Engarzadas
                              </option>
                              <option value="Hecho a mano">Hecho a mano</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={material}
                            onChange={(e) => setMaterial(e.target.value)}
                            placeholder="Material (opcional)"
                            className="h-9 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                          />
                          <input
                            type="text"
                            value={dimensions}
                            onChange={(e) => setDimensions(e.target.value)}
                            placeholder="Medidas (opcional)"
                            className="h-9 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                          />
                        </div>

                        <input
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Descripción corta (opcional)"
                          className="w-full h-9 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                        />

                        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#593C68] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={featured}
                            onChange={(e) => setFeatured(e.target.checked)}
                            className="rounded border-[#C6A8D8] text-[#593C68]"
                          />
                          <span>Mostrar primero (destacado)</span>
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('list')}
                      className="px-4 py-2.5 rounded-full border border-[#E8DDF0] text-xs font-medium text-[#593C68]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-sm font-semibold transition-colors"
                    >
                      {editingId ? 'Guardar cambios' : 'Publicar producto'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'categories' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#E8DDF0]/50 border border-[#C6A8D8]/50">
                    <div>
                      <p className="text-sm font-semibold text-[#593C68]">
                        Mostrar categorías al cliente
                      </p>
                      <p className="text-xs text-[#79538C]">
                        Si la apagas, el cliente ve todas las piezas juntas sin
                        botones arriba.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.showCategoryFilters}
                      onClick={() =>
                        onUpdateSettings({
                          showCategoryFilters: !settings.showCategoryFilters,
                        })
                      }
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#C6A8D8] text-xs font-semibold text-[#593C68]"
                    >
                      <span
                        className={`relative inline-flex h-4.5 w-8 items-center rounded-full transition-colors ${
                          settings.showCategoryFilters
                            ? 'bg-[#593C68]'
                            : 'bg-[#C6A8D8]/70'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                            settings.showCategoryFilters
                              ? 'translate-x-4'
                              : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span>
                        {settings.showCategoryFilters ? 'Activas' : 'Ocultas'}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#593C68]">
                      Categorías
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSetAllCategoriesVisibility(false);
                          showToast('Todas las categorías ocultas');
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs font-medium text-[#593C68]"
                      >
                        Ocultar todas
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSetAllCategoriesVisibility(true);
                          onUpdateSettings({ showCategoryFilters: true });
                          showToast('Todas las categorías visibles');
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-xs font-medium text-[#593C68]"
                      >
                        Mostrar todas
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {categories.map((cat) => {
                      const count = products.filter(
                        (p) => p.category === cat.id
                      ).length;
                      const isEditingThis = editingCatId === cat.id;

                      return (
                        <div
                          key={cat.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/30"
                        >
                          <div className="min-w-0 flex-1">
                            {isEditingThis ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editingCatLabel}
                                  onChange={(e) =>
                                    setEditingCatLabel(e.target.value)
                                  }
                                  className="h-8 px-2.5 rounded-lg bg-white border border-[#C6A8D8] text-xs text-[#593C68]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingCatLabel.trim()) {
                                      onUpdateCategory({
                                        ...cat,
                                        label: editingCatLabel.trim(),
                                      });
                                      showToast('Categoría actualizada');
                                    }
                                    setEditingCatId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#593C68] text-white text-xs font-semibold"
                                >
                                  Guardar
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="font-medium text-sm text-[#593C68]">
                                  {cat.label}
                                </p>
                                <p className="text-[11px] text-[#79538C] tabular-nums">
                                  {count}{' '}
                                  {count === 1 ? 'producto' : 'productos'}
                                </p>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleCategoryVisibility(cat.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                                cat.visible
                                  ? 'bg-white border-[#C6A8D8] text-[#593C68]'
                                  : 'bg-[#F2EAF3] border-[#E8DDF0] text-[#79538C]'
                              }`}
                            >
                              {cat.visible ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>Visible</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>Oculta</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatLabel(cat.label);
                              }}
                              aria-label={`Renombrar ${cat.label}`}
                              className="w-8 h-8 rounded-full bg-white border border-[#E8DDF0] text-[#593C68] flex items-center justify-center"
                            >
                              <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>

                            {categories.length > 1 && count === 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCategory(cat.id);
                                  showToast('Categoría eliminada');
                                }}
                                aria-label={`Eliminar ${cat.label}`}
                                className="w-8 h-8 rounded-full bg-white border border-[#E8DDF0] text-[#79538C] hover:text-rose-700 flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => handleCreateCategory(false, e)}
                    className="rounded-2xl border border-[#E8DDF0] p-4 space-y-3 bg-white"
                  >
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#79538C]">
                      Crear nueva categoría
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newCatLabel}
                        onChange={(e) => setNewCatLabel(e.target.value)}
                        placeholder="Nombre (ej. Aros de Plata)"
                        className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                      />
                      <input
                        type="text"
                        value={newCatPrefix}
                        onChange={(e) => setNewCatPrefix(e.target.value)}
                        placeholder="Prefijo (EG-A)"
                        className="h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68] tabular-nums"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-4 text-xs text-[#593C68]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newCatHandmade}
                            onChange={(e) => setNewCatHandmade(e.target.checked)}
                          />
                          <span>Hecho a mano (resina)</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newCatVisible}
                            onChange={(e) => setNewCatVisible(e.target.checked)}
                          />
                          <span>Mostrar al cliente</span>
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Crear categoría</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {activeTab === 'sales' && (
                <SalesPanel
                  products={products}
                  onSetStock={(item, n) => {
                    changeStock(item, n);
                    showToast(`${item.sku}: ${n} ${n === 1 ? 'unidad' : 'unidades'}`);
                  }}
                  onProductChanged={onProductChanged} onToast={showToast} />
              )}

              {activeTab === 'finance' && (
                <FinancePanel products={products} onToast={showToast} />
              )}

              {activeTab === 'leads' && (
                <LeadsPanel onPendingChange={setPendingLeads} />
              )}

              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveSettings}
                    className="rounded-2xl border border-[#E8DDF0] p-4 sm:p-5 space-y-3.5"
                  >
                    <h3 className="font-display text-xl font-semibold text-[#593C68]">
                      Canales de la tienda
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#593C68] mb-1">
                          WhatsApp de la tienda
                        </label>
                        <input
                          type="text"
                          value={waInput}
                          onChange={(e) => setWaInput(e.target.value)}
                          placeholder="+56999272083"
                          className="w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#593C68] mb-1">
                          Instagram
                        </label>
                        <input
                          type="text"
                          value={igInput}
                          onChange={(e) => setIgInput(e.target.value)}
                          placeholder="@engarzadas.cl"
                          className="w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#593C68] mb-1">
                          TikTok
                        </label>
                        <input
                          type="text"
                          value={tkInput}
                          onChange={(e) => setTkInput(e.target.value)}
                          placeholder="@engarzadas.cl"
                          className="w-full h-10 px-3 rounded-xl bg-[#F2EAF3] border border-[#E8DDF0] text-xs text-[#593C68]"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold transition-colors"
                    >
                      Guardar cambios
                    </button>
                  </form>

                  <div className="rounded-2xl border border-[#E8DDF0] p-4 sm:p-5 space-y-3">
                    <h3 className="font-display text-xl font-semibold text-[#593C68]">
                      Respaldo del catálogo (JSON)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#593C68] hover:bg-[#79538C] text-white text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Exportar JSON</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => importInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F2EAF3] hover:bg-[#E8DDF0] text-[#593C68] text-xs font-semibold border border-[#C6A8D8]/60 transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Importar JSON</span>
                      </button>
                      <input
                        ref={importInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportJson}
                        className="sr-only"
                      />

                      {confirmResetSeed ? (
                        <button
                          type="button"
                          onClick={() => {
                            onResetSeed();
                            setConfirmResetSeed(false);
                            showToast('Catálogo inicial restaurado');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-700 text-white text-xs font-semibold"
                        >
                          <span>Confirmar restauración</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmResetSeed(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[#79538C] hover:text-[#593C68] text-xs font-medium"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Restaurar ejemplo inicial</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {saleTarget && (
        <SaleDialog
          product={saleTarget.product}
          initialStatus={saleTarget.status}
          onClose={() => setSaleTarget(null)}
          onDone={(updated, message) => {
            onProductChanged(updated);
            setSaleTarget(null);
            showToast(message);
          }}
        />
      )}
    </div>
  );
}
