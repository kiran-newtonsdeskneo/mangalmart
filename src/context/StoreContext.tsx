import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  getCategoryVisualMeta,
} from '../constants/defaults';
import { translate, type TranslationKey } from '../i18n';
import type {
  CartItem,
  Category,
  Coupon,
  FulfillmentType,
  Language,
  Product,
  StoreSettings,
  ToastMessage,
  UserProfile,
} from '../types';

const CART_KEY = 'mm_cart_v1';
const LANG_KEY = 'mm_lang_v1';
const FULFILLMENT_KEY = 'mm_fulfillment_v1';
const AREA_KEY = 'mm_area_v1';

interface StoreContextValue {
  // Language (guests are strictly Bengali 'bn')
  lang: Language;
  setLoggedInLanguage: (newLang: Language) => Promise<void>;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  getProductName: (item: { name: string; nameEn?: string }) => string;
  getCategoryName: (cat: { name: string; nameEn?: string }) => string;

  // Auth & Profile
  user: User | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  logout: () => Promise<void>;
  setPendingAuthLanguage: (chosenLang: Language | null) => void;
  syncLanguageAfterAuth: (uid: string, chosenLang: Language, fallbackName?: string, email?: string) => Promise<void>;

  // Catalog & Settings
  products: Product[];
  productsLoading: boolean;
  categories: Category[];
  storeSettings: StoreSettings;

  // Fulfillment
  fulfillmentType: FulfillmentType;
  setFulfillmentType: (mode: FulfillmentType) => void;
  selectedArea: string;
  setSelectedArea: (area: string) => void;

