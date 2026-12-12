import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgePercent,
  PackageOpen,
  RefreshCw,
  Sparkles,
  Store,
  Truck,
  WifiOff,
} from 'lucide-react';
import { getDiagnosticsCopy } from '../constants/diagnosticsCopy';
import { getCategoryVisualMeta } from '../constants/defaults';
import { useStore } from '../context/StoreContext';
import { formatTimeOfDay } from '../utils/format';
import { getStoreOpenStatus, isDealProduct } from '../utils/pricing';
import type { Category, Product } from '../types';
import { DealCard } from '../components/DealCard';
import { OffersCouponsSection } from '../components/OffersCouponsSection';
import { ProductCard } from '../components/ProductCard';
import { CategoryIcon } from '../components/ProductImage';

interface HomePageProps {
  onSelectCategory: (categoryName: string) => void;
  onSelectProduct: (product: Product) => void;
  onViewAllProducts: () => void;
  onOpenFulfillment?: (focus?: 'area' | 'mode') => void;
}

function CategoryTile({
  cat,
  label,
  onClick,
}: {
  cat: Category;
  label: string;
  onClick: () => void;
}) {
  const visual = getCategoryVisualMeta(cat.name);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [cat.image]);

  const showImg = Boolean(cat.image && cat.image.trim() && !imgFailed);

  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[84px] p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs hover:border-[#0078ad]/50 flex flex-col items-center text-center active:scale-[0.98] transition-all cursor-pointer"
    >
      <div
        className={`w-11 h-11 md:w-14 md:h-14 mx-auto rounded-xl overflow-hidden flex items-center justify-center ${visual.accentBg} ${visual.accentText}`}
      >
        {showImg ? (
          <img
            src={cat.image}
            alt={label}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <CategoryIcon category={cat.name} className="w-6 h-6 md:w-7 md:h-7" />
        )}
      </div>
      <span className="text-[13px] font-semibold leading-snug text-slate-800 mt-1.5 line-clamp-2">
        {label}
      </span>
    </button>
  );
}

