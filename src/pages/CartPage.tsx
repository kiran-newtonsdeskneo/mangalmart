import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { db, firebaseInitError } from '../firebase.js';
import { getDiagnosticsCopy } from '../constants/diagnosticsCopy';
import { useStore } from '../context/StoreContext';
import { formatNumber, formatRupee, formatUnit } from '../utils/format';
import {
  getDealEligibility,
  getStoreOpenStatus,
  isDealProduct,
  parseCouponDoc,
  validateCoupon,
} from '../utils/pricing';
import type { Coupon } from '../types';
import { DealCard } from '../components/DealCard';
import { OffersCouponsSection } from '../components/OffersCouponsSection';
import { ProductImage } from '../components/ProductImage';

interface CartPageProps {
  onContinueShopping: () => void;
  onProceedToCheckout: () => void;
}

export function CartPage({
  onContinueShopping,
  onProceedToCheckout,
}: CartPageProps) {
  const {
    lang,
    t,
    getProductName,
    products,
    productsLoading,
    productsError,
    productsErrorDetail,
    retryLoadProducts,
    cart,
    updateCartQty,
    removeFromCart,
    storeSettings,
    storeSettingsStatus,
    storeSettingsError,
    firebaseConfigError,
    fulfillmentType,
    setFulfillmentType,
    appliedCoupon,
    setAppliedCoupon,
    cartTotals,
    showToast,
  } = useStore();

  const diagCopy = getDiagnosticsCopy(lang);
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  const dealProducts = products.filter((p) => isDealProduct(p));
  const unconfiguredZeroCount = products.filter((p) => !isDealProduct(p) && p.price <= 0).length;
  const storeStatus = getStoreOpenStatus(storeSettings);

  const applyValidatedCoupon = (coupon: Coupon): boolean => {
    const check = validateCoupon(coupon, cartTotals.qualifyingAmount);
    if (!check.ok) {
      if (check.reason === 'inactive') {
        setCouponError(t('couponInactive'));
      } else if (check.reason === 'expired') {
        setCouponError(t('couponExpired'));
      } else if (check.reason === 'usage_limit') {
        setCouponError(t('couponUsageLimit'));
      } else if (check.reason === 'min_order' && check.minOrder) {
        setCouponError(t('couponMinOrder', { amount: check.minOrder }));
      } else {
        setCouponError(t('couponInvalid'));
      }
      return false;
    }

    setAppliedCoupon(coupon);
    setCouponInput('');
    setCouponError('');
    showToast(t('couponApplied', { code: coupon.code }), 'success');
    return true;
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    if (!db) {
      setCouponError(firebaseInitError || diagCopy.backendConfigErrorTitle);
      return;
    }

    setCouponLoading(true);
    setCouponError('');

    try {
      const snap = await getDoc(doc(db, 'coupons', code));
      if (!snap.exists()) {
        setCouponError(t('couponInvalid'));
        setCouponLoading(false);
        return;
      }

      const coupon = parseCouponDoc(
        snap.id,
        snap.data() as Record<string, unknown>
      );
      applyValidatedCoupon(coupon);
    } catch (err) {
      console.error('Coupon lookup error:', err);
      setCouponError(t('couponError'));
    } finally {
      setCouponLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12">
          <div className="w-16 h-16 rounded-2xl bg-sky-50 text-[#0078ad] flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{t('cartEmptyTitle')}</h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-sm mx-auto">
            {t('cartEmptyDesc')}
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-6 px-6 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {t('startShopping')}
          </button>
        </div>
      </div>
    );
  }

  const freeProgressPct = Math.min(
    100,
    Math.round(
      (cartTotals.qualifyingAmount / Math.max(1, storeSettings.freeDeliveryMin)) * 100
    )
  );

  const checkoutBlockedReason = !storeStatus.canAcceptOrders
    ? t('storeClosedBlocked')
    : cartTotals.hasOnlyDealItems
      ? t('errDealOnlyOrder')
      : cartTotals.minOrderShortfall > 0
        ? t('errMinOrderNotMet', {
            amount: cartTotals.minOrderValue,
            shortfall: Math.ceil(cartTotals.minOrderShortfall),
          })
        : '';

  const totalItemQty = cart.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 md:px-6 md:py-7 pb-20 md:pb-0">
      <h1 className="text-lg md:text-2xl font-bold text-slate-900 mb-3 md:mb-5">
        {t('cartTitle')}{' '}
        <span className="text-sm md:text-base font-medium text-slate-600 tabular-nums">
          ({formatNumber(totalItemQty, lang)})
        </span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 items-start">
        {/* Left: Progress Banner + Cart Items + Offers & Unlock Deals */}
        <div className="lg:col-span-8 space-y-3 md:space-y-4">
          {firebaseConfigError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2 text-[13px] text-red-800"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{diagCopy.backendConfigErrorTitle}</p>
                <p>{diagCopy.backendConfigErrorDesc}</p>
              </div>
            </div>
          )}

          {!firebaseConfigError &&
            (storeSettingsStatus === 'missing' || storeSettingsStatus === 'error') && (
              <div
                role="status"
                className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start justify-between gap-2 text-[13px] text-amber-900"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-bold">
                      {storeSettingsStatus === 'missing'
                        ? diagCopy.settingsMissingTitle
                        : diagCopy.settingsErrorTitle}
                    </p>
                    <p>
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

          {!storeStatus.isOpen && storeStatus.allowNextDay && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-[13px] font-semibold text-amber-900">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{t('storeClosedNextDayNote')}</span>
            </div>
          )}

          {fulfillmentType === 'Home Delivery' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Truck
                    className={`w-4 h-4 shrink-0 ${
                      cartTotals.amountToFreeDelivery === 0
                        ? 'text-[#15803d]'
                        : 'text-[#0078ad]'
                    }`}
                  />
                  {cartTotals.amountToFreeDelivery === 0 ? (
                    <span className="text-[#15803d]">{t('freeDeliveryUnlocked')}</span>
                  ) : (
                    <span className="text-slate-800">
                      {t('addMoreForFreeDelivery', {
                        amount: Math.ceil(cartTotals.amountToFreeDelivery),
                      })}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setFulfillmentType('Store Pickup')}
                  className="min-h-[44px] inline-flex items-center text-[13px] md:text-sm font-semibold text-[#0078ad] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {t('switchToPickup')}
                </button>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    cartTotals.amountToFreeDelivery === 0 ? 'bg-[#15803d]' : 'bg-[#0078ad]'
                  }`}
                  style={{ width: `${freeProgressPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 md:p-4 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#15803d]">
                <Store className="w-4 h-4 shrink-0" />
                <span>{t('storePickupActiveBanner')}</span>
              </div>
              <button
                type="button"
                onClick={() => setFulfillmentType('Home Delivery')}
                className="min-h-[44px] inline-flex items-center text-[13px] md:text-sm font-semibold text-[#0078ad] hover:underline whitespace-nowrap cursor-pointer"
              >
                {t('switchToDelivery')}
              </button>
            </div>
          )}

          {checkoutBlockedReason && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2 text-sm font-semibold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{checkoutBlockedReason}</span>
            </div>
          )}

          {/* Item List */}
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {cart.map((item) => {
              const liveProduct = products.find((p) => p.id === item.id);
              const isDeal = liveProduct
                ? isDealProduct(liveProduct)
                : Boolean(item.isDealItem);
              const dealEligibility =
                isDeal && liveProduct
                  ? getDealEligibility(liveProduct, cartTotals.qualifyingAmount)
                  : null;
              const maxAllowedQty =
                isDeal && dealEligibility
                  ? dealEligibility.maxAllowedQty
                  : item.stock;

              const name = getProductName(item);
              const unitLabel = formatUnit(item.variant, lang);
              const lineTotal = item.price * item.qty;
              const lineMrp = Math.max(item.mrp, item.price) * item.qty;
              const lineSavings = Math.max(0, lineMrp - lineTotal);

              return (
                <div
                  key={item.id}
                  className={`p-3 md:p-4 flex gap-3 items-start ${
                    isDeal ? 'bg-amber-50/25' : ''
                  }`}
                >
                  <ProductImage
                    src={item.image}
                    alt={name}
                    category={item.category}
                    size="sm"
                    className="w-20 h-20 rounded-lg border border-slate-100 shrink-0 p-1"
                    imgClassName="w-full h-full object-contain"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isDeal && (
                            <span className="inline-flex items-center gap-0.5 bg-amber-400 text-slate-950 text-[13px] font-extrabold px-1.5 py-0.5 rounded leading-none">
                              <Sparkles className="w-3 h-3" />
                              <span>{t('dealBadge')}</span>
                            </span>
                          )}
                          <h3 className="text-sm md:text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                            {name}
                          </h3>
                        </div>
                        {unitLabel && (
                          <p className="text-[13px] text-slate-600 mt-0.5">{unitLabel}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={t('remove')}
                        className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 rounded-lg text-slate-600 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-end justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`text-sm md:text-base font-bold tabular-nums ${
                              isDeal && lineTotal === 0 ? 'text-[#15803d]' : 'text-slate-900'
                            }`}
                          >
                            {isDeal && lineTotal === 0
                              ? `${t('freeBadge')} (${formatRupee(0, lang)})`
                              : formatRupee(lineTotal, lang)}
                          </span>
                          {lineMrp > lineTotal && (
                            <span className="text-[13px] text-slate-600 line-through tabular-nums">
                              {formatRupee(lineMrp, lang)}
                            </span>
                          )}
                        </div>
                        {lineSavings > 0 && (
                          <p className="text-[13px] font-semibold text-[#15803d] tabular-nums">
                            {t('saveAmount', { amount: Math.round(lineSavings) })}
                          </p>
                        )}
                      </div>

                      {/* Accessible Quantity Stepper */}
                      <div className="inline-flex items-center rounded-lg border border-[#0078ad] overflow-hidden min-h-[44px]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.qty - 1)}
                          aria-label="Decrease quantity"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0078ad] hover:bg-sky-50 transition-colors cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold text-slate-900 tabular-nums">
                          {formatNumber(item.qty, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.qty + 1)}
                          disabled={maxAllowedQty !== undefined && item.qty >= maxAllowedQty}
                          aria-label="Increase quantity"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0078ad] hover:bg-sky-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unlock Deals Strip inside Cart */}
          {dealProducts.length > 0 ? (
            <section className="rounded-xl bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70 border border-amber-200 p-3 md:p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 leading-tight">
                    {t('unlockDealsTitle')}
                  </h2>
                  <p className="text-[13px] text-slate-600">{t('unlockDealsSubtitle')}</p>
                </div>
              </div>

              <div className="flex gap-2.5 md:gap-3 overflow-x-auto no-scrollbar pb-0.5">
                {dealProducts.map((dealProduct) => (
                  <DealCard key={dealProduct.id} product={dealProduct} compact />
                ))}
              </div>
            </section>
          ) : (
            !productsLoading && (
              <section className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 md:p-4 flex items-start justify-between gap-3">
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
                    {productsErrorDetail && (
                      <p className="text-[11px] font-mono text-red-700 break-all">
                        {productsErrorDetail}
                      </p>
                    )}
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
              </section>
            )
          )}
        </div>

        {/* Right: Sticky Coupon & Bill Summary Panel */}
        <aside className="lg:col-span-4 space-y-3 md:space-y-4 lg:sticky lg:top-20">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Tag className="w-4 h-4 text-[#0078ad]" />
              <span>{t('couponTitle')}</span>
            </div>

            {appliedCoupon ? (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[13px]">
                <div className="flex items-center gap-1.5 text-[#15803d] font-semibold min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {t('couponApplied', { code: appliedCoupon.code })}
                    {cartTotals.couponDiscount > 0
                      ? ` (−${formatRupee(cartTotals.couponDiscount, lang)})`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponError('');
                  }}
                  aria-label={t('remove')}
                  className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-slate-600 hover:text-red-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError('');
                  }}
                  placeholder={t('couponPlaceholder')}
                  className="flex-1 min-w-0 h-11 px-3 rounded-lg border border-slate-300 text-sm uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
                <button
                  type="submit"
                  disabled={couponLoading || !couponInput.trim()}
                  className="px-4 min-h-[44px] rounded-lg bg-[#0c5273] hover:bg-[#0078ad] disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  {couponLoading ? t('applying') : t('apply')}
                </button>
              </form>
            )}

            {appliedCoupon &&
              appliedCoupon.minOrder &&
              cartTotals.qualifyingAmount < appliedCoupon.minOrder && (
                <p className="text-[13px] text-amber-800 font-medium">
                  {t('couponMinOrder', { amount: appliedCoupon.minOrder })}
                </p>
              )}

            {couponError && (
              <p className="text-[13px] text-red-700 font-medium">{couponError}</p>
            )}

            <div className="pt-1 border-t border-slate-100">
              <OffersCouponsSection
                compact
                onApplyCoupon={(coupon) => applyValidatedCoupon(coupon)}
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('billSummary')}</h2>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <span>{t('itemsSubtotal')}</span>
                <span className="tabular-nums font-medium">
                  {formatRupee(cartTotals.itemsSubtotal, lang)}
                </span>
              </div>

              {cartTotals.dealItemCount > 0 && (
                <div className="flex items-center justify-between text-slate-700">
                  <span>{t('dealItems')}</span>
                  <span
                    className={`tabular-nums font-semibold ${
                      cartTotals.dealItemsTotal === 0 ? 'text-[#15803d]' : ''
                    }`}
                  >
                    {cartTotals.dealItemsTotal === 0
                      ? `${t('freeBadge')} (${formatRupee(0, lang)})`
                      : formatRupee(cartTotals.dealItemsTotal, lang)}
                  </span>
                </div>
              )}

              {cartTotals.couponDiscount > 0 && (
                <div className="flex items-center justify-between text-[#15803d]">
                  <span>
                    {t('discountCoupon')} ({appliedCoupon?.code})
                  </span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.couponDiscount, lang)}
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between text-slate-700 gap-2">
                <div>
                  <span>{t('deliveryFeeLabel')}</span>
                  {fulfillmentType === 'Home Delivery' &&
                    cartTotals.amountToFreeDelivery > 0 && (
                      <p className="text-[13px] text-[#0078ad] font-medium">
                        {t('addMoreForFreeDeliveryHint', {
                          amount: Math.ceil(cartTotals.amountToFreeDelivery),
                        })}
                      </p>
                    )}
                </div>
                {cartTotals.deliveryFee === 0 ? (
                  <span className="text-[#15803d] font-bold whitespace-nowrap">
                    {t('free')} ({formatRupee(0, lang)})
                  </span>
                ) : (
                  <span className="tabular-nums font-medium whitespace-nowrap">
                    {formatRupee(cartTotals.deliveryFee, lang)}
                  </span>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-base font-bold text-slate-900">
                <span>{t('totalPayable')}</span>
                <span className="tabular-nums text-lg">
                  {formatRupee(cartTotals.grandTotal, lang)}
                </span>
              </div>
            </div>

            {cartTotals.totalSavings > 0 && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[13px] font-bold text-[#15803d] text-center tabular-nums">
                {t('totalSavingsBanner', { amount: Math.round(cartTotals.totalSavings) })}
              </div>
            )}

            <button
              type="button"
              disabled={Boolean(checkoutBlockedReason)}
              onClick={onProceedToCheckout}
              className="hidden md:flex w-full min-h-[48px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:bg-slate-200 disabled:text-slate-600 text-white font-bold text-sm items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{t('proceedToCheckout')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="md:hidden fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 bg-white border-t border-slate-200 px-3 py-2 flex items-center justify-between gap-3 shadow-[0_-2px_8px_rgba(15,23,42,0.06)]">
        <div className="leading-tight">
          <div className="text-base font-bold text-slate-900 tabular-nums">
            {formatRupee(cartTotals.grandTotal, lang)}
          </div>
          {cartTotals.totalSavings > 0 && (
            <div className="text-[13px] font-semibold text-[#15803d] tabular-nums">
              {t('saveAmount', { amount: Math.round(cartTotals.totalSavings) })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={Boolean(checkoutBlockedReason)}
          onClick={onProceedToCheckout}
          className="px-5 min-h-[44px] rounded-lg bg-[#0078ad] hover:bg-[#0c5273] disabled:bg-slate-200 disabled:text-slate-600 text-white font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <span>{t('proceedToCheckout')}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
