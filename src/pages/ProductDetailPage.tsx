import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Lock,
  Minus,
  Plus,
  Share2,
  ShoppingCart,
  Sparkles,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatNumber,
  formatPercent,
  formatRupee,
  formatUnit,
} from '../utils/format';
import {
  getDealEligibility,
  getNormalDiscountPercent,
  isDealProduct,
  isRegularProductPriceValid,
} from '../utils/pricing';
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
    lang,
    t,
    getProductName,
    products,
    storeSettings,
    addToCart,
    updateCartQty,
    getItemQty,
    cartTotals,
    showToast,
  } = useStore();

  const liveProduct = products.find((p) => p.id === product.id) || product;

  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [liveProduct.id]);

  const displayName = getProductName(liveProduct);
  const alternateName =
    lang === 'bn'
      ? liveProduct.nameEn?.trim()
      : (liveProduct.nameBn?.trim() || liveProduct.name.trim());
  const showAlternateName =
    Boolean(alternateName) &&
    alternateName!.toLowerCase() !== displayName.trim().toLowerCase();

  const unitLabel = formatUnit(liveProduct.variant, lang);
  const isDeal = isDealProduct(liveProduct);
  const hasValidPrice = isDeal || isRegularProductPriceValid(liveProduct);
  const dealEligibility = isDeal
    ? getDealEligibility(liveProduct, cartTotals.qualifyingAmount)
    : null;
  const inCartQty = getItemQty(liveProduct.id);

  const outOfStock = liveProduct.stock <= 0;
  const maxAddableQty =
    isDeal && dealEligibility
      ? Math.max(0, dealEligibility.maxAllowedQty - inCartQty)
      : liveProduct.stock;
  const isDealLocked = Boolean(isDeal && dealEligibility && !dealEligibility.unlocked);
  const isDealUnavailable = Boolean(
    isDeal &&
      dealEligibility &&
      (!dealEligibility.enabled ||
        !dealEligibility.withinDateWindow ||
        !dealEligibility.hasStock)
  );
  const actionDisabled =
    outOfStock ||
    !hasValidPrice ||
    isDealLocked ||
    isDealUnavailable ||
    (isDeal && maxAddableQty <= 0);

  const displayPrice =
    isDeal && dealEligibility ? dealEligibility.dealPrice : liveProduct.price;
  const savings = hasValidPrice ? Math.max(0, liveProduct.mrp - displayPrice) : 0;
  const discountPct = isDeal
    ? 0
    : getNormalDiscountPercent(liveProduct.mrp, liveProduct.price);

  const handleAddToCart = () => {
    const added = addToCart(liveProduct, qty);
    if (added) {
      showToast(t('addedToCart'), 'success');
    }
  };

  const handleBuyNow = () => {
    if (isDeal && cartTotals.regularItemCount === 0) {
      showToast(t('errDealOnlyOrder'), 'info');
      return;
    }
    if (inCartQty > 0) {
      onBuyNow();
      return;
    }
    const added = addToCart(liveProduct, qty);
    if (added) {
      onBuyNow();
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(liveProduct.id)}`;
    const priceLabel =
      isDeal && displayPrice === 0
        ? t('freeBadge')
        : formatRupee(displayPrice, lang);
    const shareData = {
      title: `${displayName} — ${t('brandName')}`,
      text: `${displayName} (${priceLabel}) — ${t('brandName')}`,
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User dismissed or blocked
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
    .filter(
      (p) =>
        p.id !== liveProduct.id &&
        !isDealProduct(p) &&
        p.category === liveProduct.category
    )
    .slice(0, 6);

  const primaryBtnLabel = !hasValidPrice
    ? t('priceNotSet')
    : isDealLocked
      ? t('addMoreToUnlock', {
          amount: Math.ceil(dealEligibility?.remainingToUnlock ?? 0),
        })
      : outOfStock
        ? t('outOfStock')
        : isDeal && maxAddableQty <= 0
          ? t('dealMaxQtyReached', { max: dealEligibility?.maxAllowedQty ?? 1 })
          : t('addToCart');

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 space-y-5 md:px-6 md:py-7 md:space-y-8 pb-20 md:pb-0">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-[#0078ad] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back')}</span>
      </button>

      {/* Main Side-by-Side Product Layout */}
      <div className="bg-white border border-slate-200 rounded-xl md:rounded-2xl p-3.5 sm:p-5 lg:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 lg:gap-10 items-start">
          {/* Left: Square Product Photo */}
          <div className="md:col-span-5">
            <div className="relative aspect-square rounded-xl border border-slate-100 bg-slate-50 overflow-hidden flex items-center justify-center p-4 md:p-6">
              <ProductImage
                src={liveProduct.image}
                alt={displayName}
                category={liveProduct.category}
                size="lg"
                className="w-full h-full rounded-lg"
                imgClassName="w-full h-full object-contain"
              />
              {discountPct > 0 && (
                <span className="absolute top-3 left-3 bg-[#15803d] text-white text-[13px] font-bold px-2.5 py-0.5 rounded tabular-nums">
                  {formatPercent(discountPct, lang)} {t('off')}
                </span>
              )}
              {isDeal && dealEligibility && (
                <span className="absolute top-3 left-3 bg-[#fbbf24] text-slate-950 text-[13px] font-extrabold px-2.5 py-0.5 rounded flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {dealEligibility.dealPrice === 0
                      ? t('freeBadge')
                      : t('onlyPriceBadge', {
                          price: formatRupee(dealEligibility.dealPrice, lang),
                        })}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="md:col-span-7 flex flex-col space-y-4 md:space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] text-slate-600 font-medium flex-wrap">
                  {isDeal && (
                    <span className="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded">
                      {t('dealBadge')}
                    </span>
                  )}
                  {liveProduct.brand && (
                    <span className="font-bold text-slate-800">{liveProduct.brand}</span>
                  )}
                  {liveProduct.category && <span>{liveProduct.category}</span>}
                  {unitLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{unitLabel}</span>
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
                  aria-label={t('shareProduct')}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-slate-300 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-[#15803d]" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  <span>{t('shareProduct')}</span>
                </button>
              </div>

              <h1 className="mt-1.5 text-xl sm:text-2xl lg:text-[28px] font-bold text-slate-900 leading-snug">
                {displayName}
              </h1>
              {showAlternateName && (
                <p className="text-sm text-slate-600 mt-0.5">{alternateName}</p>
              )}

              <div className="mt-2 text-sm font-semibold">
                {!hasValidPrice ? (
                  <span className="text-amber-800">{t('priceNotSet')}</span>
                ) : outOfStock ? (
                  <span className="text-red-700">{t('outOfStock')}</span>
                ) : liveProduct.stock <= 5 ? (
                  <span className="text-amber-800">{t('lowStock')}</span>
                ) : (
                  <span className="text-[#15803d]">{t('inStock')}</span>
                )}
              </div>
            </div>

            {/* Pricing Block */}
            <div className="p-3.5 md:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              {!hasValidPrice ? (
                <p className="text-base font-bold text-amber-800">{t('priceNotSet')}</p>
              ) : (
                <>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-2xl md:text-3xl font-bold text-slate-900 tabular-nums">
                      {isDeal && displayPrice === 0
                        ? t('freeBadge')
                        : formatRupee(displayPrice, lang)}
                    </span>
                    {liveProduct.mrp > displayPrice && (
                      <span className="text-sm text-slate-600 line-through tabular-nums">
                        MRP {formatRupee(liveProduct.mrp, lang)}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="text-sm font-bold text-[#15803d] tabular-nums">
                        {formatPercent(discountPct, lang)} {t('off')}
                      </span>
                    )}
                    {isDeal && dealEligibility && (
                      <span className="text-sm font-bold text-[#15803d]">
                        {dealEligibility.dealPrice === 0
                          ? t('freeBadge')
                          : t('onlyPriceBadge', {
                              price: formatRupee(dealEligibility.dealPrice, lang),
                            })}
                      </span>
                    )}
                  </div>

                  {savings > 0 && (
                    <p className="text-sm font-semibold text-[#15803d] tabular-nums">
                      {t('saveAmount', { amount: Math.round(savings) })}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Deal Lock Progress Banner */}
            {isDeal && dealEligibility && isDealLocked && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {t('dealLockedNotice', {
                      amount: Math.ceil(dealEligibility.remainingToUnlock),
                    })}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-amber-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0078ad] transition-all duration-300"
                    style={{ width: `${dealEligibility.progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Quantity / Live Cart Stepper & Desktop Action Buttons */}
            <div className="space-y-3">
              {inCartQty > 0 && hasValidPrice && !outOfStock ? (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-semibold text-slate-700">
                    {t('quantity')}:
                  </span>
                  <div className="inline-flex items-center rounded-xl bg-[#0078ad] text-white overflow-hidden min-h-[44px]">
                    <button
                      type="button"
                      onClick={() => updateCartQty(liveProduct.id, inCartQty - 1)}
                      aria-label="Decrease quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#0c5273] transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center text-sm font-bold tabular-nums">
                      {formatNumber(inCartQty, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(liveProduct.id, inCartQty + 1)}
                      disabled={
                        isDeal && dealEligibility
                          ? inCartQty >= dealEligibility.maxAllowedQty
                          : inCartQty >= liveProduct.stock
                      }
                      aria-label="Increase quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#0c5273] disabled:opacity-45 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                !actionDisabled && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-700">
                      {t('quantity')}:
                    </span>
                    <div className="inline-flex items-center border border-slate-300 rounded-xl bg-white overflow-hidden min-h-[44px]">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold text-slate-900 tabular-nums">
                        {formatNumber(qty, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(maxAddableQty, q + 1))}
                        disabled={qty >= maxAddableQty}
                        aria-label="Increase quantity"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              )}

              {/* Desktop / Tablet inline action buttons */}
              <div className="hidden md:grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={actionDisabled}
                  onClick={handleAddToCart}
                  className="min-h-[48px] px-5 rounded-xl border-2 border-[#0078ad] bg-white hover:bg-sky-50 text-[#0078ad] disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-600 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isDealLocked ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <ShoppingCart className="w-4 h-4" />
                  )}
                  <span className="truncate">{primaryBtnLabel}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    (inCartQty === 0 && actionDisabled) ||
                    (isDeal && cartTotals.regularItemCount === 0)
                  }
                  onClick={handleBuyNow}
                  className="min-h-[48px] px-5 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white disabled:bg-slate-200 disabled:text-slate-600 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Zap className="w-4 h-4" />
                  <span>{t('buyNow')}</span>
                </button>
              </div>
            </div>

            {/* Delivery & Pickup Promise */}
            <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-slate-600">
              <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50">
                <Truck className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">{t('homeDeliveryTitle')}</p>
                  <p className="mt-0.5">
                    {t('freeDeliveryAbove', { amount: storeSettings.freeDeliveryMin })}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50">
                <Store className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">
                    {t('storePickupTitle')} · {t('feeLabel')} {formatRupee(0, lang)}
                  </p>
                  <p className="mt-0.5">{t('promisePickup')}</p>
                </div>
              </div>
            </div>

            {/* Description */}
            {liveProduct.description && (
              <div className="pt-3 border-t border-slate-200">
                <h2 className="text-sm font-bold text-slate-900 mb-1">
                  {t('productDetails')}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {liveProduct.description}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Similar Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base md:text-xl font-bold text-slate-900">
            {t('similarProducts')}
          </h2>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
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
      <div className="md:hidden fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 bg-white border-t border-slate-200 px-3 py-2 flex items-center gap-2 shadow-[0_-2px_8px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          disabled={actionDisabled}
          onClick={handleAddToCart}
          className="flex-1 min-h-[44px] px-3 rounded-lg border-2 border-[#0078ad] bg-white text-[#0078ad] disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-600 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap truncate"
        >
          {isDealLocked ? (
            <Lock className="w-4 h-4 shrink-0" />
          ) : (
            <ShoppingCart className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate">{primaryBtnLabel}</span>
        </button>

        <button
          type="button"
          disabled={
            (inCartQty === 0 && actionDisabled) ||
            (isDeal && cartTotals.regularItemCount === 0)
          }
          onClick={handleBuyNow}
          className="flex-1 min-h-[44px] px-3 rounded-lg bg-[#0078ad] hover:bg-[#0c5273] text-white disabled:bg-slate-200 disabled:text-slate-600 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-4 h-4" />
          <span>{t('buyNow')}</span>
        </button>
      </div>
    </div>
  );
}
