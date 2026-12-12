import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import type { PageRoute, Product } from './types';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { FloatingCartBar } from './components/FloatingCartBar';
import { FulfillmentModal } from './components/FulfillmentModal';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { MyOrdersPage } from './pages/MyOrdersPage';

function StorefrontShell() {
  const { t, user, products, toasts, cart, cartCount } = useStore();

  const [currentPage, setCurrentPage] = useState<PageRoute>('home');
  const [previousPage, setPreviousPage] = useState<PageRoute>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [fulfillmentModalOpen, setFulfillmentModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<'checkout' | 'orders' | null>(null);

  // Deep-link support for shared product links (?product=<id>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get('product');
    if (productId && products.length > 0) {
      const matched = products.find((p) => p.id === productId);
      if (matched) {
        setSelectedProduct(matched);
        setCurrentPage('product-detail');
      }
    }
  }, [products]);

  // If user logs out while on a protected page, gracefully return to Home
  useEffect(() => {
    if (!user && (currentPage === 'orders' || currentPage === 'checkout')) {
      setCurrentPage('home');
    }
  }, [user, currentPage]);

  const navigateTo = (page: PageRoute) => {
    if (page === 'orders' && !user) {
      setAuthModalReason('orders');
      return;
    }
    if (page === 'checkout') {
      if (cart.length === 0) {
        setCurrentPage('cart');
        return;
      }
      if (!user) {
        setAuthModalReason('checkout');
        return;
      }
    }

    if (page !== 'product-detail') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('product')) {
        url.searchParams.delete('product');
        window.history.replaceState({}, '', url.toString());
      }
    }

    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProduct = (product: Product) => {
    if (currentPage !== 'product-detail') {
      setPreviousPage(currentPage);
    }
    setSelectedProduct(product);
    setCurrentPage('product-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    if (q.trim() && currentPage !== 'products') {
      setCurrentPage('products');
    }
  };

  const handleSearchSubmit = () => {
    if (currentPage !== 'products') {
      setCurrentPage('products');
    }
  };

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setCurrentPage('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = () => {
    const target = authModalReason;
    setAuthModalReason(null);
    if (target === 'checkout') {
      setCurrentPage('checkout');
    } else if (target === 'orders') {
      setCurrentPage('orders');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        currentPage={currentPage}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        onNavigate={navigateTo}
        onOpenFulfillment={() => setFulfillmentModalOpen(true)}
      />

      <main
        className={`flex-1 md:pb-8 ${
          cartCount > 0 &&
          (currentPage === 'home' ||
            currentPage === 'products' ||
            currentPage === 'product-detail')
            ? 'pb-28'
            : 'pb-16'
        }`}
      >
        {currentPage === 'home' && (
          <HomePage
            onSelectCategory={handleSelectCategory}
            onSelectProduct={handleOpenProduct}
            onViewAllProducts={() => {
              setSelectedCategory('ALL');
              navigateTo('products');
            }}
            onOpenFulfillment={() => setFulfillmentModalOpen(true)}
          />
        )}

        {currentPage === 'products' && (
          <ProductsPage
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onSelectProduct={handleOpenProduct}
          />
        )}

        {currentPage === 'product-detail' && selectedProduct && (
          <ProductDetailPage
            product={selectedProduct}
            onBack={() => navigateTo(previousPage === 'product-detail' ? 'products' : previousPage)}
            onBuyNow={() => {
              if (!user) {
                setAuthModalReason('checkout');
              } else {
                setCurrentPage('checkout');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            onSelectProduct={handleOpenProduct}
          />
        )}

        {currentPage === 'cart' && (
          <CartPage
            onContinueShopping={() => navigateTo('products')}
            onProceedToCheckout={() => navigateTo('checkout')}
          />
        )}

        {currentPage === 'checkout' && user && (
          <CheckoutPage
            onBackToCart={() => navigateTo('cart')}
            onViewOrders={() => navigateTo('orders')}
            onContinueShopping={() => navigateTo('home')}
          />
        )}

        {currentPage === 'orders' && user && (
          <MyOrdersPage onStartShopping={() => navigateTo('products')} />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 mb-14 md:mb-0">
        <div className="max-w-7xl mx-auto px-3 md:px-6 py-4 md:py-6 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px] md:text-xs text-slate-500 text-center sm:text-left">
          <p className="font-semibold text-slate-700">{t('footerRights')}</p>
          <p>{t('footerSub')}</p>
        </div>
      </footer>

      {/* Blinkit/JioMart-style Floating Mini Cart Bar on Mobile */}
      <FloatingCartBar
        currentPage={currentPage}
        onOpenCart={() => navigateTo('cart')}
      />

      {/* Mobile Fixed 4-Tab Bottom Nav */}
      <BottomNav currentPage={currentPage} onNavigate={navigateTo} />

      {/* Fulfillment Selector Modal */}
      <FulfillmentModal
        open={fulfillmentModalOpen}
        onClose={() => setFulfillmentModalOpen(false)}
      />

      {/* Auth Gate Modal (Triggered ONLY at Checkout or My Orders) */}
      <AuthModal
        open={authModalReason !== null}
        reason={authModalReason ?? 'checkout'}
        onClose={() => setAuthModalReason(null)}
        onSuccess={handleAuthSuccess}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className={`fixed ${
            cartCount > 0 ? 'bottom-28' : 'bottom-16'
          } md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-xs pointer-events-none`}
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg pointer-events-auto ${
                toast.type === 'error'
                  ? 'bg-red-700 text-white'
                  : toast.type === 'success'
                    ? 'bg-[#15803d] text-white'
                    : 'bg-slate-900 text-white'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <StorefrontShell />
    </StoreProvider>
  );
}
