import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { db } from '../firebase.js';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../i18n';
import type { Coupon } from '../types';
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
    t,
    getProductName,
    cart,
    updateCartQty,
    removeFromCart,
    storeSettings,
    fulfillmentType,
    setFulfillmentType,
    appliedCoupon,
    setAppliedCoupon,
    cartTotals,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setCouponLoading(true);
    setCouponError('');

    try {
      const snap = await getDoc(doc(db, 'coupons', code));
      if (!snap.exists()) {
        setCouponError(t('couponInvalid'));
        setCouponLoading(false);
        return;
      }

      const data = snap.data();
      if (!data.active) {
        setCouponError(t('couponInactive'));
        setCouponLoading(false);
        return;
      }

      const minOrder = Number(data.minOrder ?? 0);
      if (minOrder > 0 && cartTotals.subtotal < minOrder) {
        setCouponError(t('couponMinOrder', { amount: minOrder }));
        setCouponLoading(false);
        return;
      }

      const coupon: Coupon = {
        code,
        type: data.type === 'percent' ? 'percent' : 'flat',
        value: Number(data.value ?? 0),
        minOrder: minOrder > 0 ? minOrder : undefined,
        maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : undefined,
        active: Boolean(data.active),
      };

      setAppliedCoupon(coupon);
      setCouponInput('');
      showToast(t('couponApplied', { code }), 'success');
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
          <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto">
            {t('cartEmptyDesc')}
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-6 px-6 h-11 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {t('startShopping')}
          </button>
        </div>
      </div>
    );
  }

  const freeProgressPct = Math.min(
    100,
    Math.round((cartTotals.subtotal / Math.max(1, storeSettings.freeDeliveryMinOrder)) * 100)
  );

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 md:px-6 md:py-7 pb-16 md:pb-0">
      <h1 className="text-[15px] md:text-2xl font-bold text-slate-900 mb-3 md:mb-5">
        {t('cartTitle')}{' '}
        <span className="text-xs md:text-base font-medium text-slate-500 tabular-nums">
          ({cart.reduce((sum, i) => sum + i.qty, 0)})
        </span>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 md:gap-6 items-start">
        {/* Left: Progress Banner + Cart Items */}
        <div className="lg:col-span-8 space-y-3 md:space-y-4">
          {/* Dynamic Free Delivery Progress Bar OR Store Pickup Banner */}
          {fulfillmentType === 'Home Delivery' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-3 md:p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs md:text-sm font-semibold">
                  <Truck
                    className={`w-4 h-4 shrink-0 ${
                      cartTotals.amountToFreeDelivery === 0 ? 'text-[#15803d]' : 'text-[#0078ad]'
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
                  className="text-[11px] md:text-xs font-semibold text-[#0078ad] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {t('switchToPickup')}
                </button>
              </div>
              <div className="w-full h-1.5 md:h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    cartTotals.amountToFreeDelivery === 0 ? 'bg-[#15803d]' : 'bg-[#0078ad]'
                  }`}
                  style={{ width: `${freeProgressPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 md:p-4 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs md:text-sm font-semibold text-[#15803d]">
                <Store className="w-4 h-4 shrink-0" />
                <span>{t('storePickupActiveBanner')}</span>
              </div>
              <button
                type="button"
                onClick={() => setFulfillmentType('Home Delivery')}
                className="text-[11px] md:text-xs font-semibold text-[#0078ad] hover:underline whitespace-nowrap cursor-pointer"
              >
                {t('switchToDelivery')}
              </button>
            </div>
          )}

          {/* Item List */}
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {cart.map((item) => {
              const name = getProductName(item);
              const lineTotal = item.price * item.qty;
              const lineMrp = Math.max(item.mrp, item.price) * item.qty;
              const lineSavings = Math.max(0, lineMrp - lineTotal);

              return (
                <div key={item.id} className="p-3 md:p-4 flex gap-3 items-start">
                  <ProductImage
                    src={item.image}
                    alt={name}
                    category={item.category}
                    size="sm"
                    className="w-16 h-16 md:w-20 md:h-20 rounded-lg border border-slate-100 shrink-0 p-1"
                    imgClassName="w-full h-full object-contain"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm md:text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                          {name}
                        </h3>
                        {item.variant && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.variant}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={t('remove')}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-end justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-sm md:text-base font-bold text-slate-900 tabular-nums">
                            {formatRupee(lineTotal)}
                          </span>
                          {lineMrp > lineTotal && (
                            <span className="text-[11px] text-slate-400 line-through tabular-nums">
                              {formatRupee(lineMrp)}
                            </span>
                          )}
                        </div>
                        {lineSavings > 0 && (
                          <p className="text-[10px] md:text-xs font-semibold text-[#15803d] tabular-nums">
                            {t('saveAmount', { amount: Math.round(lineSavings) })}
                          </p>
                        )}
                      </div>

                      {/* Compact Quantity Stepper */}
                      <div className="inline-flex items-center rounded-lg border border-[#0078ad] overflow-hidden h-8 md:h-9">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.qty - 1)}
                          aria-label="Decrease quantity"
                          className="w-8 md:w-9 h-full flex items-center justify-center text-[#0078ad] hover:bg-sky-50 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs md:text-sm font-bold text-slate-900 tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.qty + 1)}
                          disabled={item.stock !== undefined && item.qty >= item.stock}
                          aria-label="Increase quantity"
                          className="w-8 md:w-9 h-full flex items-center justify-center text-[#0078ad] hover:bg-sky-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Sticky Coupon & Bill Summary Panel */}
        <aside className="lg:col-span-4 space-y-3 md:space-y-4 lg:sticky lg:top-20">
          {/* Coupon Box */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 md:p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs md:text-sm font-bold text-slate-900">
              <Tag className="w-4 h-4 text-[#0078ad]" />
              <span>{t('couponTitle')}</span>
            </div>

            {appliedCoupon ? (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 text-[#15803d] font-semibold min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {t('couponApplied', { code: appliedCoupon.code })}
                    {cartTotals.couponDiscount > 0
                      ? ` (-${formatRupee(cartTotals.couponDiscount)})`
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
                  className="p-1 text-slate-500 hover:text-red-600 cursor-pointer shrink-0"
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
                  className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 text-sm uppercase placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
                <button
                  type="submit"
                  disabled={couponLoading || !couponInput.trim()}
                  className="px-3.5 h-10 rounded-lg bg-[#0c5273] hover:bg-[#0078ad] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  {couponLoading ? t('applying') : t('apply')}
                </button>
              </form>
            )}

            {appliedCoupon &&
              appliedCoupon.minOrder &&
              cartTotals.subtotal < appliedCoupon.minOrder && (
                <p className="text-xs text-amber-700 font-medium">
                  {t('couponMinOrder', { amount: appliedCoupon.minOrder })}
                </p>
              )}

            {couponError && <p className="text-xs text-red-600 font-medium">{couponError}</p>}
          </div>

          {/* Bill Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('billSummary')}
            </h2>

            <div className="space-y-2 text-xs md:text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>{t('totalMrp')}</span>
                <span className="tabular-nums font-medium">
                  {formatRupee(cartTotals.totalMrp)}
                </span>
              </div>

              {cartTotals.productSavings > 0 && (
                <div className="flex items-center justify-between text-[#15803d]">
                  <span>{t('productSavings')}</span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.productSavings)}
                  </span>
                </div>
              )}

              {cartTotals.couponDiscount > 0 && (
                <div className="flex items-center justify-between text-[#15803d]">
                  <span>
                    {t('couponDiscount')} ({appliedCoupon?.code})
                  </span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.couponDiscount)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-600">
                <span>{t('deliveryCharge')}</span>
                {cartTotals.deliveryCharge === 0 ? (
                  <span className="text-[#15803d] font-bold">
                    {t('free')} (₹0)
                  </span>
                ) : (
                  <span className="tabular-nums font-medium">
                    {formatRupee(cartTotals.deliveryCharge)}
                  </span>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-sm md:text-base font-bold text-slate-900">
                <span>{t('grandTotal')}</span>
                <span className="tabular-nums text-base md:text-lg">
                  {formatRupee(cartTotals.grandTotal)}
                </span>
              </div>
            </div>

            {cartTotals.totalSavings > 0 && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-[#15803d] text-center tabular-nums">
                {t('totalSavingsBanner', { amount: Math.round(cartTotals.totalSavings) })}
              </div>
            )}

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="hidden md:flex w-full h-11 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-sm items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{t('proceedToCheckout')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar (Above Fixed Bottom Nav) */}
      <div className="md:hidden fixed bottom-14 inset-x-0 z-30 bg-white border-t border-slate-200 px-3 py-2 flex items-center justify-between gap-3 shadow-[0_-2px_8px_rgba(15,23,42,0.06)]">
        <div className="leading-tight">
          <div className="text-base font-bold text-slate-900 tabular-nums">
            {formatRupee(cartTotals.grandTotal)}
          </div>
          {cartTotals.totalSavings > 0 && (
            <div className="text-[10px] font-semibold text-[#15803d] tabular-nums">
              {t('saveAmount', { amount: Math.round(cartTotals.totalSavings) })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onProceedToCheckout}
          className="px-5 h-10 rounded-lg bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          <span>{t('proceedToCheckout')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