  // Cart & Coupon
  cart: CartItem[];
  cartCount: number;
  addToCart: (product: Product, qty?: number) => boolean;
  updateCartQty: (productId: string, nextQty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  getItemQty: (productId: string) => number;
  appliedCoupon: Coupon | null;
  setAppliedCoupon: (coupon: Coupon | null) => void;
  cartTotals: {
    totalMrp: number;
    subtotal: number;
    productSavings: number;
    couponDiscount: number;
    deliveryCharge: number;
    grandTotal: number;
    totalSavings: number;
    amountToFreeDelivery: number;
  };

  // Toasts
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [savedLang, setSavedLang] = useState<Language>(() => {
    const stored = readStorage<string>(LANG_KEY, 'bn');
    return stored === 'en' ? 'en' : 'bn';
  });
  const pendingAuthLangRef = React.useRef<Language | null>(null);

  // CRITICAL RULE: Guest experience is ALWAYS Bengali ('bn')
  const lang: Language = user ? savedLang : 'bn';

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const [fulfillmentType, setFulfillmentTypeState] = useState<FulfillmentType>(() => {
    const stored = readStorage<string>(FULFILLMENT_KEY, 'Home Delivery');
    return stored === 'Store Pickup' ? 'Store Pickup' : 'Home Delivery';
  });

  const [selectedArea, setSelectedAreaState] = useState<string>(() =>
    readStorage<string>(AREA_KEY, DEFAULT_STORE_SETTINGS.deliveryAreas[0])
  );

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3000);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang]
  );

  const getProductName = useCallback(
    (item: { name: string; nameEn?: string }) => {
      if (lang === 'en' && item.nameEn && item.nameEn.trim()) {
        return item.nameEn.trim();
      }
      return item.name;
    },
    [lang]
  );

  const getCategoryName = useCallback(
    (cat: { name: string; nameEn?: string }) => {
      if (lang === 'en' && cat.nameEn && cat.nameEn.trim()) {
        return cat.nameEn.trim();
      }
      return cat.name;
    },
    [lang]
  );

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const setFulfillmentType = useCallback((mode: FulfillmentType) => {
    setFulfillmentTypeState(mode);
    try {
      localStorage.setItem(FULFILLMENT_KEY, JSON.stringify(mode));
    } catch {
      // ignore
    }
  }, []);

  const setSelectedArea = useCallback((area: string) => {
    setSelectedAreaState(area);
    try {
      localStorage.setItem(AREA_KEY, JSON.stringify(area));
    } catch {
      // ignore
    }
  }, []);

  // Auth observer + user profile fetch
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        const overrideLang = pendingAuthLangRef.current;

        if (snap.exists()) {
          const data = snap.data();
          const profileLang: Language =
            overrideLang ?? (data.language === 'en' ? 'en' : 'bn');
          const profile: UserProfile = {
            uid: firebaseUser.uid,
            name: data.name || firebaseUser.displayName || '',
            email: data.email || firebaseUser.email || '',
            phone: data.phone || '',
            role: 'customer',
            language: profileLang,
            active: data.active !== false,
            createdAt: data.createdAt ?? null,
          };
          setUserProfile(profile);
          setSavedLang(profileLang);
          try {
            localStorage.setItem(LANG_KEY, JSON.stringify(profileLang));
          } catch {
            // ignore
          }
        } else {
          const fallbackLang: Language = overrideLang ?? savedLang;
          setUserProfile({
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || '',
            email: firebaseUser.email || '',
            role: 'customer',
            language: fallbackLang,
            active: true,
          });
          if (overrideLang) {
            setSavedLang(overrideLang);
          }
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Sync HTML lang attribute with active UI language
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Real-time Firestore listener: products
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const price = Number(d.price ?? 0);
          const mrp = Number(d.mrp ?? price);
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            nameEn: d.nameEn ? String(d.nameEn) : undefined,
            category: String(d.category ?? ''),
            variant: String(d.variant ?? ''),
            price,
            mrp: mrp >= price ? mrp : price,
            stock: Number(d.stock ?? 0),
            barcode: String(d.barcode ?? ''),
            isLoose: Boolean(d.isLoose),
            image: String(d.image ?? ''),
            description: String(d.description ?? ''),
            featured: Boolean(d.featured),
          };
        });
        setProducts(list);
        setProductsLoading(false);
      },
      (error) => {
        console.error('Products listener error:', error);
        setProductsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Keep cart prices/stock fresh when live product docs update
  useEffect(() => {
    if (products.length === 0) return;
    const productMap = new Map(products.map((p) => [p.id, p]));
    setCart((prev) => {
      let changed = false;
      const updated = prev.map((item) => {
        const live = productMap.get(item.id);
        if (!live) return item;
        if (
          live.price !== item.price ||
          live.mrp !== item.mrp ||
          live.stock !== item.stock ||
          live.image !== item.image ||
          live.name !== item.name ||
          live.nameEn !== item.nameEn
        ) {
          changed = true;
          return {
            ...item,
            name: live.name,
            nameEn: live.nameEn,
            price: live.price,
            mrp: live.mrp,
            stock: live.stock,
            image: live.image,
            variant: live.variant,
            barcode: live.barcode,
            isLoose: live.isLoose,
          };
        }
        return item;
      });
      return changed ? updated : prev;
    });
  }, [products]);

  // Real-time Firestore listener: categories
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'categories'),
      (snapshot) => {
        const list: Category[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const name = String(d.name ?? '').trim();
            if (!name) return null;
            const visual = getCategoryVisualMeta(name);
            return {
              id: docSnap.id,
              name,
              nameEn: d.nameEn ? String(d.nameEn).trim() : undefined,
              image: d.image ? String(d.image) : visual.image,
            } as Category;
          })
          .filter((c): c is Category => c !== null);
        setFirestoreCategories(list);
      },
      (error) => {
        console.error('Categories listener error:', error);
      }
    );

    return () => unsubscribe();
  }, []);

  // Real-time Firestore listener: settings/store
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'store'),
      (docSnap) => {
        if (!docSnap.exists()) {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
          return;
        }
        const d = docSnap.data();
        const areas =
          Array.isArray(d.deliveryAreas) && d.deliveryAreas.length > 0
            ? d.deliveryAreas.map((a: unknown) => String(a).trim()).filter(Boolean)
            : DEFAULT_STORE_SETTINGS.deliveryAreas;

        const merged: StoreSettings = {
          storeName: d.storeName ? String(d.storeName) : DEFAULT_STORE_SETTINGS.storeName,
          storeAddress: d.storeAddress ? String(d.storeAddress) : DEFAULT_STORE_SETTINGS.storeAddress,
          storeMapsUrl: d.storeMapsUrl ? String(d.storeMapsUrl) : DEFAULT_STORE_SETTINGS.storeMapsUrl,
          deliveryAreas: areas,
          freeDeliveryMinOrder:
            d.freeDeliveryMinOrder !== undefined
              ? Number(d.freeDeliveryMinOrder)
              : DEFAULT_STORE_SETTINGS.freeDeliveryMinOrder,
          deliveryCharge:
            d.deliveryCharge !== undefined
              ? Number(d.deliveryCharge)
              : DEFAULT_STORE_SETTINGS.deliveryCharge,
          sameDayCutoffHour:
            d.sameDayCutoffHour !== undefined
              ? Number(d.sameDayCutoffHour)
              : DEFAULT_STORE_SETTINGS.sameDayCutoffHour,
          appsScriptUrl: d.appsScriptUrl ? String(d.appsScriptUrl).trim() : '',
        };

        setStoreSettings(merged);
        setSelectedAreaState((prev) => {
          if (areas.includes(prev)) return prev;
          return areas[0] ?? '';
        });
      },
      (error) => {
        console.error('Store settings listener error:', error);
      }
    );

    return () => unsubscribe();
  }, []);

  // Dynamically merge default grocery staple categories with Firestore categories
  const categories = useMemo<Category[]>(() => {
    const mergedMap = new Map<string, Category>();
    DEFAULT_CATEGORIES.forEach((cat) => {
      mergedMap.set(cat.name.trim().toLowerCase(), cat);
    });
    firestoreCategories.forEach((cat) => {
      const key = cat.name.trim().toLowerCase();
      const existing = mergedMap.get(key);
      if (existing) {
        mergedMap.set(key, {
          ...existing,
          id: cat.id,
          name: cat.name,
          nameEn: cat.nameEn || existing.nameEn,
          image: cat.image || existing.image,
        });
      } else {
        mergedMap.set(key, cat);
      }
    });
    // Also ensure any category present on live products is selectable
    products.forEach((p) => {
      const catName = p.category?.trim();
      if (!catName) return;
      const key = catName.toLowerCase();
      if (!mergedMap.has(key)) {
        const visual = getCategoryVisualMeta(catName);
        mergedMap.set(key, {
          id: `prod-cat-${key}`,
          name: catName,
          image: visual.image,
        });
      }
    });
    return Array.from(mergedMap.values());
  }, [firestoreCategories, products]);

  const setLoggedInLanguage = useCallback(
    async (newLang: Language) => {
      setSavedLang(newLang);
      try {
        localStorage.setItem(LANG_KEY, JSON.stringify(newLang));
      } catch {
        // ignore
      }
      if (user) {
        setUserProfile((prev) => (prev ? { ...prev, language: newLang } : prev));
        try {
          await setDoc(doc(db, 'users', user.uid), { language: newLang }, { merge: true });
        } catch (err) {
          console.error('Failed to update user language:', err);
        }
      }
    },
    [user]
  );

  const setPendingAuthLanguage = useCallback((chosenLang: Language | null) => {
    pendingAuthLangRef.current = chosenLang;
  }, []);

  const syncLanguageAfterAuth = useCallback(
    async (uid: string, chosenLang: Language, fallbackName?: string, email?: string) => {
      pendingAuthLangRef.current = chosenLang;
      setSavedLang(chosenLang);
      try {
        localStorage.setItem(LANG_KEY, JSON.stringify(chosenLang));
      } catch {
        // ignore
      }
      setUserProfile((prev) => ({
        uid,
        name: fallbackName || prev?.name || '',
        email: email || prev?.email || '',
        phone: prev?.phone || '',
        role: 'customer',
        language: chosenLang,
        active: true,
      }));
      try {
        await setDoc(doc(db, 'users', uid), { language: chosenLang }, { merge: true });
      } catch {
        // ignore non-fatal profile merge error
      } finally {
        pendingAuthLangRef.current = null;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    pendingAuthLangRef.current = null;
    await signOut(auth);
    setUserProfile(null);
    showToast(translate('bn', 'loggedOutToast'), 'info');
  }, [showToast]);

  const addToCart = useCallback(
    (product: Product, qtyToAdd = 1): boolean => {
      if (product.stock <= 0) {
        showToast(translate(lang, 'outOfStock'), 'error');
        return false;
      }

      let reachedLimit = false;
      setCart((prev) => {
        const existing = prev.find((item) => item.id === product.id);
        if (existing) {
          const desired = existing.qty + qtyToAdd;
          if (desired > product.stock) {
            reachedLimit = true;
            return prev.map((item) =>
              item.id === product.id ? { ...item, qty: product.stock, stock: product.stock } : item
            );
          }
          return prev.map((item) =>
            item.id === product.id ? { ...item, qty: desired, stock: product.stock } : item
          );
        }
        const safeQty = Math.min(qtyToAdd, product.stock);
        return [
          ...prev,
          {
            id: product.id,
            name: product.name,
            nameEn: product.nameEn,
            category: product.category,
            variant: product.variant,
            price: product.price,
            mrp: product.mrp,
            image: product.image,
            barcode: product.barcode,
            isLoose: product.isLoose,
            qty: safeQty,
            stock: product.stock,
          },
        ];
      });

      if (reachedLimit) {
        showToast(translate(lang, 'maxStockReached'), 'info');
      }
      return true;
    },
    [lang, showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, nextQty: number) => {
      if (nextQty <= 0) {
        setCart((prev) => prev.filter((item) => item.id !== productId));
        return;
      }
      const liveProduct = products.find((p) => p.id === productId);
      const maxStock = liveProduct ? liveProduct.stock : undefined;
      if (maxStock !== undefined && nextQty > maxStock) {
        showToast(translate(lang, 'maxStockReached'), 'info');
        setCart((prev) =>
          prev.map((item) => (item.id === productId ? { ...item, qty: maxStock } : item))
        );
        return;
      }
      setCart((prev) =>
        prev.map((item) => (item.id === productId ? { ...item, qty: nextQty } : item))
      );
    },
    [lang, products, showToast]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const getItemQty = useCallback(
    (productId: string) => {
      const found = cart.find((item) => item.id === productId);
      return found ? found.qty : 0;
    },
    [cart]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const cartTotals = useMemo(() => {
    const totalMrp = cart.reduce((sum, item) => sum + Math.max(item.mrp, item.price) * item.qty, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const productSavings = Math.max(0, totalMrp - subtotal);

    let couponDiscount = 0;
    if (appliedCoupon && appliedCoupon.active && subtotal > 0) {
      const minOrder = Number(appliedCoupon.minOrder ?? 0);
      if (subtotal >= minOrder) {
        if (appliedCoupon.type === 'percent') {
          couponDiscount = (subtotal * Number(appliedCoupon.value || 0)) / 100;
          if (appliedCoupon.maxDiscount && Number(appliedCoupon.maxDiscount) > 0) {
            couponDiscount = Math.min(couponDiscount, Number(appliedCoupon.maxDiscount));
          }
        } else {
          couponDiscount = Number(appliedCoupon.value || 0);
        }
        couponDiscount = Math.min(subtotal, Math.round(couponDiscount));
      }
    }

    const deliveryCharge =
      subtotal === 0 || fulfillmentType === 'Store Pickup'
        ? 0
        : subtotal >= storeSettings.freeDeliveryMinOrder
          ? 0
          : storeSettings.deliveryCharge;

    const amountToFreeDelivery =
      fulfillmentType === 'Home Delivery'
        ? Math.max(0, storeSettings.freeDeliveryMinOrder - subtotal)
        : 0;

    const grandTotal = Math.max(0, subtotal - couponDiscount + deliveryCharge);
    const totalSavings = productSavings + couponDiscount;

    return {
      totalMrp,
      subtotal,
      productSavings,
      couponDiscount,
      deliveryCharge,
      grandTotal,
      totalSavings,
      amountToFreeDelivery,
    };
  }, [cart, appliedCoupon, fulfillmentType, storeSettings]);

  const value: StoreContextValue = {
    lang,
    setLoggedInLanguage,
    t,
    getProductName,
    getCategoryName,
    user,
    userProfile,
    authLoading,
    logout,
    setPendingAuthLanguage,
    syncLanguageAfterAuth,
    products,
    productsLoading,
    categories,
    storeSettings,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
    cart,
    cartCount,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    getItemQty,
    appliedCoupon,
    setAppliedCoupon,
    cartTotals,
    toasts,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
