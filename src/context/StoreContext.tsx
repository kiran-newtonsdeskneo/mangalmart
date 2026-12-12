import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, firebaseInitError } from '../firebase.js';
import {
  DEFAULT_STORE_SETTINGS,
  FIREBASE_CONFIG_STATUS,
} from '../config/appConfig';
import {
  DEFAULT_CATEGORIES,
  getCategoryVisualMeta,
} from '../constants/defaults';
import { translate, type TranslationKey } from '../i18n';
import {
  calculateOrderPricing,
  getDealEligibility,
  isDealProduct,
  isRegularProductPriceValid,
  parseCouponDoc,
  parseDateMillis,
  parseProductDoc,
  parseStoreSettingsDoc,
  type CartPricingSummary,
} from '../utils/pricing';
import type {
  CartItem,
  Category,
  Coupon,
  FulfillmentType,
  Language,
  OrderItem,
  Product,
  SavedAddress,
  StoreSettings,
  ToastMessage,
  UserProfile,
} from '../types';

const CART_KEY = 'mm_cart_v1';
const LANG_KEY = 'mm_lang_v1';
const FULFILLMENT_KEY = 'mm_fulfillment_v1';
const AREA_KEY = 'mm_area_v1';
const RECENT_SEARCHES_KEY = 'mm_recent_searches_v1';
const CHECKOUT_PREFS_KEY = 'mm_checkout_prefs_v1';

export type StoreSettingsStatus = 'loading' | 'loaded' | 'missing' | 'error';

export interface OrderDiagnosticError {
  timestamp: string;
  source: 'validation' | 'firestore' | 'config';
  code: string;
  message: string;
  userMessage: string;
}

export interface ReorderSkippedItem {
  name: string;
  reason: 'deal' | 'out_of_stock' | 'price_not_set';
}

export interface ReorderResult {
  addedCount: number;
  skippedItems: ReorderSkippedItem[];
}

interface StoreContextValue {
  // Language (persisted in localStorage; defaults to 'bn')
  lang: Language;
  setLanguage: (newLang: Language) => Promise<void>;
  setLoggedInLanguage: (newLang: Language) => Promise<void>;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  getProductName: (item: { name: string; nameBn?: string; nameEn?: string }) => string;
  getCategoryName: (cat: { name: string; nameEn?: string }) => string;

  // Auth & Profile
  user: User | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  logout: () => Promise<void>;
  saveProfileChanges: (updates: { name: string; phone: string }) => Promise<void>;
  saveUserAddresses: (addresses: SavedAddress[]) => Promise<void>;
  deleteMyAccount: (
    currentPassword?: string
  ) => Promise<{ ok: true } | { ok: false; requiresRecentLogin: boolean }>;
  setPendingAuthLanguage: (chosenLang: Language | null) => void;
  syncLanguageAfterAuth: (
    uid: string,
    chosenLang: Language,
    fallbackName?: string,
    email?: string
  ) => Promise<void>;

  // Catalog, Coupons, Connectivity & Settings
  products: Product[];
  productsLoading: boolean;
  productsError: boolean;
  productsErrorDetail: string | null;
  isOffline: boolean;
  retryLoadProducts: () => void;
  categories: Category[];
  storeSettings: StoreSettings;
  storeSettingsStatus: StoreSettingsStatus;
  storeSettingsError: string | null;
  availableCoupons: Coupon[];
  backendProjectId: string;
  firebaseConfigError: string | null;
  lastOrderError: OrderDiagnosticError | null;
  recordOrderError: (error: Omit<OrderDiagnosticError, 'timestamp'>) => void;
  clearOrderError: () => void;

  // Fulfillment (single source of truth)
  fulfillmentType: FulfillmentType;
  setFulfillmentType: (mode: FulfillmentType) => void;
  selectedArea: string;
  setSelectedArea: (area: string) => void;

