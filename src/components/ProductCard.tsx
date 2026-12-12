import { Minus, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../i18n';
import type { Product } from '../types';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { t, getProductName, getItemQty, addToCart, updateCartQty } = useStore();

  const qty = getItemQty(product.id);
  const displayName = getProductName(product);
  const outOfStock = product.stock <= 0;
  const savings = Math.max(0, product.mrp - product.price);
  const discountPct =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  return (
    <article className="group bg-white border border-slate-200/90 rounded-xl shadow-xs p-2 md:p-3 flex flex-col overflow-hidden transition-all duration-150 hover:border-[#0078ad]/40 hover:shadow-md">
      {/* Compact Image Container */}
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative w-full h-28 md:h-36 rounded-lg bg-slate-50/70 flex items-center justify-center overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0078ad] active:scale-[0.98] transition-transform cursor-pointer"
      >
        <ProductImage
          src={product.image}
          alt={displayName}
          category={product.category}
          size="sm"
          className="w-full h-full rounded-lg"
          imgClassName="w-full h-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.03]"
        />

        {discountPct > 0 && (
          <span className="absolute top-1.5 left-1.5 bg-[#15803d] text-white text-[9px] md:text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums leading-none">
            {discountPct}% {t('off')}
          </span>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-white/65 flex items-center justify-center">
            <span className="bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded">
              {t('outOfStock')}
            </span>
          </div>
        )}
      </button>

      {/* Product Body */}
      <div className="mt-2 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
        >
          <h3 className="text-[12px] md:text-[14px] font-semibold text-slate-900 leading-snug line-clamp-2 min-h-[2.65em]">
            {displayName}
          </h3>
        </button>

        {/* Variant & Low Stock Line */}
        <div className="mt-0.5 flex items-center gap-1 text-[10px] md:text-xs text-slate-500 min-h-[16px]">
          {product.variant && (
            <span className="truncate bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] leading-none font-medium max-w-full">
              {product.variant}
            </span>
          )}
          {!outOfStock && product.stock > 0 && product.stock <= 5 && (
            <span className="text-amber-700 font-semibold whitespace-nowrap text-[10px]">
              {t('lowStock', { count: product.stock })}
            </span>
          )}
        </div>

        {/* Price + Savings */}
        <div className="mt-2 pt-1.5 border-t border-slate-100">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-sm md:text-base font-extrabold text-slate-900 tabular-nums leading-none">
              {formatRupee(product.price)}
            </span>
            {product.mrp > product.price && (
              <span className="text-[11px] md:text-xs text-slate-400 line-through tabular-nums leading-none">
                {formatRupee(product.mrp)}
              </span>
            )}
          </div>
          {savings > 0 ? (
            <p className="text-[10px] md:text-[11px] font-semibold text-[#15803d] tabular-nums leading-tight mt-0.5">
              {t('saveAmount', { amount: Math.round(savings) })}
            </p>
          ) : (
            <p className="text-[10px] text-transparent select-none leading-tight mt-0.5">–</p>
          )}
        </div>

        {/* Compact Add / Stepper Button */}
        <div className="mt-2">
          {outOfStock ? (
            <button
              type="button"
              disabled
              className="w-full h-8 md:h-9 rounded-lg border border-slate-200 bg-slate-100 text-slate-400 text-xs font-bold cursor-not-allowed whitespace-nowrap"
            >
              {t('outOfStock')}
            </button>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => addToCart(product, 1)}
              className="w-full h-8 md:h-9 rounded-lg border border-[#0078ad] bg-white text-[#0078ad] hover:bg-[#0078ad] hover:text-white text-xs font-bold active:scale-[0.98] transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('add')}</span>
            </button>
          ) : (
            <div className="w-full h-8 md:h-9 rounded-lg bg-[#0078ad] text-white flex items-center justify-between overflow-hidden">
              <button
                type="button"
                onClick={() => updateCartQty(product.id, qty - 1)}
                aria-label="Decrease quantity"
                className="w-8 md:w-9 h-full flex items-center justify-center hover:bg-[#0c5273] active:scale-95 transition-all cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs md:text-sm font-bold tabular-nums px-1">{qty}</span>
              <button
                type="button"
                onClick={() => updateCartQty(product.id, qty + 1)}
                disabled={qty >= product.stock}
                aria-label="Increase quantity"
                className="w-8 md:w-9 h-full flex items-center justify-center hover:bg-[#0c5273] disabled:opacity-45 active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
