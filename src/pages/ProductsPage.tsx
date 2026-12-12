import { useMemo, useState } from 'react';
import { ArrowUpDown, PackageSearch, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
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
  const { t, getCategoryName, products, productsLoading, categories } = useStore();
  const [sortBy, setSortBy] = useState<SortOption>('default');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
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
        const hay = `${p.name} ${p.nameEn || ''} ${p.category} ${p.variant} ${p.description}`.toLowerCase();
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

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 space-y-3.5 md:px-6 md:py-6 md:space-y-5">
      {/* Top Filter & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-baseline justify-between sm:block">
          <h1 className="text-[15px] md:text-xl font-bold text-slate-900">
            {t('navProducts')}
          </h1>
          {!productsLoading && (
            <p className="text-[11px] md:text-xs text-slate-500 mt-0.5 tabular-nums">
              {t('itemsFound', { count: filteredProducts.length })}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full h-9 md:h-10 pl-8 pr-8 rounded-lg border border-slate-200 bg-white text-xs md:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t('searchClear')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-9 md:h-10 pl-8 pr-6 rounded-lg border border-slate-200 bg-white text-xs md:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0078ad] cursor-pointer"
            >
              <option value="default">{t('sortDefault')}</option>
              <option value="price-asc">{t('sortPriceAsc')}</option>
              <option value="price-desc">{t('sortPriceDesc')}</option>
              <option value="discount">{t('sortDiscount')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Horizontal Category Filter Strip */}
      <div className="flex items-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onSelectCategory('ALL')}
          className={`px-3 h-8 md:h-9 rounded-lg text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-[#0078ad] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0078ad]/50'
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
              className={`px-3 h-8 md:h-9 rounded-lg text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0078ad] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0078ad]/50'
              }`}
            >
              {getCategoryName(cat)}
            </button>
          );
        })}
      </div>

      {/* Product Grid */}
      {productsLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-2 md:p-3 space-y-2.5 animate-pulse"
            >
              <div className="h-28 md:h-36 bg-slate-100 rounded-lg" />
              <div className="h-3.5 bg-slate-100 rounded w-4/5" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
              <div className="h-8 bg-slate-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <PackageSearch className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
          <h2 className="text-sm md:text-base font-bold text-slate-900">
            {products.length === 0 ? t('storeEmptyTitle') : t('noProductsTitle')}
          </h2>
          <p className="text-xs md:text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {products.length === 0 ? t('storeEmptyDesc') : t('noProductsDesc')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('ALL');
                onSearchChange('');
              }}
              className="mt-4 px-4 h-9 rounded-lg bg-[#0078ad] hover:bg-[#0c5273] text-white text-xs md:text-sm font-semibold transition-colors cursor-pointer"
            >
              {t('resetFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 md:gap-4">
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
