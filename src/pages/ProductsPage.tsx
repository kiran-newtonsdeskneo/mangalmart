import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  PackageSearch,
  RefreshCw,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isDealProduct } from '../utils/pricing';
import type { Product } from '../types';
import { ProductCard } from '../components/ProductCard';

type SortOption = 'default' | 'price-asc' | 'price-desc' | 'discount';

interface ProductsPageProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  onSelectProduct: (product: Product) => void;
}

export function ProductsPage({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  onSelectProduct,
}: ProductsPageProps) {
  const {
    t,
    getCategoryName,
    products,
    productsLoading,
    productsError,
    isOffline,
    retryLoadProducts,
    categories,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useStore();
  const [sortBy, setSortBy] = useState<SortOption>('default');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (isDealProduct(p)) return false;

      if (selectedCategory !== 'ALL') {
        const selectedCatObj = categories.find((c) => c.name === selectedCategory);
        const prodCat = (p.category || '').trim().toLowerCase();
        const matchesBn = prodCat === selectedCategory.trim().toLowerCase();
        const matchesEn =
          selectedCatObj?.nameEn &&
          prodCat === selectedCatObj.nameEn.trim().toLowerCase();
        if (!matchesBn && !matchesEn) return false;
      }

      if (q) {
        const keywordsText = Array.isArray(p.keywords)
          ? p.keywords.join(' ')
          : p.keywords || '';
        const hay = `${p.name} ${p.nameBn || ''} ${p.nameEn || ''} ${p.brand || ''} ${p.category} ${p.variant} ${p.description} ${keywordsText}`.toLowerCase();
        return hay.includes(q);
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'discount') {
      sorted.sort((a, b) => {
        const discA = a.mrp > 0 ? (a.mrp - a.price) / a.mrp : 0;
        const discB = b.mrp > 0 ? (b.mrp - b.price) / b.mrp : 0;
        return discB - discA;
      });
    }
    return sorted;
  }, [products, categories, selectedCategory, searchQuery, sortBy]);

  const hasActiveFilter = selectedCategory !== 'ALL' || searchQuery.trim() !== '';
  const showOfflineOrError = (isOffline || productsError) && products.length === 0;

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-6 md:space-y-5">
      {/* Top Filter & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-baseline justify-between sm:block">
          <h1 className="text-lg md:text-2xl font-bold text-slate-900">
            {t('navProducts')}
          </h1>
          {!productsLoading && (
            <p className="text-[13px] md:text-sm text-slate-600 mt-0.5 tabular-nums">
              {t('itemsFound', { count: filteredProducts.length })}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) addRecentSearch(searchQuery.trim());
            }}
            className="relative flex-1 sm:w-64 sm:flex-initial"
          >
            <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onBlur={() => {
                if (searchQuery.trim()) addRecentSearch(searchQuery.trim());
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="w-full h-11 pl-9 pr-11 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t('searchClear')}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          <div className="relative shrink-0">
            <ArrowUpDown className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-11 pl-9 pr-6 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0078ad] cursor-pointer"
            >
              <option value="default">{t('sortDefault')}</option>
              <option value="price-asc">{t('sortPriceAsc')}</option>
              <option value="price-desc">{t('sortPriceDesc')}</option>
              <option value="discount">{t('sortDiscount')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Clickable Recent Searches Chips (when query is empty) */}
      {!searchQuery.trim() && recentSearches.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[12px] font-bold text-slate-600 whitespace-nowrap shrink-0 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{t('recentSearches')}:</span>
          </span>
          {recentSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onSearchChange(term)}
              className="px-3 min-h-[36px] rounded-full bg-white border border-slate-200 hover:border-[#0078ad] text-[13px] font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={clearRecentSearches}
            className="text-[12px] font-semibold text-[#0078ad] hover:underline whitespace-nowrap shrink-0 px-1.5 cursor-pointer"
          >
            {t('clearHistory')}
          </button>
        </div>
      )}

      {/* Horizontal Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onSelectCategory('ALL')}
          className={`px-3.5 min-h-[44px] rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-[#0078ad] text-white'
              : 'bg-white border border-slate-300 text-slate-700 hover:border-[#0078ad]/60'
          }`}
        >
          {t('allCategories')}
        </button>

        {categories.map((cat) => {
          const isActive = selectedCategory === cat.name;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className={`px-3.5 min-h-[44px] rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0078ad] text-white'
                  : 'bg-white border border-slate-300 text-slate-700 hover:border-[#0078ad]/60'
              }`}
            >
              {getCategoryName(cat)}
            </button>
          );
        })}
      </div>

      {/* Product Grid / States */}
      {productsLoading ? (
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-2.5 md:p-3 space-y-2.5 animate-pulse"
            >
              <div className="aspect-square bg-slate-100 rounded-lg" />
              <div className="h-4 bg-slate-100 rounded w-4/5" />
              <div className="h-3.5 bg-slate-100 rounded w-1/2" />
              <div className="h-11 bg-slate-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : showOfflineOrError ? (
        <div
          role="alert"
          className="bg-white border border-red-200 rounded-xl p-8 text-center space-y-3"
        >
          <WifiOff className="w-10 h-10 text-red-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {isOffline ? t('offlineTitle') : t('loadErrorTitle')}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {isOffline ? t('offlineDesc') : t('loadErrorDesc')}
          </p>
          <button
            type="button"
            onClick={retryLoadProducts}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t('retry')}</span>
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <PackageSearch className="w-10 h-10 text-slate-500 mx-auto mb-2.5" />
          <h2 className="text-base font-bold text-slate-900">
            {products.length === 0 ? t('storeEmptyTitle') : t('noProductsTitle')}
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            {products.length === 0 ? t('storeEmptyDesc') : t('noProductsDesc')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('ALL');
                onSearchChange('');
              }}
              className="mt-4 px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {t('resetFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
            />
          ))}
        </div>
      )}
    </div>
  );
}
