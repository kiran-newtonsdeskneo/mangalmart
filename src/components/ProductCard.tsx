import { Minus, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNumber, formatPercent, formatRupee, formatUnit } from '../utils/format';
import {
  getDealEligibility,
  getNormalDiscountPercent,
  isDealProduct,
  isRegularProductPriceValid,
} from '../utils/pricing';
import type { Product } from '../types';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { lang, t, getProductName, getItemQty, addToCart, updateCartQty, cartTotals } =
    useStore();

  const qty = getItemQty(product.id);
  const displayName = getProductName(product);
  const isDeal = isDealProduct(product);
  const hasValidPrice = isDeal || isRegularProductPriceValid(product);
  const outOfStock = product.stock <= 0;
  const unavailable = outOfStock || !hasValidPrice;

  const dealEligibility = isDeal
    ? getDealEligibility(product, cartTotals.qualifyingAmount)
    : null;
  const maxAllowedQty =
    isDeal && dealEligibility ? dealEligibility.maxAllowedQty : product.stock;

  const displayPrice = isDeal && product.deal ? product.deal.dealPrice : product.price;
  const savings = hasValidPrice ? Math.max(0, product.mrp - displayPrice) : 0;
  const discountPct = isDeal
    ? 0
    : getNormalDiscountPercent(product.mrp, product.price);
  const unitLabel = formatUnit(product.variant, lang);

  return (
    <article className="bg-white border border-slate-200 rounded-xl shadow-xs p-2.5 md:p-3 flex flex-col overflow-hidden transition-shadow duration-150 hover:border-[#0078ad]/50 hover:shadow-md">
      {/* Uniform Square Image Container */}
      <button
        type="button"
        onClick={() => onSelect(product)}
        aria-label={displayName}
        className="relative w-full aspect-square rounded-lg bg-slate-50 flex items-center justify-center overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0078ad] active:scale-[0.98] transition-transform cursor-pointer"
      >
        <ProductImage
          src={product.image}
          alt={displayName}
          category={product.category}
          size="sm"
          className="w-full h-full rounded-lg"
          imgClassName="w-full h-full object-contain p-2"
        />

        {discountPct > 0 && (
          <span className="absolute top-2 left-2 bg-[#15803d] text-white text-[13px] font-bold px-2 py-0.5 rounded tabular-nums leading-tight">
            {formatPercent(discountPct, lang)} {t('off')}
          </span>
        )}

        {isDeal && product.deal && (
          <span className="absolute top-2 left-2 bg-[#fbbf24] text-slate-950 text-[13px] font-extrabold px-2 py-0.5 rounded tabular-nums leading-tight">
            {product.deal.dealPrice === 0
              ? t('freeBadge')
              : t('onlyPriceBadge', {
                  price: formatRupee(product.deal.dealPrice, lang),
                })}
          </span>
        )}

        {(outOfStock || !hasValidPrice) && (
          <div className="absolute inset-0 bg-white/75 flex items-center justify-center p-2">
            <span className="bg-slate-900 text-white text-[13px] font-bold px-2.5 py-1 rounded">
              {!hasValidPrice ? t('priceNotSet') : t('outOfStock')}
            </span>
          </div>
        )}
      </button>

      {/* Tight Vertical Stack: Name -> Unit -> Price/MRP -> Saving -> Stepper */}
      <div className="mt-2.5 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
        >
          <h3 className="text-sm md:text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2">
            {displayName}
          </h3>
        </button>

        {(unitLabel || (!unavailable && product.stock > 0 && product.stock <= 5)) && (
          <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[13px] text-slate-600">
            {unitLabel && (
              <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium leading-tight">
                {unitLabel}
              </span>
            )}
            {!unavailable && product.stock > 0 && product.stock <= 5 && (
              <span className="text-amber-800 font-semibold leading-tight">
                {t('lowStock')}
              </span>
            )}
          </div>
        )}

        {/* Price + MRP + Saving */}
        <div className="mt-2 pt-1.5 border-t border-slate-100">
          {!hasValidPrice ? (
            <p className="text-sm font-bold text-amber-800">{t('priceNotSet')}</p>
          ) : (
            <>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-base font-extrabold text-slate-900 tabular-nums leading-tight">
                  {displayPrice === 0 && isDeal
                    ? t('freeBadge')
                    : formatRupee(displayPrice, lang)}
                </span>
                {product.mrp > displayPrice && (
                  <span className="text-[13px] text-slate-600 line-through tabular-nums leading-tight">
                    {formatRupee(product.mrp, lang)}
                  </span>
                )}
              </div>
              {savings > 0 && (
                <p className="text-[13px] font-semibold text-[#15803d] tabular-nums leading-tight mt-0.5">
                  {t('saveAmount', { amount: Math.round(savings) })}
                </p>
              )}
            </>
          )}
        </div>

        {/* Add / Stepper Button (>= 44px touch height) */}
        <div className="mt-auto pt-2.5">
          {unavailable ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-slate-100 text-slate-600 text-sm font-bold cursor-not-allowed whitespace-nowrap px-2 truncate"
            >
              {!hasValidPrice ? t('priceNotSet') : t('outOfStock')}
            </button>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => addToCart(product, 1)}
              className="w-full min-h-[44px] rounded-lg border border-[#0078ad] bg-white text-[#0078ad] hover:bg-[#0078ad] hover:text-white text-sm font-bold active:scale-[0.98] transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('add')}</span>
            </button>
          ) : (
            <div className="w-full min-h-[44px] rounded-lg bg-[#0078ad] text-white flex items-center justify-between overflow-hidden">
              <button
                type="button"
                onClick={() => updateCartQty(product.id, qty - 1)}
                aria-label="Decrease quantity"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#0c5273] active:scale-95 transition-all cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold tabular-nums px-1">
                {formatNumber(qty, lang)}
              </span>
              <button
                type="button"
                onClick={() => updateCartQty(product.id, qty + 1)}
                disabled={qty >= maxAllowedQty}
                aria-label="Increase quantity"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#0c5273] disabled:opacity-45 active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
