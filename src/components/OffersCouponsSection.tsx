import { Check, Copy, Tag } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatNumber } from '../utils/format';
import { validateCoupon } from '../utils/pricing';
import type { Coupon } from '../types';

interface OffersCouponsSectionProps {
  compact?: boolean;
  onApplyCoupon?: (coupon: Coupon) => void;
}

export function OffersCouponsSection({
  compact = false,
  onApplyCoupon,
}: OffersCouponsSectionProps) {
  const {
    lang,
    t,
    availableCoupons,
    appliedCoupon,
    setAppliedCoupon,
    cartTotals,
    showToast,
  } = useStore();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (availableCoupons.length === 0) return null;

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      showToast(t('codeCopied', { code }), 'success');
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      showToast(t('codeCopied', { code }), 'info');
    }
  };

  const handleApply = (coupon: Coupon) => {
    if (onApplyCoupon) {
      onApplyCoupon(coupon);
      return;
    }

    const check = validateCoupon(coupon, cartTotals.qualifyingAmount);
    if (!check.ok) {
      if (check.reason === 'min_order' && check.minOrder) {
        showToast(t('couponMinOrder', { amount: check.minOrder }), 'info');
        return;
      }
      if (check.reason === 'expired') {
        showToast(t('couponExpired'), 'error');
        return;
      }
      if (check.reason === 'usage_limit') {
        showToast(t('couponUsageLimit'), 'error');
        return;
      }
    }

    setAppliedCoupon(coupon);
    showToast(t('couponApplied', { code: coupon.code }), 'success');
  };

  return (
    <section
      aria-label={t('offersCouponsTitle')}
      className={
        compact
          ? 'space-y-2'
          : 'rounded-2xl bg-gradient-to-r from-sky-50 via-white to-emerald-50/70 border border-sky-200 p-3 md:p-4 space-y-2.5'
      }
    >
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-lg bg-[#0078ad] text-white flex items-center justify-center shrink-0">
          <Tag className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm md:text-base font-bold text-slate-900 leading-tight truncate">
            {t('offersCouponsTitle')}
          </h2>
          {!compact && (
            <p className="text-[13px] text-slate-600 truncate">
              {t('offersCouponsSub')}
            </p>
          )}
        </div>
      </div>

      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        {availableCoupons.map((coupon) => {
          const isApplied = appliedCoupon?.code === coupon.code;
          const discountHeadline =
            coupon.type === 'percent'
              ? t('couponPercentLabel', { value: coupon.value })
              : t('couponFlatLabel', { amount: coupon.value });

          return (
            <div
              key={coupon.code}
              className={`min-w-[225px] max-w-[260px] shrink-0 rounded-xl border bg-white p-3 flex flex-col justify-between gap-2 ${
                isApplied ? 'border-[#15803d] ring-1 ring-[#15803d]' : 'border-slate-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 border border-dashed border-[#0078ad] text-[13px] font-extrabold text-[#0078ad] tracking-wide">
                    {coupon.code}
                  </span>
                  <span className="text-[13px] font-bold text-[#15803d]">
                    {discountHeadline}
                  </span>
                </div>

                {coupon.title && (
                  <p className="text-[13px] font-semibold text-slate-900 line-clamp-1">
                    {coupon.title}
                  </p>
                )}

                <p className="text-[12px] text-slate-600 line-clamp-2">
                  {coupon.description ||
                    [
                      coupon.minOrder
                        ? t('couponMinOrder', { amount: coupon.minOrder })
                        : '',
                      coupon.maxDiscount
                        ? `${t('couponUpToLabel', {
                            amount: formatNumber(coupon.maxDiscount, lang),
                          })}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                </p>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(coupon.code)}
                  className="flex-1 min-h-[38px] px-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-[12px] font-semibold text-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedCode === coupon.code ? (
                    <Check className="w-3.5 h-3.5 text-[#15803d]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t('copyCode')}</span>
                </button>
                <button
                  type="button"
                  disabled={isApplied}
                  onClick={() => handleApply(coupon)}
                  className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                    isApplied
                      ? 'bg-emerald-50 text-[#15803d] border border-emerald-200 cursor-default'
                      : 'bg-[#0078ad] hover:bg-[#0c5273] text-white'
                  }`}
                >
                  {isApplied ? t('dealUnlockedLabel') : t('apply')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
