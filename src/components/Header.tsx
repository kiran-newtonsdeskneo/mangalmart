import {
  ChevronDown,
  MapPin,
  Search,
  ShoppingCart,
  Store,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PageRoute } from '../types';

interface HeaderProps {
  currentPage: PageRoute;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onNavigate: (page: PageRoute) => void;
  onOpenFulfillment: () => void;
}

export function Header({
  currentPage,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  onOpenFulfillment,
}: HeaderProps) {
  const { t, fulfillmentType, selectedArea, cartCount } = useStore();

  const isPickup = fulfillmentType === 'Store Pickup';

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0078ad] text-white shadow-sm">
      {/* Desktop Single Top Header Row (>= 768px) */}
      <div className="hidden md:block">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center gap-4 lg:gap-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-md cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-white text-[#0078ad] flex items-center justify-center font-bold text-lg shadow-xs">
              ম
            </div>
            <span className="text-xl font-bold tracking-tight whitespace-nowrap">
              {t('brandName')}
            </span>
          </button>

          {/* Fulfillment Selector */}
          <button
            type="button"
            onClick={onOpenFulfillment}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0c5273]/85 hover:bg-[#0c5273] transition-colors text-left max-w-[220px] shrink-0 cursor-pointer"
          >
            {isPickup ? (
              <Store className="w-4 h-4 text-[#fbbf24] shrink-0" />
            ) : (
              <MapPin className="w-4 h-4 text-[#fbbf24] shrink-0" />
            )}
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] text-sky-100 whitespace-nowrap">
                {isPickup ? t('pickupFrom') : t('deliverTo')}
              </div>
              <div className="text-xs font-semibold truncate">
                {isPickup ? `${t('free')} (₹0)` : selectedArea}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-sky-200 shrink-0" />
          </button>

          {/* Wide Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex-1 max-w-xl relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="w-full h-10 pl-10 pr-9 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#fbbf24]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t('searchClear')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Navigation Links */}
          <nav className="flex items-center gap-5 shrink-0 text-sm font-medium">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'home'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navHome')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'products' || currentPage === 'product-detail'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navProducts')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentPage === 'orders'
                  ? 'border-[#fbbf24] text-white'
                  : 'border-transparent text-sky-100 hover:text-white'
              }`}
            >
              {t('navOrders')}
            </button>
          </nav>

          {/* Cart CTA */}
          <button
            type="button"
            onClick={() => onNavigate('cart')}
            className={`relative flex items-center gap-2 px-4 h-10 rounded-lg font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentPage === 'cart' || currentPage === 'checkout'
                ? 'bg-[#fbbf24] text-slate-950'
                : 'bg-[#0c5273] hover:bg-[#09415c] text-white'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{t('navCart')}</span>
            {cartCount > 0 && (
              <span className="ml-0.5 min-w-5 h-5 px-1.5 rounded-full bg-[#fbbf24] text-slate-950 text-xs font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Edge-to-Edge Sticky Header (< 768px) */}
      <div className="md:hidden px-3 pt-2 pb-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <div className="w-6 h-6 rounded-md bg-white text-[#0078ad] flex items-center justify-center font-bold text-xs">
              ম
            </div>
            <span className="text-base font-bold tracking-tight whitespace-nowrap leading-none">
              {t('brandName')}
            </span>
          </button>

          {/* Compact Location / Fulfillment Pill */}
          <button
            type="button"
            onClick={onOpenFulfillment}
            className="flex items-center gap-1 py-1 px-2.5 rounded-full bg-[#0c5273] text-[11px] font-medium max-w-[64%] cursor-pointer"
          >
            {isPickup ? (
              <Store className="w-3 h-3 text-[#fbbf24] shrink-0" />
            ) : (
              <MapPin className="w-3 h-3 text-[#fbbf24] shrink-0" />
            )}
            <span className="truncate leading-none">
              {isPickup ? `${t('pickupFrom')} · ₹0` : selectedArea}
            </span>
            <ChevronDown className="w-3 h-3 text-sky-200 shrink-0" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="relative"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#fbbf24]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t('searchClear')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>
    </header>
  );
}