export function HomePage({
  onSelectCategory,
  onSelectProduct,
  onViewAllProducts,
}: HomePageProps) {
  const {
    lang,
    t,
    getCategoryName,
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
    firebaseConfigError,
    fulfillmentType,
  } = useStore();

  const diagCopy = getDiagnosticsCopy(lang);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const dealsSectionRef = useRef<HTMLElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const isInteractingRef = useRef(false);

  const storeStatus = getStoreOpenStatus(storeSettings);
  const currentHour = new Date().getHours();
  const isBeforeCutoff =
    storeStatus.isOpen && currentHour < storeSettings.sameDayCutoffHour;
  const cutoffTimeText = formatTimeOfDay(storeSettings.sameDayCutoffHour, 0, lang);
  const rawOpenTime = formatTimeOfDay(storeStatus.openHour, 0, lang);
  const openTimeText =
    lang === 'bn' && rawOpenTime.endsWith('টা') ? `${rawOpenTime}য়` : rawOpenTime;

  const slimDeliveryText =
    fulfillmentType === 'Home Delivery'
      ? isBeforeCutoff
        ? t('stripSameDayCompactBefore', { time: cutoffTimeText })
        : t('stripSameDayCompactAfter')
      : t('stripPickup');

  const scrollToDeals = () => {
    if (dealsSectionRef.current) {
      dealsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onViewAllProducts();
    }
  };

  const riceCat = categories[0]?.name || 'চাল ও ডাল';
  const oilCat = categories[1]?.name || 'তেল ও মসলা';

  const slides = useMemo(() => {
    const pickupSlide = {
      id: 'store-pickup',
      gradient: 'from-[#0f766e] to-[#047857]',
      title: t('slidePickupTitle'),
      subtitle: t('slidePickupSub'),
      cta: t('slidePickupCta'),
      ctaClass: 'bg-white hover:bg-emerald-50 text-emerald-950',
      icon: Store,
      iconBg: 'bg-white/15 text-emerald-50',
      onClick: () => onSelectCategory(oilCat),
    };

    const deliverySlide = {
      id: 'same-day-delivery',
      gradient: 'from-[#0078ad] to-[#0c5273]',
      title: t('slideDeliveryTitle'),
      subtitle: t('slideDeliverySub', { amount: storeSettings.freeDeliveryMin }),
      cta: t('slideDeliveryCta'),
      ctaClass: 'bg-[#fbbf24] hover:bg-amber-300 text-slate-950',
      icon: Truck,
      iconBg: 'bg-white/15 text-sky-50',
      onClick: () => onSelectCategory(riceCat),
    };

    const dealsSlide = {
      id: 'best-deals',
      gradient: 'from-[#1d4ed8] to-[#1e3a8a]',
      title: t('slideDealsTitle'),
      subtitle: t('slideDealsSub'),
      cta: t('slideDealsCta'),
      ctaClass: 'bg-[#fbbf24] hover:bg-amber-300 text-slate-950',
      icon: BadgePercent,
      iconBg: 'bg-white/15 text-[#fbbf24]',
      onClick: scrollToDeals,
    };

    return fulfillmentType === 'Store Pickup'
      ? [pickupSlide, dealsSlide, deliverySlide]
      : [deliverySlide, dealsSlide, pickupSlide];
  }, [fulfillmentType, storeSettings.freeDeliveryMin, t, riceCat, oilCat]);

  const scrollToSlide = (index: number) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollTo({ left: el.clientWidth * index, behavior: 'smooth' });
    setActiveSlide(index);
  };

  useEffect(() => {
    if (productsLoading) return;
    const timer = window.setInterval(() => {
      if (isInteractingRef.current) return;
      const el = carouselRef.current;
      if (!el) return;
      setActiveSlide((prev) => {
        const next = (prev + 1) % slides.length;
        el.scrollTo({ left: el.clientWidth * next, behavior: 'smooth' });
        return next;
      });
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slides.length, productsLoading]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeSlide && idx >= 0 && idx < slides.length) {
      setActiveSlide(idx);
    }
  };

  const { unlockDealProducts, discountedDeals, remainingEssentials } = useMemo(() => {
    const unlockDeals = products.filter((p) => isDealProduct(p));
    const regular = products.filter((p) => !isDealProduct(p));

    const discounted = regular
      .filter((p) => p.price > 0 && p.mrp > p.price)
      .sort((a, b) => {
        const discA = (a.mrp - a.price) / a.mrp;
        const discB = (b.mrp - b.price) / b.mrp;
        return discB - discA;
      })
      .slice(0, 10);

    const dealIds = new Set<string>([
      ...unlockDeals.map((p) => p.id),
      ...discounted.map((p) => p.id),
    ]);

    const remaining = regular.filter((p) => !dealIds.has(p.id));

    return {
      unlockDealProducts: unlockDeals,
      discountedDeals: discounted,
      remainingEssentials: remaining,
    };
  }, [products]);

  const unconfiguredZeroCount = useMemo(
    () => products.filter((p) => !isDealProduct(p) && p.price <= 0).length,
    [products]
  );

  const showDealsFallbackNotice =
    !productsLoading &&
    unlockDealProducts.length === 0 &&
    (Boolean(firebaseConfigError) ||
      productsError ||
      storeSettingsStatus === 'error' ||
      storeSettingsStatus === 'missing' ||
      products.length > 0);

  const hasDealsSection =
    unlockDealProducts.length > 0 || discountedDeals.length > 0 || showDealsFallbackNotice;
  const showOfflineOrError = (isOffline || productsError) && products.length === 0;

  return (
    <div>
      {/* Slim Single-Line Store Status & Delivery Info Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 md:px-6 h-8 flex items-center gap-2 text-[12px] md:text-[13px] font-medium text-[#334155] whitespace-nowrap overflow-hidden">
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                storeStatus.isOpen ? 'bg-emerald-600' : 'bg-red-600'
              }`}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#1e293b]">
              {storeStatus.isOpen
                ? t('storeStatusOpenShort')
                : t('storeStatusClosedShort', { time: openTimeText })}
            </span>
          </span>

          <span className="text-slate-400 shrink-0" aria-hidden="true">
            ·
          </span>

          <span className="min-w-0 truncate">{slimDeliveryText}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 py-2.5 space-y-4 md:px-6 md:py-5 md:space-y-7">
        {/* Backend Config / Store Settings Alert */}
        {firebaseConfigError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 flex items-start gap-2.5 text-[13px] text-red-800"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold">{diagCopy.backendConfigErrorTitle}</p>
              <p>{diagCopy.backendConfigErrorDesc}</p>
            </div>
          </div>
        )}

        {!firebaseConfigError &&
          (storeSettingsStatus === 'missing' || storeSettingsStatus === 'error') && (
            <div
              role="status"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start justify-between gap-3 text-[13px] text-amber-900"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-bold">
                    {storeSettingsStatus === 'missing'
                      ? diagCopy.settingsMissingTitle
                      : diagCopy.settingsErrorTitle}
                  </p>
                  <p className="text-amber-900/90">
                    {storeSettingsStatus === 'missing'
                      ? diagCopy.settingsMissingDesc
                      : diagCopy.settingsErrorDesc}
                  </p>
                  {storeSettingsError && (
                    <p className="text-[11px] font-mono text-amber-950/75 mt-0.5 break-all">
                      {storeSettingsError}
                    </p>
                  )}
                </div>
              </div>
              {storeSettingsStatus === 'error' && (
                <button
                  type="button"
                  onClick={retryLoadProducts}
                  className="px-3 min-h-[36px] rounded-lg bg-amber-200/80 hover:bg-amber-200 text-amber-950 text-xs font-bold shrink-0 cursor-pointer"
                >
                  {diagCopy.retryBtn}
                </button>
              )}
            </div>
          )}

        {/* Offline / Firestore Load Error Screen with Retry */}
        {showOfflineOrError && !productsLoading && (
          <div
            role="alert"
            className="bg-white border border-red-200 rounded-2xl p-6 text-center space-y-3"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
              <WifiOff className="w-6 h-6" />
            </div>
            <h2 className="text-base md:text-lg font-bold text-slate-900">
              {isOffline ? t('offlineTitle') : t('loadErrorTitle')}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {isOffline ? t('offlineDesc') : t('loadErrorDesc')}
            </p>
            {productsErrorDetail && (
              <p className="text-xs font-mono text-red-700 max-w-md mx-auto break-all">
                {productsErrorDetail}
              </p>
            )}
            <button
              type="button"
              onClick={retryLoadProducts}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('retry')}</span>
            </button>
          </div>
        )}

        {/* Slim Swipeable Promo Banner Carousel (with Loading Skeleton) */}
        <section aria-label="Promotions">
          {productsLoading ? (
            <div className="h-[112px] md:h-[168px] rounded-2xl bg-slate-200 animate-pulse" />
          ) : (
            <>
              <div
                ref={carouselRef}
                dir="ltr"
                onScroll={handleCarouselScroll}
                onTouchStart={() => {
                  isInteractingRef.current = true;
                }}
                onTouchEnd={() => {
                  window.setTimeout(() => {
                    isInteractingRef.current = false;
                  }, 1500);
                }}
                onMouseEnter={() => {
                  isInteractingRef.current = true;
                }}
                onMouseLeave={() => {
                  isInteractingRef.current = false;
                }}
                className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar rounded-2xl"
              >
                {slides.map((slide) => {
                  const Icon = slide.icon;
                  return (
                    <div
                      key={slide.id}
                      className={`w-full shrink-0 snap-center min-h-[112px] md:min-h-[168px] bg-gradient-to-r ${slide.gradient} text-white px-4 py-2.5 md:px-8 md:py-5 flex items-center justify-between gap-3 relative overflow-hidden`}
                    >
                      <div className="min-w-0 flex-1 flex flex-col justify-center">
                        <h1 className="text-[18px] sm:text-xl md:text-[26px] font-extrabold leading-tight tracking-tight line-clamp-2">
                          {slide.title}
                        </h1>
                        <p className="text-[12.5px] sm:text-[13px] md:text-base text-white/95 leading-snug mt-0.5 md:mt-1 line-clamp-2">
                          {slide.subtitle}
                        </p>
                        <div className="mt-2 md:mt-3">
                          <button
                            type="button"
                            onClick={slide.onClick}
                            className={`inline-flex items-center gap-1 px-3.5 min-h-[34px] md:min-h-[44px] rounded-full text-[13px] md:text-sm font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap ${slide.ctaClass}`}
                          >
                            <span>{slide.cta}</span>
                            <ArrowRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
                          </button>
                        </div>
                      </div>

                      <div
                        className={`w-12 h-12 md:w-20 md:h-20 rounded-2xl ${slide.iconBg} flex items-center justify-center shrink-0 border border-white/20`}
                      >
                        <Icon className="w-6 h-6 md:w-10 md:h-10" strokeWidth={1.85} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-1 mt-1">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => scrollToSlide(idx)}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all ${
                        activeSlide === idx
                          ? 'w-5 bg-[#0078ad]'
                          : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Category Tiles */}
        <section>
          <div className="flex items-center justify-between mb-2 md:mb-3">
            <h2 className="text-base md:text-xl font-bold text-slate-900">
              {t('shopByCategory')}
            </h2>
            <button
              type="button"
              onClick={onViewAllProducts}
              className="min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-4 md:grid-cols-8 gap-2 md:gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="p-2 rounded-xl bg-white border border-slate-200 animate-pulse flex flex-col items-center space-y-2"
                >
                  <div className="w-11 h-11 md:w-14 md:h-14 rounded-xl bg-slate-100" />
                  <div className="h-3 w-12 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 md:grid-cols-8 gap-2 md:gap-3">
              {categories.map((cat) => (
                <CategoryTile
                  key={cat.id}
                  cat={cat}
                  label={getCategoryName(cat)}
                  onClick={() => onSelectCategory(cat.name)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Live Offers & Coupons Strip */}
        <OffersCouponsSection />

        {/* Deals Section (Unlock Deals + Discounted Regular Deals ONLY) */}
        {(productsLoading || hasDealsSection) && (
          <section ref={dealsSectionRef} id="deals-section" className="space-y-4">
            {!productsLoading && unlockDealProducts.length > 0 && (
              <div className="rounded-2xl bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70 border border-amber-200 p-3 md:p-4">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base md:text-lg font-bold text-slate-900 leading-tight truncate">
                      {t('unlockDealsTitle')}
                    </h2>
                    <p className="text-[13px] text-slate-600 truncate">
                      {t('unlockDealsSubtitle')}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 md:gap-3.5 overflow-x-auto no-scrollbar pb-0.5">
                  {unlockDealProducts.map((dealProduct) => (
                    <DealCard
                      key={dealProduct.id}
                      product={dealProduct}
                      onSelect={onSelectProduct}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}

            {showDealsFallbackNotice && (
              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 md:p-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-sm md:text-base font-bold text-slate-900">
                      {productsError || firebaseConfigError
                        ? diagCopy.dealsLoadErrorTitle
                        : diagCopy.dealsEmptyNoticeTitle}
                    </h2>
                    <p className="text-[13px] text-slate-700">
                      {productsError || firebaseConfigError
                        ? diagCopy.dealsLoadErrorDesc
                        : diagCopy.dealsEmptyNoticeDesc}
                    </p>
                    {unconfiguredZeroCount > 0 && (
                      <p className="text-[12px] font-semibold text-amber-900">
                        {diagCopy.dealsUnconfiguredZeroHint} ({unconfiguredZeroCount})
                      </p>
                    )}
                  </div>
                </div>
                {productsError && !firebaseConfigError && (
                  <button
                    type="button"
                    onClick={retryLoadProducts}
                    className="px-3 min-h-[36px] rounded-lg bg-[#0078ad] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {diagCopy.retryBtn}
                  </button>
                )}
              </div>
            )}

            {(productsLoading || discountedDeals.length > 0) && (
              <div>
                <div className="flex items-center justify-between mb-2 md:mb-3.5">
                  <h2 className="text-base md:text-xl font-bold text-slate-900">
                    {t('bestDeals')}
                  </h2>
                  <button
                    type="button"
                    onClick={onViewAllProducts}
                    className="min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>{t('viewAll')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {productsLoading ? (
                  <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div
                        key={i}
                        className="bg-white border border-slate-200 rounded-xl p-2.5 md:p-3 space-y-2.5 animate-pulse"
                      >
                        <div className="aspect-square bg-slate-100 rounded-lg" />
                        <div className="h-4 bg-slate-100 rounded w-4/5" />
                        <div className="h-3.5 bg-slate-100 rounded w-1/2" />
                        <div className="h-11 bg-slate-100 rounded-lg" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
                    {discountedDeals.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onSelect={onSelectProduct}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Store Empty State */}
        {!productsLoading && !showOfflineOrError && products.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-10 text-center">
            <PackageOpen className="w-10 h-10 text-slate-500 mx-auto mb-2" />
            <h3 className="text-base font-bold text-slate-900">{t('storeEmptyTitle')}</h3>
            <p className="text-sm text-slate-600 mt-1">{t('storeEmptyDesc')}</p>
          </div>
        )}

        {/* All Daily Essentials */}
        {!productsLoading && remainingEssentials.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-2 md:mb-3.5">
              <h2 className="text-base md:text-xl font-bold text-slate-900">
                {t('allEssentials')}
              </h2>
              <button
                type="button"
                onClick={onViewAllProducts}
                className="min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>{t('viewAll')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
              {remainingEssentials.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
