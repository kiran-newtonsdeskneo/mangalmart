import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  Share2,
  ShoppingCart,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../i18n';
import type { Product } from '../types';
import { ProductImage } from '../components/ProductImage';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  product: Product;
  onBack: () => void;
  onBuyNow: () => void;
  onSelectProduct: (product: Product) => void;
}

export function ProductDetailPage({
  product,
  onBack,
  onBuyNow,
  onSelectProduct,
}: ProductDetailPageProps) {
  const {
    t,
    getProductName,
    products,
    storeSettings,
    addToCart,
    showToast,
  } = useStore();

  // Always prefer live snapshot version of the product
  const liveProduct = products.find((p) => p.id === product.id) || product;

  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [liveProduct.id]);

  const displayName = getProductName(liveProduct);
  const outOfStock = liveProduct.stock <= 0;
  const savings = Math.max(0, liveProduct.mrp - liveProduct.price);
  const discountPct =
    liveProduct.mrp > liveProduct.price
      ? Math.round(((liveProduct.mrp - liveProduct.price) / liveProduct.mrp) * 100)
      : 0;

  const handleAddToCart = () => {
    const added = addToCart(liveProduct, qty);
    if (added) {
      showToast(t('addedToCart'), 'success');
    }
  };

  const handleBuyNow = () => {
    const added = addToCart(liveProduct, qty);
    if (added) {
      onBuyNow();
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(liveProduct.id)}`;
    const shareData = {
      title: `${displayName} — ${t('brandName')}`,
      text: `${displayName} (${formatRupee(liveProduct.price)}) — ${t('brandName')}`,
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User dismissed share sheet or share API blocked in iframe
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(t('linkCopied'), 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(shareUrl, 'info');
    }
  };

  const relatedProducts = products
    .filter((p) => p.id !== liveProduct.id && p.category === liveProduct.category)
    .slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7 md:space-y-8 pb-16 md:pb-0">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs md:text-sm font-semibold text-slate-600 hover:text-[#0078ad] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back')}</span>
      </button>

      {/* Main Side-by-Side Product Layout */}
      <div className="bg-white border border-slate-200 rounded-xl md:rounded-2xl p-3 sm:p-5 lg:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 lg:gap-10 items-start">
          {/* Left: Product Photo */}
          <div className="md:col-span-5">
            <div className="relative h-56 sm:h-72 md:h-auto md:aspect-square rounded-xl border border-slate-100 bg-slate-50/70 overflow-hidden flex items-center justify-center p-4 md:p-6">
              <ProductImage
                src={liveProduct.image}
                alt={displayName}
                category={liveProduct.category}
                size="lg"
                className="w-full h-full rounded-lg"
                imgClassName="w-full h-full object-contain"
              />
              {discountPct > 0 && (
                <span className="absolute top-2.5 left-2.5 bg-[#15803d] text-white text-[10px] md:text-xs font-bold px-2 py-0.5 rounded tabular-nums">
                  {discountPct}% {t('off')}
                </span>
              )}
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="md:col-span-7 flex flex-col space-y-3.5 md:space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] md:text-xs text-slate-500 font-medium flex-wrap">
                  {liveProduct.category && <span>{liveProduct.category}</span>}
                  {liveProduct.variant && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{liveProduct.variant}</span>
                    </>
                  )}
                  {liveProduct.isLoose && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t('looseItem')}</span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1 px-2.5 h-7 md:h-8 rounded-lg border border-slate-200 text-[11px] md:text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#15803d]" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                  <span>{t('shareProduct')}</span>
                </button>
              </div>

              <h1 className="mt-1.5 text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 leading-snug">
                {displayName}
              </h1>

              <div className="mt-1.5 text-xs md:text-sm font-semibold">
                {outOfStock ? (
                  <span className="text-red-600">{t('outOfStock')}</span>
                ) : liveProduct.stock <= 5 ? (
                  <span className="text-amber-700">
                    {t('lowStock', { count: liveProduct.stock })}
                  </span>
                ) : (
                  <span className="text-[#15803d]">{t('inStock')}</span>
                )}
              </div>
            </div>

            {/* Pricing Block */}
            <div className="p-3 md:p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 tabular-nums">
                  {formatRupee(liveProduct.price)}
                </span>
                {liveProduct.mrp > liveProduct.price && (
                  <span className="text-xs sm:text-sm text-slate-400 line-through tabular-nums">
                    MRP {formatRupee(liveProduct.mrp)}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="text-xs sm:text-sm font-bold text-[#15803d] tabular-nums">
                    {discountPct}% {t('off')}
                  </span>
                )}
              </div>

              {savings > 0 && (
                <p className="text-xs sm:text-sm font-semibold text-[#15803d] tabular-nums">
                  {t('saveAmount', { amount: Math.round(savings) })}
                </p>
              )}
            </div>

            {/* Quantity & Desktop Action Buttons */}
            <div className="space-y-3">
              {!outOfStock && (
                <div className="flex items-center gap-3">
                  <span className="text-xs md:text-sm font-semibold text-slate-700">
                    {t('quantity')}:
                  </span>
                  <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    </button>
                    <span className="w-10 md:w-12 text-center text-sm font-bold text-slate-900 tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(liveProduct.stock, q + 1))}
                      disabled={qty >= liveProduct.stock}
                      aria-label="Increase quantity"
                      className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Desktop / Tablet inline action buttons */}
              <div className="hidden md:grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAddToCart}
                  className="h-11 px-5 rounded-xl border-2 border-[#0078ad] bg-white hover:bg-sky-50 text-[#0078ad] disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{outOfStock ? t('outOfStock') : t('addToCart')}</span>
                </button>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleBuyNow}
                  className="h-11 px-5 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white disabled:bg-slate-200 disabled:text-slate-400 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Zap className="w-4 h-4" />
                  <span>{t('buyNow')}</span>
                </button>
              </div>
            </div>

            {/* Delivery & Pickup Promise */}
            <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50">
                <Truck className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">{t('homeDeliveryTitle')}</p>
                  <p className="mt-0.5 text-[11px] md:text-xs">
                    {t('freeDeliveryAbove', { amount: storeSettings.freeDeliveryMinOrder })}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50">
                <Store className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">
                    {t('storePickupTitle')} · ₹0
                  </p>
                  <p className="mt-0.5 text-[11px] md:text-xs">{t('promisePickup')}</p>
                </div>
              </div>
            </div>

            {/* Description */}
            {liveProduct.description && (
              <div className="pt-3 border-t border-slate-200">
                <h2 className="text-xs md:text-sm font-bold text-slate-900 mb-1">
                  {t('productDetails')}
                </h2>
                <p className="text-xs md:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {liveProduct.description}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-2.5 md:space-y-4">
          <h2 className="text-[15px] md:text-xl font-bold text-slate-900">
            {t('allEssentials')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Action Bar (Above Fixed Bottom Nav) */}
      <div className="md:hidden fixed bottom-14 inset-x-0 z-30 bg-white border-t border-slate-200 px-3 py-2 flex items-center gap-2 shadow-[0_-2px_8px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          disabled={outOfStock}
          onClick={handleAddToCart}
          className="flex-1 h-10 px-3 rounded-lg border-2 border-[#0078ad] bg-white text-[#0078ad] disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>{outOfStock ? t('outOfStock') : t('addToCart')}</span>
        </button>

        <button
          type="button"
          disabled={outOfStock}
          onClick={handleBuyNow}
          className="flex-1 h-10 px-3 rounded-lg bg-[#0078ad] hover:bg-[#0c5273] text-white disabled:bg-slate-200 disabled:text-slate-400 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{t('buyNow')}</span>
        </button>
      </div>
    </div>
  );
}
