import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Clock,
  Flame,
  Instagram,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  DAY_ORDER,
  type Addon,
  type CartItem,
  type CustomerReview,
  type Neighborhood,
  type Product,
  type ProductCategory,
  type SelectedAddon,
  type StoreSettings,
} from './types/index.ts';
import {
  CATEGORY_SUBTITLES,
  DEFAULT_STORE_SETTINGS,
  IMAGES,
  INITIAL_PRODUCTS,
} from './data/catalog.ts';
import { auth } from './lib/firebase.ts';
import {
  checkIsAdminUser,
  fetchApprovedReviews,
  subscribeAddons,
  subscribeNeighborhoods,
  subscribeProducts,
  subscribeStoreSettings,
} from './lib/firestore-service.ts';
import {
  buildGeneralWhatsAppUrl,
  formatBRL,
  getEffectivePrice,
  getOpenStatus,
  isValidSafeHref,
} from './lib/format.ts';
import { BrandMark, ProductMedia } from './components/BrandMark.tsx';
import { Navbar } from './components/Navbar.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { ReviewsSection } from './components/ReviewsSection.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';

const CART_STORAGE_KEY = 'o_porao_cart_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.cartKey === 'string' &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.unitPrice === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0,
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<'store' | 'admin'>('store');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  // Storefront data from Firestore (with official fallback catalog until seeded)
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [hasDbProducts, setHasDbProducts] = useState(false);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);

  // Cart state persisted in localStorage
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Menu navigation state
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'todos'>(
    'todos',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsAdmin(false);
        setCheckingAdmin(false);
        return;
      }
      setCheckingAdmin(true);
      try {
        const ok = await checkIsAdminUser(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified,
        );
        setIsAdmin(ok);
      } catch {
        setIsAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    });
    return unsub;
  }, []);

  // Live Firestore subscriptions for storefront catalog
  useEffect(() => {
    const unsubSettings = subscribeStoreSettings((s) => setSettings(s));
    const unsubProducts = subscribeProducts((list, exists) => {
      setProducts(list);
      setHasDbProducts(exists);
    });
    const unsubAddons = subscribeAddons(setAddons);
    const unsubNeighborhoods = subscribeNeighborhoods(setNeighborhoods);

    fetchApprovedReviews().then(setReviews);

    return () => {
      unsubSettings();
      unsubProducts();
      unsubAddons();
      unsubNeighborhoods();
    };
  }, []);

  // Persist cart in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const handleAddToCart = ({
    product,
    quantity,
    notes,
    addons: chosenAddons,
  }: {
    product: Product;
    quantity: number;
    notes: string;
    addons: SelectedAddon[];
  }) => {
    if (product.awaitingPrice || !product.available) return;

    const basePrice = getEffectivePrice(product);
    const addonsTotal = chosenAddons.reduce((acc, a) => acc + a.price, 0);
    const unitPrice = basePrice + addonsTotal;
    const addonSignature = chosenAddons
      .map((a) => a.id)
      .sort()
      .join(',');
    const cartKey = `${product.id}__${addonSignature}__${notes.trim().toLowerCase()}`;

    setCart((prev) => {
      const idx = prev.findIndex((item) => item.cartKey === cartKey);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: Math.min(99, updated[idx].quantity + quantity),
        };
        return updated;
      }
      return [
        ...prev,
        {
          cartKey,
          productId: product.id,
          name: product.name,
          category: product.category,
          description: product.description,
          unitPrice,
          quantity,
          notes,
          addons: chosenAddons,
          imageUrl: product.imageUrl,
        },
      ];
    });

    notify(`${quantity}x ${product.name} adicionado ao carrinho.`);
  };

  const handleUpdateQuantity = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleClearCart = () => setCart([]);

  const handleOrderCompleted = () => {
    setCart([]);
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart],
  );

  const publicProducts = useMemo(
    () => products.filter((p) => p.available),
    [products],
  );

  const featuredProducts = useMemo(
    () => publicProducts.filter((p) => p.featured && !p.awaitingPrice).slice(0, 6),
    [publicProducts],
  );

  const comboProducts = useMemo(
    () =>
      publicProducts.filter(
        (p) => p.category === 'combos_smash' || p.category === 'combos_grelhados',
      ),
    [publicProducts],
  );

  const filteredMenuGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const categories =
      selectedCategory === 'todos' ? CATEGORY_ORDER : [selectedCategory];

    return categories
      .map((cat) => {
        const items = publicProducts.filter((p) => {
          if (p.category !== cat) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
          );
        });
        return { category: cat, items };
      })
      .filter((group) => group.items.length > 0);
  }, [publicProducts, selectedCategory, searchQuery]);

  const openStatus = useMemo(() => getOpenStatus(settings), [settings]);

  const jumpToMenu = (cat: ProductCategory | 'todos' = 'todos') => {
    setSelectedCategory(cat);
    document.getElementById('cardapio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${settings.name}, ${settings.address}, ${settings.city}`,
  )}`;

  const generalWaUrl = buildGeneralWhatsAppUrl(
    settings,
    `Olá! Gostaria de fazer uma dúvida ou pedido na ${settings.name}.`,
  );

  const renderProductCard = (product: Product) => {
    const effective = getEffectivePrice(product);
    const hasPromo =
      !product.awaitingPrice &&
      product.promoActive &&
      typeof product.promoPrice === 'number' &&
      product.promoPrice > 0 &&
      product.promoPrice < product.price;

    return (
      <article
        key={product.id}
        onClick={() => setSelectedProduct(product)}
        className="group rounded-2xl bg-[#141210] border border-[#F5F0E6]/8 hover:border-[#C2410C]/45 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0C0B0A]">
          <ProductMedia
            imageUrl={product.imageUrl}
            alt={product.name}
            category={product.category}
            beverageTone={product.beverageTone}
            className="group-hover:scale-105"
          />
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#8E8272] mb-1">
              {CATEGORY_LABELS[product.category]}
              {hasPromo ? ' · Promoção' : ''}
            </p>
            <h3 className="font-display text-lg font-semibold text-[#F5F0E6] leading-snug">
              {product.name}
            </h3>
            <p className="text-sm text-[#C8BCA8]/85 mt-1.5 line-clamp-3 leading-relaxed">
              {product.description}
            </p>
          </div>

          <div className="pt-3.5 border-t border-[#F5F0E6]/8 flex items-center justify-between gap-3">
            {product.awaitingPrice ? (
              <span className="text-xs font-medium text-[#D9531E]">
                Aguardando confirmação de valor
              </span>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="font-mono tabular-nums text-base font-semibold text-[#F5F0E6]">
                  {formatBRL(effective)}
                </span>
                {hasPromo && (
                  <span className="font-mono tabular-nums text-xs text-[#8E8272] line-through">
                    {formatBRL(product.price)}
                  </span>
                )}
              </div>
            )}

            {!product.awaitingPrice && (
              <button
                type="button"
                aria-label={`Adicionar ${product.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  // Open detail modal if product has eligible addons, or quick-add cleanly
                  const hasAddons = addons.some(
                    (a) =>
                      a.available &&
                      (a.categories.length === 0 ||
                        a.categories.includes(product.category)),
                  );
                  if (hasAddons) {
                    setSelectedProduct(product);
                  } else {
                    handleAddToCart({
                      product,
                      quantity: 1,
                      notes: '',
                      addons: [],
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A1714] group-hover:bg-[#C2410C] border border-[#F5F0E6]/10 group-hover:border-[#C2410C] text-[#F5F0E6] text-xs font-medium transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#0C0B0A] text-[#F5F0E6]">
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onNavigateAdmin={() => {
          setView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateHome={() => setView('store')}
        isAdminView={view === 'admin'}
        promoActive={settings.promoActive}
        promoText={settings.promoText}
      />

      {view === 'admin' ? (
        <AdminDashboard
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          checkingAdmin={checkingAdmin}
          products={products}
          hasDbProducts={hasDbProducts}
          addons={addons}
          neighborhoods={neighborhoods}
          settings={settings}
          onBackToSite={() => setView('store')}
          onNotify={notify}
        />
      ) : (
        <main className="pb-20 md:pb-0">
          {/* 1. HERO SECTION */}
          <section className="relative min-h-[90vh] flex items-center pt-20 overflow-hidden bg-[#0C0B0A]">
            <img
              src={IMAGES.hero}
              alt="Hambúrguer artesanal defumado de O Porão Hamburgueria"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center lg:object-right opacity-80"
            />
            {/* Measured gradient scrim for WCAG AA text readability */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0C0B0A] via-[#0C0B0A]/85 to-[#0C0B0A]/25" />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0C0B0A] to-transparent" />

            <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
              <div className="max-w-2xl">
                <p className="text-sm text-[#D9531E] font-medium mb-4">
                  Umuarama – PR · {openStatus.label}
                </p>

                <h1 className="font-display text-[clamp(2.4rem,5vw,4rem)] font-semibold text-[#F5F0E6] leading-[1.08] tracking-tight">
                  O sabor que transforma qualquer fome em experiência.
                </h1>

                <p className="text-base sm:text-lg text-[#C8BCA8] mt-6 max-w-xl leading-relaxed">
                  Smash burgers com bordas douradas, cortes altos grelhados e carne de 200g defumada em lenha de laranjeira. Preparado sob encomenda na Avenida Rolândia.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => jumpToMenu('smash')}
                    className="px-7 py-3.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-semibold tracking-wide transition-colors cursor-pointer"
                  >
                    FAÇA SEU PEDIDO
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToMenu('todos')}
                    className="px-7 py-3.5 rounded-lg bg-[#141210]/85 hover:bg-[#1A1714] border border-[#F5F0E6]/20 text-[#F5F0E6] text-sm font-semibold tracking-wide transition-colors cursor-pointer"
                  >
                    VER CARDÁPIO
                  </button>
                </div>

                <div className="mt-10 pt-6 border-t border-[#F5F0E6]/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#C8BCA8]">
                  <span>{settings.address}</span>
                  <span aria-hidden="true">·</span>
                  <span>Delivery e retirada no balcão</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{settings.phoneDisplay}</span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. SOBRE A HAMBURGUERIA */}
          <section
            id="sobre"
            className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/8"
          >
            <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-16 items-stretch">
              <div className="flex flex-col justify-center space-y-6">
                <div>
                  <p className="text-xs text-[#D9531E] font-medium mb-2">
                    Nossa essência
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
                    Fogo, ponto certo e personalidade em cada lanche.
                  </h2>
                </div>
                <p className="text-sm sm:text-base text-[#C8BCA8] leading-relaxed max-w-prose">
                  Em {settings.city}, O Porão Hamburgueria nasceu com uma proposta direta: ingredientes bem selecionados, pão leve e macio, carne prensada na chapa bem quente ou grelhada no alto ponto, sem atalhos.
                </p>

                <div className="grid sm:grid-cols-3 gap-6 pt-4 border-t border-[#F5F0E6]/10">
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#F5F0E6]">
                      110g
                    </p>
                    <p className="text-xs text-[#C8BCA8] mt-1">
                      Smash burger artesanal prensado na hora
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#F5F0E6]">
                      160g–200g
                    </p>
                    <p className="text-xs text-[#C8BCA8] mt-1">
                      Grelhados altos e defumado em lenha de laranjeira
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#F5F0E6]">
                      150g
                    </p>
                    <p className="text-xs text-[#C8BCA8] mt-1">
                      Batata frita que acompanha todos os combos
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden bg-[#141210] border border-[#F5F0E6]/8 min-h-[300px]">
                <img
                  src={IMAGES.grelhado}
                  alt="Hambúrguer alto grelhado com chimichurri artesanal"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </section>

          {/* 3. DESTAQUES DA CASA */}
          <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/8 bg-[#0F0D0B]">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs text-[#D9531E] font-medium mb-2">
                    Os favoritos da casa
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
                    Destaques do Porão
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToMenu('todos')}
                  className="text-sm font-medium text-[#C8BCA8] hover:text-[#F5F0E6] underline underline-offset-4 self-start sm:self-auto cursor-pointer"
                >
                  Ver cardápio completo
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredProducts.map(renderProductCard)}
              </div>
            </div>
          </section>

          {/* 4. SEÇÃO DE COMBOS */}
          <section
            id="combos"
            className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/8"
          >
            <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-stretch">
              <div className="rounded-2xl overflow-hidden bg-[#141210] border border-[#F5F0E6]/8 min-h-[280px]">
                <img
                  src={IMAGES.combo}
                  alt="Combo com hambúrguer artesanal, batata frita 150g e refrigerante"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-col justify-center space-y-6">
                <div>
                  <p className="text-xs text-[#D9531E] font-medium mb-2">
                    Experiência completa
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
                    Combos Smash & Grelhados
                  </h2>
                  <p className="text-sm text-[#C8BCA8] mt-3 leading-relaxed">
                    Todos os combos acompanham batata frita de 150g e refrigerante 350ml. Escolha seu burger favorito na versão completa.
                  </p>
                </div>

                <div className="divide-y divide-[#F5F0E6]/8 border-y border-[#F5F0E6]/8">
                  {comboProducts.slice(0, 5).map((combo) => (
                    <button
                      key={combo.id}
                      type="button"
                      onClick={() => setSelectedProduct(combo)}
                      className="w-full py-3 flex items-center justify-between gap-4 text-left hover:text-[#D9531E] transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-medium text-[#F5F0E6]">
                        {combo.name}
                      </span>
                      <span className="font-mono tabular-nums text-sm text-[#C8BCA8] shrink-0">
                        {formatBRL(getEffectivePrice(combo))}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => jumpToMenu('combos_smash')}
                    className="px-5 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-medium transition-colors cursor-pointer"
                  >
                    Ver Combos Smash
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToMenu('combos_grelhados')}
                    className="px-5 py-2.5 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/15 text-[#F5F0E6] text-sm font-medium transition-colors cursor-pointer"
                  >
                    Ver Combos Grelhados
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 5. CARDÁPIO COMPLETO */}
          <section
            id="cardapio"
            className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/8 bg-[#0F0D0B]"
          >
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div>
                  <p className="text-xs text-[#D9531E] font-medium mb-2">
                    Peça online
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
                    Cardápio completo
                  </h2>
                </div>

                {/* Search Input */}
                <div className="relative w-full lg:w-72">
                  <Search className="w-4 h-4 text-[#8E8272] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar lanche ou ingrediente..."
                    className="w-full rounded-lg bg-[#141210] border border-[#F5F0E6]/12 pl-10 pr-8 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8272] hover:text-[#F5F0E6] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Category Filter Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-10 border-b border-[#F5F0E6]/10">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('todos')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === 'todos'
                      ? 'bg-[#C2410C] text-[#F5F0E6]'
                      : 'text-[#C8BCA8] hover:text-[#F5F0E6] hover:bg-[#1A1714]'
                  }`}
                >
                  Todos
                </button>
                {CATEGORY_ORDER.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-[#C2410C] text-[#F5F0E6]'
                        : 'text-[#C8BCA8] hover:text-[#F5F0E6] hover:bg-[#1A1714]'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              {/* Grouped Product Grids */}
              {filteredMenuGroups.length === 0 ? (
                <div className="py-16 text-center rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
                  <p className="font-display text-xl text-[#F5F0E6]">
                    Nenhum item encontrado
                  </p>
                  <p className="text-sm text-[#8E8272] mt-1">
                    Tente buscar por outro ingrediente ou selecione outra categoria.
                  </p>
                </div>
              ) : (
                <div className="space-y-16">
                  {filteredMenuGroups.map(({ category, items }) => (
                    <div key={category}>
                      <div className="mb-6">
                        <h3 className="font-display text-2xl font-semibold text-[#F5F0E6]">
                          {CATEGORY_LABELS[category]}
                        </h3>
                        <p className="text-sm text-[#8E8272] mt-1">
                          {CATEGORY_SUBTITLES[category]}
                        </p>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {items.map(renderProductCard)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 6. AVALIAÇÕES */}
          <ReviewsSection reviews={reviews} />

          {/* 7. LOCALIZAÇÃO E HORÁRIOS */}
          <section
            id="localizacao"
            className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/10 bg-[#0F0D0B]"
          >
            <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-start">
              <div className="space-y-6">
                <div>
                  <p className="text-xs text-[#D9531E] font-medium mb-2">
                    Onde estamos
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F0E6]">
                    Visite ou peça direto do Porão
                  </h2>
                </div>

                <div className="space-y-4 text-sm text-[#C8BCA8]">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[#D9531E] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#F5F0E6]">{settings.name}</p>
                      <p>{settings.address}</p>
                      <p>{settings.city}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-5 h-5 text-[#D9531E] shrink-0" />
                    <span className="font-mono tabular-nums">{settings.phoneDisplay}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Instagram className="w-5 h-5 text-[#D9531E] shrink-0" />
                    <span>{settings.instagram}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/15 text-[#F5F0E6] text-sm font-medium transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-[#D9531E]" />
                    Abrir no mapa
                  </a>
                  <a
                    href={generalWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1F7A4C] hover:bg-[#25915A] text-[#F5F0E6] text-sm font-medium transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Falar no WhatsApp
                  </a>
                </div>
              </div>

              <div className="p-6 sm:p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
                <div className="flex items-center gap-2.5 mb-5">
                  <Clock className="w-5 h-5 text-[#D9531E]" />
                  <h3 className="font-display text-xl font-semibold text-[#F5F0E6]">
                    Horário de funcionamento
                  </h3>
                </div>
                <dl className="divide-y divide-[#F5F0E6]/8 text-sm">
                  {DAY_ORDER.map((dayKey) => {
                    const day = settings.hours[dayKey];
                    return (
                      <div
                        key={dayKey}
                        className="py-3 flex items-center justify-between gap-4"
                      >
                        <dt className="text-[#C8BCA8]">{day.label}</dt>
                        <dd
                          className={`font-mono tabular-nums ${
                            day.closed ? 'text-[#8E8272]' : 'text-[#F5F0E6]'
                          }`}
                        >
                          {day.closed ? 'Fechado' : `${day.open} às ${day.close}`}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-[#F5F0E6]/10 bg-[#0C0B0A]">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <BrandMark className="w-5 h-5" />
                  <span className="font-display text-lg font-semibold text-[#F5F0E6]">
                    {settings.name}
                  </span>
                </div>
                <p className="text-xs text-[#8E8272]">
                  {settings.address} · {settings.city}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm text-[#C8BCA8]">
                <a
                  href={isValidSafeHref(settings.instagramUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F5F0E6] transition-colors"
                >
                  <Instagram className="w-4 h-4" />
                  Instagram
                </a>
                <a
                  href={generalWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F5F0E6] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setView('admin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-[#D9531E] transition-colors cursor-pointer"
                >
                  Painel administrativo
                </button>
              </div>
            </div>
          </footer>
        </main>
      )}

      {/* Floating WhatsApp Button (shifted up on mobile when sticky cart bar is visible) */}
      {view === 'store' && !cartOpen && !checkoutOpen && (
        <a
          href={generalWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com O Porão Hamburgueria pelo WhatsApp"
          className={`fixed right-4 z-30 w-13 h-13 rounded-full bg-[#1F7A4C] hover:bg-[#25915A] text-[#F5F0E6] shadow-xl flex items-center justify-center transition-transform hover:scale-105 ${
            cartCount > 0 ? 'bottom-20 md:bottom-6' : 'bottom-5 md:bottom-6'
          }`}
        >
          <MessageCircle className="w-6 h-6" />
        </a>
      )}

      {/* Mobile Fixed Bottom Cart Bar (compact <= 60px, well inside 15% mobile sticky cap) */}
      {view === 'store' && cartCount > 0 && !cartOpen && !checkoutOpen && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 p-3 bg-[#0C0B0A]/95 backdrop-blur-md border-t border-[#F5F0E6]/10">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full h-12 px-4 rounded-xl bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] flex items-center justify-between text-sm font-semibold cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Ver carrinho ({cartCount})
            </span>
            <span className="font-mono tabular-nums">{formatBRL(cartSubtotal)}</span>
          </button>
        </div>
      )}

      {/* Modals & Drawers */}
      <ProductModal
        product={selectedProduct}
        addons={addons}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        settings={settings}
        neighborhoods={neighborhoods}
        onClose={() => setCheckoutOpen(false)}
        onOrderCompleted={handleOrderCompleted}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed top-20 right-4 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-2xl text-sm flex items-center gap-2.5 ${
            toast.isError
              ? 'bg-[#881D1D] border-[#A92525] text-[#F5F0E6]'
              : 'bg-[#1A1714] border-[#C2410C]/50 text-[#F5F0E6]'
          }`}
        >
          {toast.isError ? (
            <Flame className="w-4 h-4 text-[#F5F0E6] shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-[#D9531E] shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
