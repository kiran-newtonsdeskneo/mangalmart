import { ArrowRight, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../utils/format';
import type { PageRoute } from '../types';

interface FloatingCartBarProps {
  currentPage: PageRoute;
  onOpenCart: () => void;
}

export function FloatingCartBar({ currentPage, onOpenCart }: FloatingCartBarProps) {
  const { lang, t, cartCount, cartTotals } = useStore();

  const visibleOnPage =
    currentPage === 'home' ||
    currentPage === 'products' ||
    currentPage === 'product-detail';

  if (!visibleOnPage || cartCount <= 0) return null;

  const positionClass =
    currentPage === 'product-detail'
      ? 'bottom-[calc(7.5rem+env(safe-area-inset-bottom,0px))]'
      : 'bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]';

  return (
    <div className={`md:hidden fixed ${positionClass} inset-x-3 z-30 pointer-events-none`}>
      <button
        type="button"
        onClick={onOpenCart}
        className="pointer-events-auto w-full min-h-[46px] px-3.5 rounded-xl bg-gradient-to-r from-[#15803d] to-[#0f766e] text-white shadow-lg shadow-emerald-950/20 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0 text-sm font-bold">
          <span className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </span>
          <span className="truncate tabular-nums">
            {t('itemsCount', { count: cartCount })} • {formatRupee(cartTotals.subtotal, lang)}
          </span>
        </div>

        <div className="flex items-center gap-1 text-sm font-extrabold whitespace-nowrap shrink-0 pl-2 border-l border-white/25">
          <span>{t('viewCart')}</span>
          <ArrowRight className="w-4 h-4" />
        </div>
      </button>
    </div>
  );
}
