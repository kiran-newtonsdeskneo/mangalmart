import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Clock,
  PackageOpen,
  Store,
  Truck,
} from 'lucide-react';
import { getCategoryVisualMeta } from '../constants/defaults';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { CategoryIcon } from '../components/ProductImage';

interface HomePageProps {
  onSelectCategory: (categoryName: string) => void;
  onSelectProduct: (product: Product) => void;
  onViewAllProducts: () => void;
  onOpenFulfillment: () => void;
}

export function HomePage({
  onSelectCategory,
  onSelectProduct,
  onViewAllProducts,
  onOpenFulfillment,
}: HomePageProps) {
  const {
    t,
    getCategoryName,
    products,
    productsLoading,
    categories,
    storeSettings,
    fulfillmentType,
    selectedArea,
  } = useStore();

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const isInteractingRef = useRef(false);

  const currentHour = new Date().getHours();
  const isBeforeCutoff = currentHour < storeSettings.sameDayCutoffHour;
  const displayHour12 =
    storeSettings.sameDayCutoffHour > 12
      ? storeSettings.sameDayCutoffHour - 12
      : storeSettings.sameDayCutoffHour;

  const slides = [
    {
      id: 'lowest-price',
      gradient: 'from-[#0078ad] to-[#0c5273]',
      title: t('slide1Title'),
      subtitle: t('slide1Sub'),
      cta: t('slide1Cta'),
      ctaClass: 'bg-[#fbbf24] hover:bg-amber-300 text-slate-950',
      icon: BadgePercent,
      iconBg: 'bg-white/15 text-[#fbbf24]',
      onClick: onViewAllProducts,
    },
    {
      id: 'store-pickup',
      gradient: 'from-[#0f766e] to-[#047857]',
      title: t('slide2Title'),
      subtitle: t('slide2Sub'),
      cta: t('slide2Cta'),
      ctaClass: 'bg-white hover:bg-emerald-50 text-emerald-900',
      icon: Store,
      iconBg: 'bg-white/15 text-emerald-100',
      onClick: onOpenFulfillment,
    },
    {
      id: 'same-day-delivery',
      gradient: 'from-[#1d4ed8] to-[#1e3a8a]',
      title: t('slide3Title'),
      subtitle: t('slide3Sub', { amount: storeSettings.freeDeliveryMinOrder }),
      cta: t('slide3Cta'),
      ctaClass: 'bg-[#fbbf24] hover:bg-amber-300 text-slate-950',
      icon: Truck,
      iconBg: 'bg-white/15 text-sky-100',
      onClick: onOpenFulfillment,
    },
  ];

  const scrollToSlide = (index: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const width = el.clientWidth;
    el.scrollTo({ left: width * index, behavior: 'smooth' });
    setActiveSlide(index);
  };

  // Auto-advance carousel every 4.5s
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isInteractingRef.current) return;
      const el = carouselRef.current;
      if (!el) return;
      setActiveSlide((prev) => {
        const next = (prev + 1) % slides.length;
        el.scrollTo({ left: el.clientWidth * next, behavior: 'smooth' });
        return next;
      });
    }, 4500);

    return () => window.clearInterval(timer);
  }, [slides.length]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeSlide && idx >= 0 && idx < slides.length) {
      setActiveSlide(idx);
    }
  };

  // Featured products first, or fallback to top-discounted products if none explicitly marked featured
  const featuredProducts = (() => {
    const explicitlyFeatured = products.filter((p) => p.featured);
    if (explicitlyFeatured.length > 0) {
      return explicitlyFeatured.slice(0, 10);
    }
    return [...products]
      .sort((a, b) => {
        const discA = a.mrp > 0 ? (a.mrp - a.price) / a.mrp : 0;
        const discB = b.mrp > 0 ? (b.mrp - b.price) / b.mrp : 0;
        return discB - discA;
      })
      .slice(0, 10);
  })();

  return (
    <div>
      {/* Clean Single-Line Delivery / Pickup Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 py-1.5 md:px-6 md:py-2 flex items-center justify-between gap-2 text-[11px] md:text-xs">
          <div className="flex items-center gap-1.5 text-slate-700 font-medium min-w-0">
            {fulfillmentType === 'Home Delivery' ? (
              <>
                <Clock className="w-3.5 h-3.5 text-[#0078ad] shrink-0" />
                <span className="whitespace-nowrap">
                  {isBeforeCutoff
                    ? t('stripSameDayBefore', { hour: displayHour12 })
                    : t('stripSameDayAfter')}
                </span>
                <span className="hidden md:inline text-slate-300">·</span>
                <span className="hidden md:inline text-[#15803d] font-semibold whitespace-nowrap">
                  {t('freeDeliveryAbove', { amount: storeSettings.freeDeliveryMinOrder })}
                </span>
              </>
            ) : (
              <>
                <Store className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                <span className="text-[#15803d] font-semibold whitespace-nowrap">
                  {t('stripPickup')}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenFulfillment}
            className="text-[#0078ad] font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <span className="hidden sm:inline">
              {fulfillmentType === 'Home Delivery' ? `${selectedArea} · ` : ''}
            </span>
            {t('change')}
          </button>
        </div>
      </div>

      {/* Tight Above-the-Fold Content Flow */}
      <div className="max-w-7xl mx-auto px-3 py-2.5 space-y-3.5 md:px-6 md:py-5 md:space-y-7">
        {/* Slim Swipeable 3-Slide Promo Banner Carousel */}
        <section aria-label="Promotions">
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            onTouchStart={() => {
              isInteractingRef.current = true;
            }}
            onTouchEnd={() => {
              window.setTimeout(() => {
                isInteractingRef.current = false;
              }, 1200);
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
                  className={`w-full shrink-0 snap-center h-[118px] md:h-[168px] bg-gradient-to-r ${slide.gradient} text-white px-4 py-3 md:px-8 md:py-6 flex items-center justify-between gap-3 relative overflow-hidden`}
                >
                  {/* Subtle decorative accent ring */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 md:w-52 md:h-52 rounded-full bg-white/8"
                  />

                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <h1 className="text-[17px] md:text-2xl font-extrabold leading-tight tracking-tight truncate">
                      {slide.title}
                    </h1>
                    <p className="text-[11px] md:text-sm text-white/90 mt-0.5 md:mt-1 truncate">
                      {slide.subtitle}
                    </p>
                    <div className="mt-2 md:mt-3.5">
                      <button
                        type="button"
                        onClick={slide.onClick}
                        className={`inline-flex items-center gap-1 px-3 py-1 md:px-4 md:py-1.5 rounded-full text-[11px] md:text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap ${slide.ctaClass}`}
                      >
                        <span>{slide.cta}</span>
                        <ArrowRight className="w-3 h-3 md:w-3.5 md:h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Decorative Icon Badge on Right */}
                  <div
                    className={`w-14 h-14 md:w-20 md:h-20 rounded-2xl ${slide.iconBg} flex items-center justify-center shrink-0 backdrop-blur-[2px] border border-white/15 shadow-xs`}
                  >
                    <Icon className="w-7 h-7 md:w-10 md:h-10" strokeWidth={1.85} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tiny Pagination Dots */}
          <div className="flex items-center justify-center gap-1.5 mt-2">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => scrollToSlide(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  activeSlide === idx
                    ? 'w-5 bg-[#0078ad]'
                    : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </section>

        {/* Compact 4-Column Mobile / 8-Column Desktop Category Grid */}
        <section>
          <div className="flex items-center justify-between mb-2 md:mb-3">
            <h2 className="text-[15px] md:text-xl font-bold text-slate-900">
              {t('shopByCategory')}
            </h2>
            <button
              type="button"
              onClick={onViewAllProducts}
              className="text-xs md:text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-0.5 cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 md:grid-cols-8 gap-2 md:gap-3">
            {categories.map((cat) => {
              const visual = getCategoryVisualMeta(cat.name);

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.name)}
                  className="group p-1.5 md:p-2 rounded-xl bg-white border border-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#0078ad]/40 flex flex-col items-center text-center active:scale-[0.98] transition-all cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 md:w-13 md:h-13 mx-auto rounded-xl flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${visual.accentBg} ${visual.accentText}`}
                  >
                    <CategoryIcon category={cat.name} className="w-5 h-5 md:w-6 md:h-6" />
                  </div>
                  <span className="text-[10.5px] md:text-xs font-semibold leading-tight text-slate-800 mt-1 line-clamp-2">
                    {getCategoryName(cat)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Best Deals / Featured Section (Immediately Visible Above the Fold) */}
        <section>
          <div className="flex items-center justify-between mb-2 md:mb-3.5">
            <h2 className="text-[15px] md:text-xl font-bold text-slate-900">
              {t('bestDeals')}
            </h2>
            <button
              type="button"
              onClick={onViewAllProducts}
              className="text-xs md:text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-0.5 cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-xl p-2 md:p-3 space-y-2 animate-pulse"
                >
                  <div className="h-28 md:h-36 bg-slate-100 rounded-lg" />
                  <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                  <div className="h-8 bg-slate-100 rounded-lg" />
                </div>
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-10 text-center">
              <PackageOpen className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm md:text-base font-bold text-slate-800">
                {t('storeEmptyTitle')}
              </h3>
              <p className="text-xs md:text-sm text-slate-500 mt-1">{t('storeEmptyDesc')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          )}
        </section>

        {/* All Essentials Grid */}
        {!productsLoading && products.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-2 md:mb-3.5">
              <h2 className="text-[15px] md:text-xl font-bold text-slate-900">
                {t('allEssentials')}
              </h2>
              <button
                type="button"
                onClick={onViewAllProducts}
                className="text-xs md:text-sm font-semibold text-[#0078ad] hover:underline inline-flex items-center gap-0.5 cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
              >
                <span>{t('viewAll')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
              {products.slice(0, 15).map((product) => (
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