  // Recent searches
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  // Cart & Coupon
  cart: CartItem[];
  cartCount: number;
  addToCart: (product: Product, qty?: number) => boolean;
  updateCartQty: (productId: string, nextQty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  getItemQty: (productId: string) => number;
  reorderOrderItems: (orderItems: OrderItem[]) => ReorderResult;
  appliedCoupon: Coupon | null;
  setAppliedCoupon: (coupon: Coupon | null) => void;
  cartTotals: CartPricingSummary;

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

function parseSavedAddresses(raw: unknown): SavedAddress[] {
  if (!Array.isArray(raw)) return [];
  const parsed: SavedAddress[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const addressLine = String(obj.addressLine ?? '').trim();
    const area = String(obj.area ?? '').trim();
    if (!addressLine && !area) return;
    parsed.push({
      id: obj.id ? String(obj.id) : `addr-${idx + 1}`,
      label: obj.label ? String(obj.label).trim() : 'Home',
      area,
      pinCode: obj.pinCode ? String(obj.pinCode).replace(/\D/g, '').slice(0, 6) : '',
      addressLine,
      landmark: obj.landmark ? String(obj.landmark).trim() : '',
      phone: obj.phone ? String(obj.phone).replace(/\D/g, '').slice(0, 10) : '',
      isDefault: Boolean(obj.isDefault),
    });
  });
  if (parsed.length > 0 && !parsed.some((a) => a.isDefault)) {
    parsed[0].isDefault = true;
  }
  return parsed;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [savedLang, setSavedLang] = useState<Language>(() => {
    const stored = readStorage<string>(LANG_KEY, 'bn');
    return stored === 'en' ? 'en' : 'bn';
  });
  const pendingAuthLangRef = useRef<Language | null>(null);

  const lang: Language = savedLang;

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState(false);
  const [productsErrorDetail, setProductsErrorDetail] = useState<string | null>(
    firebaseInitError
  );
  const [productsRetryTick, setProductsRetryTick] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [storeSettingsStatus, setStoreSettingsStatus] = useState<StoreSettingsStatus>(
    firebaseInitError ? 'error' : 'loading'
  );
  const [storeSettingsError, setStoreSettingsError] = useState<string | null>(
    firebaseInitError
  );
  const [lastOrderError, setLastOrderError] = useState<OrderDiagnosticError | null>(null);
  const [allCoupons, setAllCoupons] = useState<Coupon[]>([]);

  const [fulfillmentType, setFulfillmentTypeState] = useState<FulfillmentType>(() => {
    const stored = readStorage<string>(FULFILLMENT_KEY, 'Home Delivery');
    return stored === 'Store Pickup' ? 'Store Pickup' : 'Home Delivery';
  });

  const [selectedArea, setSelectedAreaState] = useState<string>(() =>
    readStorage<string>(AREA_KEY, DEFAULT_STORE_SETTINGS.deliveryAreas[0])
  );

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const stored = readStorage<unknown>(RECENT_SEARCHES_KEY, []);
    return Array.isArray(stored)
      ? stored.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [];
  });

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_KEY, []));
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const warnedZeroIdsRef = useRef<Set<string>>(new Set());
  const recentToastRef = useRef<Map<string, number>>(new Map());

  // Network online/offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const recordOrderError = useCallback(
    (errInfo: Omit<OrderDiagnosticError, 'timestamp'>) => {
      setLastOrderError({
        ...errInfo,
        timestamp: new Date().toISOString(),
      });
    },
    []
  );

  const clearOrderError = useCallback(() => {
    setLastOrderError(null);
  }, []);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const now = Date.now();
      const lastShown = recentToastRef.current.get(text) ?? 0;
      if (now - lastShown < 600) return;
      recentToastRef.current.set(text, now);

      const id = now + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang]
  );

  const getProductName = useCallback(
    (item: { name: string; nameBn?: string; nameEn?: string }) => {
      if (lang === 'en') {
        if (item.nameEn && item.nameEn.trim()) return item.nameEn.trim();
        return item.name;
      }
      if (item.nameBn && item.nameBn.trim()) return item.nameBn.trim();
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

  const addRecentSearch = useCallback((rawTerm: string) => {
    const clean = rawTerm.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== clean.toLowerCase());
      const next = [clean, ...filtered].slice(0, 8);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Auth observer + user profile fetch
  useEffect(() => {
    if (!auth || !db) {
      setAuthLoading(false);
      return;
    }
    const firestore = db;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const userRef = doc(firestore, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        const overrideLang = pendingAuthLangRef.current;

        if (snap.exists()) {
          const data = snap.data();
          const storedLocal = readStorage<string>(LANG_KEY, '');
          const profileLang: Language =
            overrideLang ??
            (storedLocal === 'en' || storedLocal === 'bn'
              ? storedLocal
              : data.language === 'en'
                ? 'en'
                : 'bn');
          const profile: UserProfile = {
            uid: firebaseUser.uid,
            name: data.name || firebaseUser.displayName || '',
            email: data.email || firebaseUser.email || '',
            phone: data.phone || '',
            addresses: parseSavedAddresses(data.addresses),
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
            addresses: [],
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
    if (!db) {
      setProductsLoading(false);
      setProductsError(true);
      setProductsErrorDetail(firebaseInitError || 'Firestore not initialized');
      return;
    }

    setProductsLoading(true);
    setProductsError(false);
    setProductsErrorDetail(null);

    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((docSnap) => {
          const raw = docSnap.data() as Record<string, unknown>;
          const parsed = parseProductDoc(docSnap.id, raw, { warnOnZeroPrice: false });
          if (!isDealProduct(parsed) && parsed.price <= 0) {
            if (!warnedZeroIdsRef.current.has(parsed.id)) {
              warnedZeroIdsRef.current.add(parsed.id);
              console.error(
                `[MangalMart Deal/Pricing Error] Product "${parsed.name || parsed.id}" (${parsed.id}) has selling price <= 0 without an active unlock deal (deal.enabled === true && type === 'unlock_item').`,
                { rawDeal: raw.deal ?? null, rawPrice: raw.price ?? null }
              );
            }
          } else {
            warnedZeroIdsRef.current.delete(parsed.id);
          }
          return parsed;
        });
        setProducts(list);
        setProductsLoading(false);
        setProductsError(false);
        setProductsErrorDetail(null);
      },
      (error) => {
        const errCode = (error as { code?: string })?.code || 'unknown';
        const detail = `${errCode}: ${error.message}`;
        console.error('[MangalMart Products Listener Error]', { code: errCode, error });
        setProductsLoading(false);
        setProductsError(true);
        setProductsErrorDetail(detail);
      }
    );

    return () => unsubscribe();
  }, [productsRetryTick]);

  // Real-time Firestore listener: coupons
  useEffect(() => {
    if (!db) return;
    const unsubscribe = onSnapshot(
      collection(db, 'coupons'),
      (snapshot) => {
        const list: Coupon[] = snapshot.docs.map((docSnap) =>
          parseCouponDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        setAllCoupons(list);
      },
      (error) => {
        console.error('[MangalMart Coupons Listener Error]', error);
      }
    );
    return () => unsubscribe();
  }, [productsRetryTick]);

  // Foreground resume refetch (WebView / mobile app switcher)
  useEffect(() => {
    if (!db) return;
    const firestore = db;
    const refreshOnResume = async () => {
      if (document.visibilityState !== 'visible') return;
      setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      try {
        const [settingsSnap, couponsSnap] = await Promise.all([
          getDoc(doc(firestore, 'settings', 'store')),
          getDocs(collection(firestore, 'coupons')),
        ]);
        if (settingsSnap.exists()) {
          const merged = parseStoreSettingsDoc(settingsSnap.data() as Record<string, unknown>);
          setStoreSettings(merged);
          setStoreSettingsStatus('loaded');
          setStoreSettingsError(null);
        } else {
          setStoreSettingsStatus('missing');
          setStoreSettingsError('Firestore document settings/store does not exist.');
          console.error('[MangalMart Store Settings Missing] Resume check found no settings/store document.');
        }
        if (!couponsSnap.empty) {
          setAllCoupons(
            couponsSnap.docs.map((d) =>
              parseCouponDoc(d.id, d.data() as Record<string, unknown>)
            )
          );
        }
      } catch (err) {
        console.error('[MangalMart Resume Sync Error]', err);
      }
    };

    document.addEventListener('visibilitychange', refreshOnResume);
    return () => document.removeEventListener('visibilitychange', refreshOnResume);
  }, []);

  const availableCoupons = useMemo(() => {
    const nowMs = Date.now();
    return allCoupons.filter((c) => {
      if (!c.active) return false;
      const expMs = parseDateMillis(c.expiresAt);
      if (expMs !== null && nowMs > expMs) return false;
      if (c.usageLimit !== undefined && c.usageLimit > 0 && (c.usedCount ?? 0) >= c.usageLimit) {
        return false;
      }
      return true;
    });
  }, [allCoupons]);

  const retryLoadProducts = useCallback(() => {
    setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    setProductsError(false);
    setProductsErrorDetail(firebaseInitError);
    setProductsLoading(!firebaseInitError);
    setStoreSettingsStatus(firebaseInitError ? 'error' : 'loading');
    setStoreSettingsError(firebaseInitError);
    setProductsRetryTick((prev) => prev + 1);
  }, []);

  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  // Sync live product prices/metadata AND auto-remove ineligible deal items or invalid ₹0 regular items
  useEffect(() => {
    if (products.length === 0 || cart.length === 0) return;

    let changed = false;
    const removedMessages: string[] = [];

    const syncedRegularItems: CartItem[] = [];
    const intermediateItems: CartItem[] = [];

    for (const item of cart) {
      const live = productsById.get(item.id);
      if (!live) {
        intermediateItems.push(item);
        continue;
      }

      const liveIsDeal = isDealProduct(live);

      if (!liveIsDeal && live.price <= 0) {
        changed = true;
        removedMessages.push(
          translate(lang, 'errProductPriceNotSet', { item: getProductName(live) })
        );
        continue;
      }

      if (!liveIsDeal) {
        const nextQty = live.stock > 0 ? Math.min(item.qty, live.stock) : item.qty;
        const needsSync =
          live.price !== item.price ||
          live.mrp !== item.mrp ||
          live.stock !== item.stock ||
          live.image !== item.image ||
          live.name !== item.name ||
          live.nameBn !== item.nameBn ||
          live.nameEn !== item.nameEn ||
          Boolean(item.isDealItem) !== false ||
          nextQty !== item.qty;

        if (needsSync) changed = true;

        const nextItem: CartItem = {
          ...item,
          name: live.name,
          nameBn: live.nameBn,
          nameEn: live.nameEn,
          category: live.category,
          variant: live.variant,
          price: live.price,
          mrp: live.mrp,
          stock: live.stock,
          image: live.image,
          barcode: live.barcode,
          isLoose: live.isLoose,
          isDealItem: false,
          qty: nextQty,
        };
        syncedRegularItems.push(nextItem);
        intermediateItems.push(nextItem);
      } else {
        intermediateItems.push(item);
      }
    }

    const qualifyingAmount = syncedRegularItems.reduce(
      (sum, item) => sum + item.price * item.qty,
      0
    );

    const finalCart: CartItem[] = [];
    const nowMs = Date.now();

    for (const item of intermediateItems) {
      const live = productsById.get(item.id);
      if (!live) {
        if (item.isDealItem) {
          changed = true;
          removedMessages.push(
            translate(lang, 'dealConditionRemoved', { item: getProductName(item) })
          );
          continue;
        }
        finalCart.push(item);
        continue;
      }

      if (!isDealProduct(live)) {
        finalCart.push(item);
        continue;
      }

      const eligibility = getDealEligibility(live, qualifyingAmount, nowMs);
      if (!eligibility.eligibleToAdd) {
        changed = true;
        removedMessages.push(
          translate(lang, 'dealConditionRemoved', { item: getProductName(live) })
        );
        continue;
      }

      const clampedQty = Math.min(item.qty, eligibility.maxAllowedQty);
      if (clampedQty <= 0) {
        changed = true;
        removedMessages.push(
          translate(lang, 'dealConditionRemoved', { item: getProductName(live) })
        );
        continue;
      }

      const needsSync =
        eligibility.dealPrice !== item.price ||
        live.mrp !== item.mrp ||
        eligibility.maxAllowedQty !== item.stock ||
        live.image !== item.image ||
        live.name !== item.name ||
        live.nameBn !== item.nameBn ||
        live.nameEn !== item.nameEn ||
        item.isDealItem !== true ||
        clampedQty !== item.qty;

      if (needsSync) changed = true;

      finalCart.push({
        ...item,
        name: live.name,
        nameBn: live.nameBn,
        nameEn: live.nameEn,
        category: live.category,
        variant: live.variant,
        price: eligibility.dealPrice,
        mrp: Math.max(live.mrp, eligibility.dealPrice),
        stock: eligibility.maxAllowedQty,
        image: live.image,
        barcode: live.barcode,
        isLoose: live.isLoose,
        isDealItem: true,
        qty: clampedQty,
      });
    }

    if (changed) {
      setCart(finalCart);
      removedMessages.forEach((msg) => showToast(msg, 'info'));
    }
  }, [cart, products, productsById, lang, getProductName, showToast]);

  // Real-time Firestore listener: categories
  useEffect(() => {
    if (!db) return;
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
        console.error('[MangalMart Categories Listener Error]', error);
      }
    );

    return () => unsubscribe();
  }, [productsRetryTick]);

  // Real-time Firestore listener: settings/store
  useEffect(() => {
    if (!db) {
      setStoreSettingsStatus('error');
      setStoreSettingsError(firebaseInitError || 'Firestore not initialized');
      return;
    }

    setStoreSettingsStatus('loading');
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'store'),
      (docSnap) => {
        if (!docSnap.exists()) {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
          setStoreSettingsStatus('missing');
          setStoreSettingsError('Document settings/store does not exist in Firestore.');
          console.error(
            '[MangalMart Store Settings Missing] Firestore document "settings/store" does not exist. Falling back to defaults; delivery fees and thresholds may not match your live store config.'
          );
          return;
        }
        const merged = parseStoreSettingsDoc(docSnap.data() as Record<string, unknown>);
        setStoreSettings(merged);
        setStoreSettingsStatus('loaded');
        setStoreSettingsError(null);
        setSelectedAreaState((prev) => {
          if (prev && prev.trim()) return prev;
          return merged.deliveryAreas[0] ?? '';
        });
      },
      (error) => {
        const errCode = (error as { code?: string })?.code || 'unknown';
        const detail = `${errCode}: ${error.message}`;
        console.error('[MangalMart Store Settings Listener Error]', { code: errCode, error });
        setStoreSettingsStatus('error');
        setStoreSettingsError(detail);
      }
    );

    return () => unsubscribe();
  }, [productsRetryTick]);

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

  const setLanguage = useCallback(
    async (newLang: Language) => {
      setSavedLang(newLang);
      try {
        localStorage.setItem(LANG_KEY, JSON.stringify(newLang));
      } catch {
        // ignore
      }
      if (user && db) {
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
        addresses: prev?.addresses || [],
        role: 'customer',
        language: chosenLang,
        active: true,
      }));
      if (!db) {
        pendingAuthLangRef.current = null;
        return;
      }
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

  const saveProfileChanges = useCallback(
    async (updates: { name: string; phone: string }) => {
      if (!user || !db) return;
      const cleanName = updates.name.trim();
      const cleanPhone = updates.phone.replace(/\D/g, '').slice(0, 10);

      await setDoc(
        doc(db, 'users', user.uid),
        {
          name: cleanName,
          phone: cleanPhone,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      if (cleanName && user.displayName !== cleanName) {
        await updateProfile(user, { displayName: cleanName }).catch(() => {});
      }
      setUserProfile((prev) =>
        prev
          ? { ...prev, name: cleanName, phone: cleanPhone }
          : {
              uid: user.uid,
              name: cleanName,
              email: user.email || '',
              phone: cleanPhone,
              addresses: [],
              role: 'customer',
              language: lang,
              active: true,
            }
      );
      showToast(translate(lang, 'profileSavedToast'), 'success');
    },
    [user, lang, showToast]
  );

  const saveUserAddresses = useCallback(
    async (addresses: SavedAddress[]) => {
      if (!user || !db) return;
      const normalized = addresses.map((a, idx) => ({
        ...a,
        isDefault: Boolean(a.isDefault),
        id: a.id || `addr-${Date.now()}-${idx}`,
      }));
      if (normalized.length > 0 && !normalized.some((a) => a.isDefault)) {
        normalized[0].isDefault = true;
      }

      await setDoc(
        doc(db, 'users', user.uid),
        { addresses: normalized, updatedAt: serverTimestamp() },
        { merge: true }
      );
      setUserProfile((prev) =>
        prev ? { ...prev, addresses: normalized } : null
      );
    },
    [user]
  );

  const logout = useCallback(async () => {
    pendingAuthLangRef.current = null;
    if (auth) {
      await signOut(auth);
    }
    setUserProfile(null);
    showToast(translate(lang, 'loggedOutToast'), 'info');
  }, [lang, showToast]);

  const deleteMyAccount = useCallback(
    async (
      currentPassword?: string
    ): Promise<{ ok: true } | { ok: false; requiresRecentLogin: boolean }> => {
      const currentUser = auth?.currentUser ?? null;
      if (!currentUser || !db) return { ok: true };

      try {
        if (currentPassword && currentUser.email) {
          const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
          await reauthenticateWithCredential(currentUser, cred);
        }

        // Remove or anonymize user profile doc first while still authenticated
        try {
          await deleteDoc(doc(db, 'users', currentUser.uid));
        } catch {
          await setDoc(
            doc(db, 'users', currentUser.uid),
            {
              name: 'Deleted User',
              email: '',
              phone: '',
              addresses: [],
              active: false,
              deletedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }

        await deleteUser(currentUser);

        try {
          localStorage.removeItem(CHECKOUT_PREFS_KEY);
          localStorage.removeItem(RECENT_SEARCHES_KEY);
          localStorage.removeItem(CART_KEY);
          localStorage.removeItem(AREA_KEY);
          localStorage.removeItem(FULFILLMENT_KEY);
        } catch {
          // ignore
        }

        setCart([]);
        setAppliedCoupon(null);
        setRecentSearches([]);
        setUserProfile(null);
        setUser(null);
        showToast(translate(lang, 'deleteAccountSuccessToast'), 'info');
        return { ok: true };
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/requires-recent-login') {
          return { ok: false, requiresRecentLogin: true };
        }
        throw err;
      }
    },
    [lang, showToast]
  );

  const cartTotals = useMemo(
    () =>
      calculateOrderPricing({
        cartItems: cart,
        productsById: products.length > 0 ? productsById : undefined,
        fulfillmentType,
        storeSettings,
        coupon: appliedCoupon,
      }),
    [cart, products.length, productsById, fulfillmentType, storeSettings, appliedCoupon]
  );

  const addToCart = useCallback(
    (product: Product, qtyToAdd = 1): boolean => {
      const isDeal = isDealProduct(product);

      if (!isDeal && !isRegularProductPriceValid(product)) {
        console.warn(
          `[MangalMart] Blocked adding regular product "${product.name}" (${product.id}) with price ${product.price} to cart.`
        );
        showToast(translate(lang, 'priceNotSet'), 'error');
        return false;
      }

      if (product.stock <= 0) {
        showToast(translate(lang, 'outOfStock'), 'error');
        return false;
      }

      if (isDeal) {
        const eligibility = getDealEligibility(product, cartTotals.qualifyingAmount);
        if (!eligibility.unlocked) {
          showToast(
            translate(lang, 'addMoreToUnlock', {
              amount: Math.ceil(eligibility.remainingToUnlock),
            }),
            'info'
          );
          return false;
        }
        if (!eligibility.eligibleToAdd) {
          showToast(translate(lang, 'dealUnavailable'), 'error');
          return false;
        }

        const existing = cart.find((item) => item.id === product.id);
        const currentQty = existing ? existing.qty : 0;
        if (currentQty >= eligibility.maxAllowedQty) {
          showToast(
            translate(lang, 'dealMaxQtyReached', { max: eligibility.maxAllowedQty }),
            'info'
          );
          return false;
        }

        const nextQty = Math.min(currentQty + qtyToAdd, eligibility.maxAllowedQty);
        if (currentQty + qtyToAdd > eligibility.maxAllowedQty) {
          showToast(
            translate(lang, 'dealMaxQtyReached', { max: eligibility.maxAllowedQty }),
            'info'
          );
        }

        setCart((prev) => {
          const found = prev.find((item) => item.id === product.id);
          if (found) {
            return prev.map((item) =>
              item.id === product.id
                ? {
                    ...item,
                    price: eligibility.dealPrice,
                    mrp: Math.max(product.mrp, eligibility.dealPrice),
                    qty: nextQty,
                    stock: eligibility.maxAllowedQty,
                    isDealItem: true,
                  }
                : item
            );
          }
          return [
            ...prev,
            {
              id: product.id,
              name: product.name,
              nameBn: product.nameBn,
              nameEn: product.nameEn,
              category: product.category,
              variant: product.variant,
              price: eligibility.dealPrice,
              mrp: Math.max(product.mrp, eligibility.dealPrice),
              image: product.image,
              barcode: product.barcode,
              isLoose: product.isLoose,
              qty: nextQty,
              stock: eligibility.maxAllowedQty,
              isDealItem: true,
            },
          ];
        });
        return true;
      }

      let reachedLimit = false;
      setCart((prev) => {
        const existing = prev.find((item) => item.id === product.id);
        if (existing) {
          const desired = existing.qty + qtyToAdd;
          if (desired > product.stock) {
            reachedLimit = true;
            return prev.map((item) =>
              item.id === product.id
                ? { ...item, qty: product.stock, stock: product.stock, isDealItem: false }
                : item
            );
          }
          return prev.map((item) =>
            item.id === product.id
              ? { ...item, qty: desired, stock: product.stock, isDealItem: false }
              : item
          );
        }
        const safeQty = Math.min(qtyToAdd, product.stock);
        return [
          ...prev,
          {
            id: product.id,
            name: product.name,
            nameBn: product.nameBn,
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
            isDealItem: false,
          },
        ];
      });

      if (reachedLimit) {
        showToast(translate(lang, 'maxStockReached'), 'info');
      }
      return true;
    },
    [cart, cartTotals.qualifyingAmount, lang, showToast]
  );

  const reorderOrderItems = useCallback(
    (orderItems: OrderItem[]): ReorderResult => {
      const skippedItems: ReorderSkippedItem[] = [];
      const toAdd: { product: Product; qty: number }[] = [];

      for (const orderItem of orderItems) {
        const live = productsById.get(orderItem.id);
        // Never re-add deal items automatically (either marked on order or currently a deal)
        if (orderItem.isDealItem || (live && isDealProduct(live))) {
          skippedItems.push({
            name: live ? getProductName(live) : orderItem.name,
            reason: 'deal',
          });
          continue;
        }

        if (!live || live.stock <= 0) {
          skippedItems.push({
            name: live ? getProductName(live) : orderItem.name,
            reason: 'out_of_stock',
          });
          continue;
        }

        if (!isRegularProductPriceValid(live)) {
          skippedItems.push({
            name: getProductName(live),
            reason: 'price_not_set',
          });
          continue;
        }

        const desiredQty = Math.max(1, Math.floor(Number(orderItem.qty) || 1));
        const safeQty = Math.min(desiredQty, live.stock);
        toAdd.push({ product: live, qty: safeQty });
      }

      if (toAdd.length > 0) {
        setCart((prev) => {
          const next = [...prev];
          for (const { product, qty } of toAdd) {
            const idx = next.findIndex((c) => c.id === product.id);
            if (idx >= 0) {
              const combinedQty = Math.min(next[idx].qty + qty, product.stock);
              next[idx] = {
                ...next[idx],
                name: product.name,
                nameBn: product.nameBn,
                nameEn: product.nameEn,
                price: product.price,
                mrp: product.mrp,
                stock: product.stock,
                image: product.image,
                variant: product.variant,
                isDealItem: false,
                qty: combinedQty,
              };
            } else {
              next.push({
                id: product.id,
                name: product.name,
                nameBn: product.nameBn,
                nameEn: product.nameEn,
                category: product.category,
                variant: product.variant,
                price: product.price,
                mrp: product.mrp,
                image: product.image,
                barcode: product.barcode,
                isLoose: product.isLoose,
                qty,
                stock: product.stock,
                isDealItem: false,
              });
            }
          }
          return next;
        });
      }

      return { addedCount: toAdd.length, skippedItems };
    },
    [productsById, getProductName]
  );

  const updateCartQty = useCallback(
    (productId: string, nextQty: number) => {
      if (nextQty <= 0) {
        setCart((prev) => prev.filter((item) => item.id !== productId));
        return;
      }

      const liveProduct = productsById.get(productId);
      if (liveProduct && isDealProduct(liveProduct)) {
        const eligibility = getDealEligibility(liveProduct, cartTotals.qualifyingAmount);
        if (!eligibility.eligibleToAdd) {
          setCart((prev) => prev.filter((item) => item.id !== productId));
          showToast(
            translate(lang, 'dealConditionRemoved', {
              item: getProductName(liveProduct),
            }),
            'info'
          );
          return;
        }
        if (nextQty > eligibility.maxAllowedQty) {
          showToast(
            translate(lang, 'dealMaxQtyReached', { max: eligibility.maxAllowedQty }),
            'info'
          );
          setCart((prev) =>
            prev.map((item) =>
              item.id === productId
                ? {
                    ...item,
                    qty: eligibility.maxAllowedQty,
                    stock: eligibility.maxAllowedQty,
                    price: eligibility.dealPrice,
                    isDealItem: true,
                  }
                : item
            )
          );
          return;
        }
        setCart((prev) =>
          prev.map((item) =>
            item.id === productId
              ? {
                  ...item,
                  qty: nextQty,
                  stock: eligibility.maxAllowedQty,
                  price: eligibility.dealPrice,
                  isDealItem: true,
                }
              : item
          )
        );
        return;
      }

      if (liveProduct && !isRegularProductPriceValid(liveProduct)) {
        showToast(translate(lang, 'priceNotSet'), 'error');
        setCart((prev) => prev.filter((item) => item.id !== productId));
        return;
      }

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
    [cartTotals.qualifyingAmount, getProductName, lang, productsById, showToast]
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

  const value: StoreContextValue = {
    lang,
    setLanguage,
    setLoggedInLanguage: setLanguage,
    t,
    getProductName,
    getCategoryName,
    user,
    userProfile,
    authLoading,
    logout,
    saveProfileChanges,
    saveUserAddresses,
    deleteMyAccount,
    setPendingAuthLanguage,
    syncLanguageAfterAuth,
    products,
    productsLoading,
    productsError,
    productsErrorDetail,
    isOffline,
    retryLoadProducts,
    categories,
    storeSettings,
    storeSettingsStatus,
    storeSettingsError,
    availableCoupons,
    backendProjectId: FIREBASE_CONFIG_STATUS.projectId,
    firebaseConfigError: firebaseInitError,
    lastOrderError,
    recordOrderError,
    clearOrderError,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    cart,
    cartCount,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    getItemQty,
    reorderOrderItems,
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
