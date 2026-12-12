import { useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Home,
  LayoutGrid,
  MoreHorizontal,
  ShoppingCart,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNumber, toLocalizedDigits } from '../utils/format';
import type { PageRoute } from '../types';

interface BottomNavProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
}

export function BottomNav({ currentPage, onNavigate }: BottomNavProps) {
  const { lang, t, cartCount } = useStore();
  const [popping, setPopping] = useState(false);
  const prevCountRef = useRef(cartCount);

  useEffect(() => {
    if (cartCount > prevCountRef.current) {
      setPopping(true);
      const timer = window.setTimeout(() => setPopping(false), 350);
      prevCountRef.current = cartCount;
      return () => window.clearTimeout(timer);
    }
    prevCountRef.current = cartCount;
  }, [cartCount]);

  const tabs: {
    id: PageRoute;
    label: string;
    icon: typeof Home;
    badge?: number;
  }[] = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'products', label: t('navProducts'), icon: LayoutGrid },
    { id: 'cart', label: t('navCart'), icon: ShoppingCart, badge: cartCount },
    { id: 'orders', label: t('navOrders'), icon: ClipboardList },
    { id: 'more', label: t('navMore'), icon: MoreHorizontal },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40 md:hidden grid grid-cols-5 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] pb-safe"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active =
          currentPage === tab.id ||
          (tab.id === 'products' && currentPage === 'product-detail') ||
          (tab.id === 'cart' && currentPage === 'checkout') ||
          (tab.id === 'more' &&
            (currentPage === 'more' ||
              currentPage === 'policy' ||
              currentPage === 'profile'));

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.id)}
            aria-label={
              tab.badge && tab.badge > 0
                ? `${tab.label} (${formatNumber(tab.badge, lang)})`
                : tab.label
            }
            className={`relative min-h-[56px] px-0.5 flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold active:scale-[0.96] transition-all cursor-pointer ${
              active ? 'text-[#0078ad]' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {active && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-[#0078ad] rounded-b-full" />
            )}
            <span className="relative">
              <Icon className="w-5 h-5" />
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`absolute -top-1.5 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#fbbf24] text-slate-950 text-[12px] font-extrabold flex items-center justify-center tabular-nums leading-none ${
                    popping ? 'animate-cart-pop' : ''
                  }`}
                >
                  {tab.badge > 99 ? toLocalizedDigits('99+', lang) : formatNumber(tab.badge, lang)}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap leading-none truncate max-w-full">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
