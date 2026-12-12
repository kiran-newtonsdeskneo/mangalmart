import { Lock, Minus, Plus, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNumber, formatRupee, formatUnit } from '../utils/format';
import { getDealEligibility } from '../utils/pricing';
import type { Product } from '../types';
import { ProductImage } from './ProductImage';

interface DealCardProps {
  product: Product;
  onSelect?: (product: Product) => void;
  compact?: boolean;
}

export function DealCard({ product, onSelect, compact = false }: DealCardProps) {
  const { lang, t, getProductName, getItemQty, addToCart, updateCartQty, cartTotals } =
    useStore();

  const displayName = getProductName(product);
  const qty = getItemQty(product.id);
  const eligibility = getDealEligibility(product, cartTotals.qualifyingAmount);
  const unitLabel = formatUnit(product.variant, lang);

  const badgeText =
    eligibility.dealPrice === 0
      ? t('freeBadge')
      : t('onlyPriceBadge', { price: formatRupee(eligibility.dealPrice, lang) });

  const isLocked =
    eligibility.enabled &&
    eligibility.withinDateWindow &&
    eligibility.hasStock &&
    !eligibility.unlocked;
  const isUnavailable =
    !eligibility.enabled || !eligibility.withinDateWindow || !eligibility.hasStock;

  return (
    <article
      className={`rounded-xl border p-2.5 md:p-3 flex flex-col justify-between transition-all ${
        isLocked
          ? 'bg-slate-50 border-slate-200 text-slate-700'
          : isUnavailable
            ? 'bg-slate-50 border-slate-200 opacity-80'
            : 'bg-white border-emerald-300 shadow-xs hover:border-[#0078ad]/50'
      } ${compact ? 'w-[172px] sm:w-[190px] shrink-0' : ''}`}
    >
      <div>
        {/* Square Image & Badge */}
        <button
          type="button"
          onClick={() => onSelect?.(product)}
          aria-label={displayName}
          className={`relative w-full aspect-square rounded-lg bg-slate-50 flex items-center justify-center overflow-hidden ${
            onSelect ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          <ProductImage
            src={product.image}
            alt={displayName}
            category={product.category}
            size="sm"
            className={`w-full h-full rounded-lg ${isLocked ? 'opacity-65 grayscale-[30%]' : ''}`}
            imgClassName="w-full h-full object-contain p-2"
          />

          <span
            className={`absolute top-2 left-2 text-[13px] font-extrabold px-2 py-0.5 rounded leading-tight flex items-center gap-1 ${
              eligibility.dealPrice === 0
                ? 'bg-[#15803d] text-white'
                : 'bg-[#fbbf24] text-slate-950'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>{badgeText}</span>
          </span>

          <span className="absolute top-2 right-2 bg-slate-900 text-white text-[13px] font-bold px-2 py-0.5 rounded leading-tight">
            {t('dealBadge')}
          </span>

          {isLocked && (
            <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-slate-900/85 text-white flex items-center justify-center">
              <Lock className="w-3.5 h-3.5" />
            </div>
          )}
        </button>

        {/* Title & Unit */}
        <button
          type="button"
          onClick={() => onSelect?.(product)}
          className={`mt-2 text-left block w-full ${onSelect ? 'cursor-pointer hover:underline' : 'cursor-default'}`}
        >
          <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
            {displayName}
          </h3>
        </button>

        {unitLabel && (
          <p className="text-[13px] text-slate-600 mt-0.5 truncate">{unitLabel}</p>
        )}

        {/* Price Line */}
        <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
          <span
            className={`text-base font-extrabold tabular-nums ${
              eligibility.dealPrice === 0 ? 'text-[#15803d]' : 'text-slate-900'
            }`}
          >
            {eligibility.dealPrice === 0
              ? t('freeBadge')
              : formatRupee(eligibility.dealPrice, lang)}
          </span>
          {product.mrp > eligibility.dealPrice && (
            <span className="text-[13px] text-slate-600 line-through tabular-nums">
              {formatRupee(product.mrp, lang)}
            </span>
          )}
        </div>
      </div>

      {/* Progress / Unlock Status & Action */}
      <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5">
        {isLocked ? (
          <>
            <p className="text-[13px] font-semibold text-slate-700 leading-tight flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="line-clamp-2">
                {t('addMoreToUnlock', {
                  amount: Math.ceil(eligibility.remainingToUnlock),
                })}
              </span>
            </p>
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0078ad] transition-all duration-300"
                style={{ width: `${eligibility.progressPct}%` }}
              />
            </div>
            <button
              type="button"
              disabled
              className="w-full min-h-[44px] px-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 text-[13px] font-bold flex items-center justify-center gap-1 cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {t('dealMinCartLabel', { amount: eligibility.minCartValue })}
              </span>
            </button>
          </>
        ) : isUnavailable ? (
          <button
            type="button"
            disabled
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-slate-100 text-slate-600 text-[13px] font-bold cursor-not-allowed"
          >
            {!eligibility.hasStock ? t('outOfStock') : t('dealUnavailable')}
          </button>
        ) : qty === 0 ? (
          <button
            type="button"
            onClick={() => addToCart(product, 1)}
            className="w-full min-h-[44px] rounded-lg bg-[#15803d] hover:bg-emerald-800 text-white text-sm font-bold active:scale-[0.98] transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t('add')}</span>
          </button>
        ) : (
          <div className="w-full min-h-[44px] rounded-lg bg-[#15803d] text-white flex items-center justify-between overflow-hidden">
            <button
              type="button"
              onClick={() => updateCartQty(product.id, qty - 1)}
              aria-label="Decrease deal quantity"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-emerald-800 active:scale-95 transition-all cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold tabular-nums px-1">
              {formatNumber(qty, lang)}
            </span>
            <button
              type="button"
              onClick={() => updateCartQty(product.id, qty + 1)}
              disabled={qty >= eligibility.maxAllowedQty}
              aria-label="Increase deal quantity"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-emerald-800 disabled:opacity-45 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
