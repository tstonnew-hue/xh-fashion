import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { logEvent } from 'firebase/analytics';
import { analytics } from '../firebase';
import {
  CartItem,
  Category,
  CustomerUser,
  Language,
  Product,
  StoreSettings,
} from '../types';
import {
  DBBL_ACCOUNT_DEFAULT,
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
} from '../data/starterCatalog';

const CART_STORAGE_KEY = 'xh_fashion_cart_v1';
const WISHLIST_STORAGE_KEY = 'xh_fashion_wishlist_v1';
const LANG_STORAGE_KEY = 'xh_fashion_lang_v1';

export const DEFAULT_SETTINGS: StoreSettings = {
  deliveryCharge: 80,
  freeShippingThreshold: 3000,
  dbblAccountNumber: DBBL_ACCOUNT_DEFAULT,
  dbblAccountName: 'XH Fashion',
  bannerImages: [],
  heroTitle: 'Soft Silhouettes for Everyday Elegance',
  heroSubtitle:
    'Thoughtfully tailored apparel crafted for comfort across Bangladesh — Cash on Delivery & Dutch-Bangla Bank accepted.',
  announcementText:
    'Nationwide delivery across Bangladesh · Cash on Delivery available',
  contactPhone: '+880 1700-000000',
  contactEmail: 'support@xhfashion.com',
  contactAddress: 'Banani, Dhaka 1213, Bangladesh',
  popupEnabled: true,
  popupIntervalSeconds: 20,
  popupDurationSeconds: 10,
  popupTitle: 'High-Demand Flash Offer',
  popupOfferText: 'Limited Time Deal · Free Delivery on ৳3,000+',
  popupCountdownMinutes: 45,
  popupAnimation: 'slide-up',
  popupProductIds: ['prod_rose_kurti', 'prod_oversized_hoodie'],
  themePreset: 'navy',
  themeBgColor: '#0B132B',
  themeSurfaceColor: '#141F3D',
  themeAccentColor: '#EC4899',
  themeTextColor: '#F8FAFC',
  heroLayout: 'split-right',
  sectionOrder: [
    'hero',
    'categories',
    'featured',
    'promoPost',
    'newArrivals',
    'saleItems',
  ],
  sectionVisibility: {
    hero: true,
    categories: true,
    featured: true,
    promoPost: true,
    newArrivals: true,
    saleItems: true,
  },
  sectionTitles: {
    categories: 'Shop by Category',
    featured: 'Featured & High-Demand',
    promoPost: 'Style Stories & Lookbook',
    newArrivals: 'New Arrivals',
    saleItems: 'Special Offers',
  },
  editorialPosts: [
    {
      id: 'post_dhaka_edit',
      tag: 'Season Lookbook',
      title: 'Effortless Layering for Evening & Weekend Plans',
      body: 'Breathable cotton co-ords and structured outerwear designed to transition seamlessly from campus mornings to Dhaka dinner outings.',
      imageUrl: '/src/assets/images/product_blush_coord_1797182829957.jpg',
      ctaLabel: 'Explore Co-ord Sets',
      ctaLink: '/shop?category=Co-ord%20Sets',
    },
    {
      id: 'post_outerwear_story',
      tag: 'Craft & Fabric',
      title: 'Washed Indigo Denim & Heavyweight Street Fleece',
      body: 'Enzyme-washed 12 oz denim and 380 GSM brushed fleece tailored for crisp silhouette retention and lasting comfort.',
      imageUrl: '/src/assets/images/product_denim_jacket_1797182831095.jpg',
      ctaLabel: 'Shop Outerwear',
      ctaLink: '/shop?category=Outerwear',
    },
  ],
};

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, 'key'>) => void;
  updateCartQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;

  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;

  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;

  customer: CustomerUser | null;
  customerToken: string | null;
  setCustomerSession: (customer: CustomerUser, token: string) => void;
  logoutCustomer: () => void;

  toasts: ToastMessage[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  trackEvent: (eventName: string, params?: Record<string, unknown>) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function readStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(STARTER_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(STARTER_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorageJson<CartItem[]>(CART_STORAGE_KEY, []),
  );
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorageJson<string[]>(WISHLIST_STORAGE_KEY, []),
  );

  const [lang, setLangState] = useState<Language>(() => {
    const saved = readStorageJson<string>(LANG_STORAGE_KEY, 'en');
    return saved === 'bn' ? 'bn' : 'en';
  });

  // In-memory customer auth session (never persisted to localStorage/sessionStorage)
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const trackEvent = useCallback(
    (eventName: string, params?: Record<string, unknown>) => {
      if (!analytics) return;
      try {
        logEvent(analytics, eventName, params);
      } catch {
        // Optional
      }
    },
    [],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'bn' : 'en');
  }, [lang, setLang]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/store');
      if (!res.ok) {
        throw new Error('Failed to load store data.');
      }
      const data = (await res.json()) as {
        products?: Product[];
        categories?: Category[];
        settings?: StoreSettings;
      };
      if (Array.isArray(data.products)) setProducts(data.products);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (data.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...data.settings,
          dbblAccountNumber:
            data.settings.dbblAccountNumber || DBBL_ACCOUNT_DEFAULT,
        });
      }
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to load store catalog.',
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const setCustomerSession = useCallback(
    (userProfile: CustomerUser, token: string) => {
      setCustomer(userProfile);
      setCustomerToken(token);
    },
    [],
  );

  const logoutCustomer = useCallback(() => {
    setCustomer(null);
    setCustomerToken(null);
    showToast(
      lang === 'bn' ? 'অ্যাকাউন্ট থেকে লগআউট হয়েছে' : 'Signed out of your account',
      'info',
    );
  }, [lang, showToast]);

  const addToCart = useCallback(
    (incomingItem: Omit<CartItem, 'key'>) => {
      const key = `${incomingItem.productId}__${incomingItem.size}__${incomingItem.color}`;
      setCart((prev) => {
        const existingIdx = prev.findIndex((i) => i.key === key);
        if (existingIdx >= 0) {
          const next = [...prev];
          const updatedQty = Math.min(
            Math.max(1, incomingItem.stock || 99),
            next[existingIdx].quantity + incomingItem.quantity,
          );
          next[existingIdx] = { ...next[existingIdx], quantity: updatedQty };
          return next;
        }
        return [...prev, { ...incomingItem, key }];
      });
      trackEvent('add_to_cart', {
        item_id: incomingItem.productId,
        item_name: incomingItem.name,
        value: incomingItem.price * incomingItem.quantity,
        currency: 'BDT',
      });
      showToast(
        lang === 'bn'
          ? `${incomingItem.name} ব্যাগে যোগ করা হয়েছে`
          : `${incomingItem.name} added to bag`,
        'success',
      );
    },
    [lang, showToast, trackEvent],
  );

  const updateCartQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.min(Math.max(1, item.stock || 99), quantity) }
          : item,
      ),
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
        showToast(
          exists
            ? lang === 'bn'
              ? 'পছন্দের তালিকা থেকে সরানো হয়েছে'
              : 'Removed from wishlist'
            : lang === 'bn'
              ? 'পছন্দের তালিকায় যোগ করা হয়েছে'
              : 'Saved to wishlist',
          'info',
        );
        return next;
      });
    },
    [lang, showToast],
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds],
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart],
  );

  const value: StoreContextValue = {
    products,
    categories,
    settings,
    catalogLoading,
    catalogError,
    refreshCatalog,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    wishlistIds,
    toggleWishlist,
    isWishlisted,
    lang,
    setLang,
    toggleLang,
    customer,
    customerToken,
    setCustomerSession,
    logoutCustomer,
    toasts,
    showToast,
    dismissToast,
    trackEvent,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
