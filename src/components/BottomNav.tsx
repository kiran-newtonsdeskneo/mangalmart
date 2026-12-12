import { ClipboardList, Home, LayoutGrid, ShoppingCart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PageRoute } from '../types';

interface BottomNavProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
}

export function BottomNav({ currentPage, onNavigate }: BottomNavProps) {
  const { t, cartCount } = useStore();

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
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 z-40 md:hidden grid grid-cols-4 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active =
          currentPage === tab.id ||
          (tab.id === 'products' && currentPage === 'product-detail') ||
          (tab.id === 'cart' && currentPage === 'checkout');

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold active:scale-[0.96] transition-all cursor-pointer ${
              active ? 'text-[#0078ad]' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {active && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-[#0078ad] rounded-b-full" />
            )}
            <span className="relative">
              <Icon className="w-5 h-5" />
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#fbbf24] text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap leading-none">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
