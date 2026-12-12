import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  MapPin,
  Mic,
  MicOff,
  Search,
  ShoppingCart,
  Store,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNumber, formatRupee } from '../utils/format';
import { getEffectiveUnitPrice, isDealProduct, isRegularProductPriceValid } from '../utils/pricing';
import type { PageRoute, Product } from '../types';
import mangalMartLogo from '../assets/mangalmart-logo.jpeg';
import { ProductImage } from './ProductImage';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface HeaderProps {
  currentPage: PageRoute;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onSelectCategory: (categoryName: string) => void;
  onSelectProduct: (product: Product) => void;
  onNavigate: (page: PageRoute) => void;
  onOpenFulfillment: (focus?: 'area' | 'mode') => void;
  onOpenDiagnostics?: () => void;
  mobileMenuOpen?: boolean;
  onSetMobileMenuOpen?: (open: boolean) => void;
}

export function Header({
  currentPage,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSelectCategory,
  onSelectProduct,
  onNavigate,
  onOpenFulfillment,
  onOpenDiagnostics,
}: HeaderProps) {
  const {
    lang,
    setLanguage,
    t,
    getProductName,
    getCategoryName,
    products,
    categories,
    fulfillmentType,
    selectedArea,
    cartCount,
    user,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    showToast,
  } = useStore();

  const [popping, setPopping] = useState(false);
  const [searchFocused, setSearchFocused] = useState<'desktop' | 'mobile' | null>(null);
  const [voiceSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const prevCartCountRef = useRef(cartCount);
  const desktopSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const logoPressTimerRef = useRef<number | null>(null);
  const logoLongPressedRef = useRef(false);

  const clearLogoPressTimer = () => {
    if (logoPressTimerRef.current !== null) {
      window.clearTimeout(logoPressTimerRef.current);
      logoPressTimerRef.current = null;
    }
  };

  const handleLogoPointerDown = () => {
    logoLongPressedRef.current = false;
    clearLogoPressTimer();
    if (!onOpenDiagnostics) return;
    logoPressTimerRef.current = window.setTimeout(() => {
      logoLongPressedRef.current = true;
      onOpenDiagnostics();
    }, 700);
  };

  const handleLogoClick = () => {
    if (logoLongPressedRef.current) {
      logoLongPressedRef.current = false;
      return;
    }
    onNavigate('home');
  };

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setPopping(true);
      const timer = window.setTimeout(() => setPopping(false), 350);
      prevCartCountRef.current = cartCount;
      return () => window.clearTimeout(timer);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Dismiss search dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      const inDesktop = desktopSearchContainerRef.current?.contains(target);
      const inMobile = mobileSearchContainerRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setSearchFocused(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const startVoiceSearch = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = lang === 'bn' ? 'bn-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) {
          onSearchChange(transcript);
          addRecentSearch(transcript);
          onSearchSubmit();
          setSearchFocused(null);
        }
      };
      rec.onerror = () => {
        setListening(false);
        showToast(t('voiceSearchError'), 'info');
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      showToast(t('voiceSearchError'), 'info');
    }
  };

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { cats: [], prods: [] };

    const matchingCats = categories
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.nameEn && c.nameEn.toLowerCase().includes(q))
      )
      .slice(0, 3);

    const matchingProds = products
      .filter((p) => {
        if (isDealProduct(p)) return false;
        const kw = Array.isArray(p.keywords) ? p.keywords.join(' ') : p.keywords || '';
        const hay = `${p.name} ${p.nameBn || ''} ${p.nameEn || ''} ${p.brand || ''} ${p.category} ${kw}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 5);

    return { cats: matchingCats, prods: matchingProds };
  }, [searchQuery, categories, products]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      addRecentSearch(searchQuery.trim());
    }
    setSearchFocused(null);
    onSearchSubmit();
  };

  const renderSuggestionsDropdown = (mode: 'desktop' | 'mobile') => {
    if (searchFocused !== mode) return null;
    const trimmed = searchQuery.trim();
    const hasHistory = !trimmed && recentSearches.length > 0;
    const hasMatches =
      trimmed.length > 0 && (suggestions.cats.length > 0 || suggestions.prods.length > 0);

    if (!hasHistory && !hasMatches) return null;

    return (
      <div className="absolute left-0 right-0 top-full mt-1.5 bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 max-h-[65vh] overflow-y-auto">
        {hasHistory && (
          <div className="p-2.5 space-y-1">
            <div className="flex items-center justify-between px-1.5 pb-1">
              <span className="text-[12px] font-bold text-slate-600 uppercase tracking-wide">
                {t('recentSearches')}
              </span>
              <button
                type="button"
                onClick={clearRecentSearches}
                className="text-[12px] font-semibold text-[#0078ad] hover:underline px-1.5 py-1 cursor-pointer"
              >
                {t('clearHistory')}
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {recentSearches.map((term) => (
                <div key={term} className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange(term);
                      addRecentSearch(term);
                      setSearchFocused(null);
                      onSearchSubmit();
                    }}
                    className="flex-1 min-h-[42px] px-2 flex items-center gap-2 text-left text-sm text-slate-800 hover:bg-slate-50 rounded-lg cursor-pointer truncate"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{term}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRecentSearch(term)}
                    aria-label={t('remove')}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasMatches && (
          <div className="divide-y divide-slate-100">
            {suggestions.cats.length > 0 && (
              <div className="p-2 space-y-1">
                <p className="px-2 text-[12px] font-bold text-slate-600 uppercase">
                  {t('suggestedCategories')}
                </p>
                {suggestions.cats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSearchFocused(null);
                      onSelectCategory(cat.name);
                    }}
                    className="w-full min-h-[42px] px-2.5 flex items-center gap-2 text-left text-sm font-semibold text-[#0078ad] hover:bg-sky-50 rounded-lg cursor-pointer"
                  >
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{getCategoryName(cat)}</span>
                  </button>
                ))}
              </div>
            )}

            {suggestions.prods.length > 0 && (
              <div className="p-2 space-y-1">
                <p className="px-2 text-[12px] font-bold text-slate-600 uppercase">
                  {t('suggestedProducts')}
                </p>
                {suggestions.prods.map((prod) => {
                  const pName = getProductName(prod);
                  const validPrice = isRegularProductPriceValid(prod);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        addRecentSearch(pName);
                        setSearchFocused(null);
                        onSelectProduct(prod);
                      }}
                      className="w-full min-h-[48px] px-2 py-1.5 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 rounded-lg cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductImage
                          src={prod.image}
                          alt={pName}
                          category={prod.category}
                          size="sm"
                          className="w-9 h-9 rounded-md border border-slate-100 shrink-0 p-0.5"
                          imgClassName="w-full h-full object-contain"
                        />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {pName}
                        </span>
                      </div>
                      <span className="text-[13px] font-bold text-slate-900 tabular-nums shrink-0">
                        {validPrice
                          ? formatRupee(getEffectiveUnitPrice(prod), lang)
                          : t('priceNotSet')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const isPickup = fulfillmentType === 'Store Pickup';
  const unifiedChipLabel = isPickup
    ? t('pickupFrom')
    : `${t('deliverTo')} · ${selectedArea}`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0078ad] text-white shadow-sm pt-safe">
      {/* Desktop Single Top Header Row (>= 768px) */}
      <div className="hidden md:block">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center gap-3 lg:gap-4">
          {/* Brand (long-press ~700ms for diagnostics) */}
          <button
            type="button"
            onClick={handleLogoClick}
            onPointerDown={handleLogoPointerDown}
            onPointerUp={clearLogoPressTimer}
            onPointerLeave={clearLogoPressTimer}
            onPointerCancel={clearLogoPressTimer}
            onContextMenu={(e) => {
              if (logoLongPressedRef.current) e.preventDefault();
            }}
            className="flex items-center gap-[10px] shrink-0 text-left min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-md cursor-pointer select-none"
          >
            <span className="w-[44px] h-[44px] rounded-[12px] overflow-hidden shrink-0 flex items-center justify-center">
              <img
                src={mangalMartLogo}
                alt="MangalMart logo"
                className="w-full h-full object-contain block"
              />
            </span>
            <span className="text-xl font-bold tracking-tight whitespace-nowrap">
              {t('brandName')}
            </span>
          </button>

          {/* Unified Fulfillment Chip */}
          <button
            type="button"
            onClick={() => onOpenFulfillment('mode')}
            aria-label={unifiedChipLabel}
            className="flex items-center gap-2 px-3 min-h-[44px] rounded-lg bg-[#0c5273] hover:bg-[#09415c] transition-colors text-left max-w-[230px] shrink-0 cursor-pointer"
          >
            {isPickup ? (
              <Store className="w-4 h-4 text-[#fbbf24] shrink-0" />
            ) : (
              <MapPin className="w-4 h-4 text-[#fbbf24] shrink-0" />
            )}
            <span className="text-[13px] font-semibold truncate">{unifiedChipLabel}</span>
            <ChevronDown className="w-4 h-4 text-sky-100 shrink-0" />
          </button>

          {/* Wide Search Bar with Suggestions & Voice Search */}
          <div ref={desktopSearchContainerRef} className="flex-1 max-w-xl relative">
            <form onSubmit={handleFormSubmit} className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused('desktop')}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={listening ? t('voiceListening') : t('searchPlaceholder')}
                aria-label={t('searchPlaceholder')}
                className={`w-full h-11 pl-10 ${
                  searchQuery && voiceSupported
                    ? 'pr-20'
                    : searchQuery || voiceSupported
                      ? 'pr-11'
                      : 'pr-3'
                } rounded-lg bg-white text-slate-900 placeholder:text-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-[#fbbf24]`}
              />
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label={t('searchClear')}
                    className="min-w-[40px] min-h-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={startVoiceSearch}
                    aria-label={t('voiceSearchLabel')}
                    className={`min-w-[40px] min-h-[44px] flex items-center justify-center rounded-r-lg cursor-pointer ${
                      listening
                        ? 'text-red-600 animate-pulse'
                        : 'text-[#0078ad] hover:text-[#0c5273]'
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </form>
            {renderSuggestionsDropdown('desktop')}
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center gap-3.5 shrink-0 text-sm font-semibold">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap shrink-0 min-h-[44px] px-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'home'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navHome')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className={`whitespace-nowrap shrink-0 min-h-[44px] px-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'products' || currentPage === 'product-detail'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navProducts')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`whitespace-nowrap shrink-0 min-h-[44px] px-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'orders'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navOrders')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label={t('navProfile')}
              className={`whitespace-nowrap shrink-0 min-h-[44px] px-1 border-b-2 transition-colors inline-flex items-center gap-1 cursor-pointer ${
                currentPage === 'profile'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>{user ? t('navProfile') : t('signIn')}</span>
            </button>
          </nav>

          {/* Desktop Language Toggle */}
          <div
            role="group"
            aria-label={t('languagePref')}
            className="inline-flex items-center bg-[#0c5273] p-1 rounded-lg shrink-0 min-h-[44px]"
          >
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              aria-pressed={lang === 'bn'}
              className={`px-2.5 min-h-[36px] rounded-md text-[13px] font-bold transition-colors cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-[#0078ad]'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={lang === 'en'}
              className={`px-2.5 min-h-[36px] rounded-md text-[13px] font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#0078ad]'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {/* Cart CTA */}
          <button
            type="button"
            onClick={() => onNavigate('cart')}
            aria-label={`${t('navCart')} (${formatNumber(cartCount, lang)})`}
            className={`relative flex items-center gap-2 px-3.5 min-h-[44px] rounded-lg font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentPage === 'cart' || currentPage === 'checkout'
                ? 'bg-[#fbbf24] text-slate-950'
                : 'bg-[#0c5273] hover:bg-[#09415c] text-white'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{t('navCart')}</span>
            {cartCount > 0 && (
              <span
                className={`ml-0.5 min-w-5 h-5 px-1.5 rounded-full bg-[#fbbf24] text-slate-950 text-[13px] font-bold flex items-center justify-center tabular-nums ${
                  popping ? 'animate-cart-pop' : ''
                }`}
              >
                {formatNumber(cartCount, lang)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Edge-to-Edge Sticky Header (< 768px) */}
      <div className="md:hidden px-3 pt-1 pb-1.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleLogoClick}
            onPointerDown={handleLogoPointerDown}
            onPointerUp={clearLogoPressTimer}
            onPointerLeave={clearLogoPressTimer}
            onPointerCancel={clearLogoPressTimer}
            onContextMenu={(e) => {
              if (logoLongPressedRef.current) e.preventDefault();
            }}
            className="flex items-center gap-[10px] shrink-0 h-10 cursor-pointer select-none"
          >
            <span className="w-[40px] h-[40px] rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center">
              <img
                src={mangalMartLogo}
                alt="MangalMart logo"
                className="w-full h-full object-contain block"
              />
            </span>
            <span className="text-[15px] font-bold tracking-tight whitespace-nowrap leading-none">
              {t('brandName')}
            </span>
          </button>

          <div className="flex-1 min-w-0 flex justify-end">
            <button
              type="button"
              onClick={() => onOpenFulfillment('mode')}
              aria-label={unifiedChipLabel}
              className="flex items-center gap-1 px-2.5 h-9 rounded-full bg-[#0c5273] hover:bg-[#09415c] transition-colors text-[12px] sm:text-[13px] font-medium min-w-0 max-w-full cursor-pointer"
            >
              {isPickup ? (
                <Store className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
              ) : (
                <MapPin className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
              )}
              {isPickup ? (
                <span className="truncate leading-none">{t('pickupFrom')}</span>
              ) : (
                <span className="flex items-center min-w-0 leading-none">
                  <span className="shrink-0 whitespace-nowrap">{t('deliverTo')} ·&nbsp;</span>
                  <span className="truncate">{selectedArea}</span>
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-sky-100 shrink-0" />
            </button>
          </div>
        </div>

        <div ref={mobileSearchContainerRef} className="relative">
          <form onSubmit={handleFormSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused('mobile')}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={listening ? t('voiceListening') : t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className={`w-full h-10 pl-9 ${
                searchQuery && voiceSupported
                  ? 'pr-20'
                  : searchQuery || voiceSupported
                    ? 'pr-11'
                    : 'pr-3'
              } rounded-lg bg-white text-slate-900 placeholder:text-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-[#fbbf24]`}
            />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={t('searchClear')}
                  className="min-w-[38px] min-h-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              {voiceSupported && (
                <button
                  type="button"
                  onClick={startVoiceSearch}
                  aria-label={t('voiceSearchLabel')}
                  className={`min-w-[38px] min-h-[40px] flex items-center justify-center rounded-r-lg cursor-pointer ${
                    listening
                      ? 'text-red-600 animate-pulse'
                      : 'text-[#0078ad] hover:text-[#0c5273]'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
            </div>
          </form>
          {renderSuggestionsDropdown('mobile')}
        </div>
      </div>
    </header>
  );
}
