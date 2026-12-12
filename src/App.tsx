import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { APP_BUILD_INFO } from './config/appConfig';
import { getDiagnosticsCopy } from './constants/diagnosticsCopy';
import { StoreProvider, useStore } from './context/StoreContext';
import type { PageRoute, PolicyType, Product } from './types';
import {
  buildTelHref,
  buildWhatsAppHref,
  getSafeHref,
  getStoreOpenStatus,
} from './utils/pricing';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { FloatingCartBar } from './components/FloatingCartBar';
import { FulfillmentModal } from './components/FulfillmentModal';
import { AuthModal } from './components/AuthModal';
import { DiagnosticsModal } from './components/DiagnosticsModal';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { ProfilePage } from './pages/ProfilePage';
import { MorePage } from './pages/MorePage';
import { PolicyPage } from './pages/PolicyPage';

function StorefrontShell() {
  const {
    lang,
    t,
    user,
    authLoading,
    products,
    productsLoading,
    storeSettings,
    toasts,
    cart,
    cartCount,
  } = useStore();

  const [currentPage, setCurrentPage] = useState<PageRoute>('home');
  const [previousPage, setPreviousPage] = useState<PageRoute>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyType>('about');
  const [splashDismissed, setSplashDismissed] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fulfillmentModalOpen, setFulfillmentModalOpen] = useState(false);
  const [fulfillmentFocus, setFulfillmentFocus] = useState<'area' | 'mode'>('mode');
  const [authModalReason, setAuthModalReason] = useState<
    'checkout' | 'orders' | 'profile' | null
  >(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('debug') === '1';
  });

  const pageBackHandlerRef = useRef<(() => boolean) | null>(null);
  const stateRef = useRef({
    mobileMenuOpen: false,
    fulfillmentModalOpen: false,
    authModalReason: null as 'checkout' | 'orders' | 'profile' | null,
    diagnosticsOpen: false,
    currentPage: 'home' as PageRoute,
    previousPage: 'home' as PageRoute,
    searchQuery: '',
    selectedCategory: 'ALL',
  });

  useEffect(() => {
    stateRef.current = {
      mobileMenuOpen,
      fulfillmentModalOpen,
      authModalReason,
      diagnosticsOpen,
      currentPage,
      previousPage,
      searchQuery,
      selectedCategory,
    };
  }, [
    mobileMenuOpen,
    fulfillmentModalOpen,
    authModalReason,
    diagnosticsOpen,
    currentPage,
    previousPage,
    searchQuery,
    selectedCategory,
  ]);

  // Lightweight branded initial splash capped at 900ms max
  useEffect(() => {
    if (!authLoading && !productsLoading) {
      setSplashDismissed(true);
      return;
    }
    const timer = window.setTimeout(() => setSplashDismissed(true), 900);
    return () => window.clearTimeout(timer);
  }, [authLoading, productsLoading]);

  const pushAppHistory = useCallback((tag: string) => {
    try {
      window.history.pushState({ mmLayer: tag }, '');
    } catch {
      // Ignore if restricted in sandboxed WebView
    }
  }, []);

  // Android WebView / Browser Back button handler via History API
  useEffect(() => {
    const handlePopState = () => {
      if (pageBackHandlerRef.current && pageBackHandlerRef.current()) {
        return;
      }
      const s = stateRef.current;
      if (s.diagnosticsOpen) {
        setDiagnosticsOpen(false);
        return;
      }
      if (s.mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }
      if (s.fulfillmentModalOpen) {
        setFulfillmentModalOpen(false);
        return;
      }
      if (s.authModalReason !== null) {
        setAuthModalReason(null);
        return;
      }
      if (s.currentPage === 'product-detail') {
        setCurrentPage(s.previousPage === 'product-detail' ? 'products' : s.previousPage);
        return;
      }
      if (s.currentPage === 'policy') {
        setCurrentPage(s.previousPage === 'more' ? 'more' : 'home');
        return;
      }
      if (s.currentPage === 'checkout') {
        setCurrentPage('cart');
        return;
      }
      if (s.currentPage === 'products' && (s.searchQuery.trim() || s.selectedCategory !== 'ALL')) {
        setSearchQuery('');
        setSelectedCategory('ALL');
        setCurrentPage(s.previousPage === 'products' ? 'home' : s.previousPage);
        return;
      }
      if (s.currentPage !== 'home') {
        setCurrentPage('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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

  useEffect(() => {
    if (
      !user &&
      (currentPage === 'orders' ||
        currentPage === 'checkout' ||
        currentPage === 'profile')
    ) {
      setCurrentPage('home');
    }
  }, [user, currentPage]);

  const openFulfillmentModal = (focus: 'area' | 'mode' = 'mode') => {
    setFulfillmentFocus(focus);
    setFulfillmentModalOpen(true);
    pushAppHistory('fulfillment');
  };

  const openAuthModal = (reason: 'checkout' | 'orders' | 'profile') => {
    setAuthModalReason(reason);
    pushAppHistory('auth');
  };

  const handleSetMobileMenuOpen = (open: boolean) => {
    setMobileMenuOpen(open);
    if (open) pushAppHistory('menu');
  };

  const handleOpenDiagnostics = useCallback(() => {
    setDiagnosticsOpen(true);
    pushAppHistory('diagnostics');
  }, [pushAppHistory]);

  const diagCopy = getDiagnosticsCopy(lang);

  const navigateTo = (page: PageRoute) => {
    if (page === 'orders' && !user) {
      openAuthModal('orders');
      return;
    }
    if (page === 'profile' && !user) {
      openAuthModal('profile');
      return;
    }
    if (page === 'checkout') {
      if (cart.length === 0) {
        setCurrentPage('cart');
        return;
      }
      if (!user) {
        openAuthModal('checkout');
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

    if (page !== 'home' && page !== currentPage) {
      setPreviousPage(currentPage);
      pushAppHistory(page);
    }

    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPolicy = (policy: PolicyType) => {
    setPreviousPage(currentPage);
    setSelectedPolicy(policy);
    pushAppHistory(`policy-${policy}`);
    setCurrentPage('policy');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProduct = (product: Product) => {
    if (currentPage !== 'product-detail') {
      setPreviousPage(currentPage);
      pushAppHistory('product-detail');
    }
    setSelectedProduct(product);
    setCurrentPage('product-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    if (q.trim() && currentPage !== 'products') {
      setPreviousPage(currentPage);
      pushAppHistory('products');
      setCurrentPage('products');
    }
  };

  const handleSearchSubmit = () => {
    if (currentPage !== 'products') {
      setPreviousPage(currentPage);
      pushAppHistory('products');
      setCurrentPage('products');
    }
  };

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    if (currentPage !== 'products') {
      setPreviousPage(currentPage);
      pushAppHistory('products');
    }
    setCurrentPage('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = () => {
    const target = authModalReason;
    setAuthModalReason(null);
    if (target === 'checkout') {
      pushAppHistory('checkout');
      setCurrentPage('checkout');
    } else if (target === 'orders') {
      pushAppHistory('orders');
      setCurrentPage('orders');
    } else if (target === 'profile') {
      pushAppHistory('profile');
      setCurrentPage('profile');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const storeStatus = getStoreOpenStatus(storeSettings);
  const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);
  const telHref = buildTelHref(storeSettings.storePhone);
  const waHref = buildWhatsAppHref(storeSettings.storeWhatsApp);
  const hasRegistrations = Boolean(
    storeSettings.fssaiNumber?.trim() ||
      storeSettings.gstNumber?.trim() ||
      storeSettings.businessRegNo?.trim()
  );

  const showInitialSplash = !splashDismissed && productsLoading && products.length === 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      {showInitialSplash && (
        <div
          aria-live="polite"
          className="fixed inset-0 z-50 bg-[#0078ad] text-white flex flex-col items-center justify-center gap-3 px-6"
        >
          <div className="w-16 h-16 rounded-2xl bg-white text-[#0078ad] flex items-center justify-center text-3xl font-extrabold shadow-lg">
            ম
          </div>
          <p className="text-xl font-bold tracking-tight">{t('brandName')}</p>
          <p className="text-sm text-sky-100">{t('splashLoading')}</p>
        </div>
      )}

      <Header
        currentPage={currentPage}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        onSelectCategory={handleSelectCategory}
        onSelectProduct={handleOpenProduct}
        onNavigate={navigateTo}
        onOpenFulfillment={openFulfillmentModal}
        onOpenDiagnostics={handleOpenDiagnostics}
        mobileMenuOpen={mobileMenuOpen}
        onSetMobileMenuOpen={handleSetMobileMenuOpen}
      />

      <main
        className={`flex-1 md:pb-8 ${
          cartCount > 0 &&
          (currentPage === 'home' ||
            currentPage === 'products' ||
            currentPage === 'product-detail')
            ? 'pb-32'
            : 'pb-20'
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
            onOpenFulfillment={openFulfillmentModal}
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
            onBack={() =>
              navigateTo(previousPage === 'product-detail' ? 'products' : previousPage)
            }
            onBuyNow={() => {
              if (!user) {
                openAuthModal('checkout');
              } else {
                pushAppHistory('checkout');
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
          <MyOrdersPage
            onStartShopping={() => navigateTo('products')}
            onOpenCart={() => navigateTo('cart')}
            onOpenProfile={() => navigateTo('profile')}
            registerBackHandler={(handler) => {
              pageBackHandlerRef.current = handler;
            }}
            onModalHistoryPush={() => pushAppHistory('order-modal')}
          />
        )}

        {currentPage === 'profile' && user && (
          <ProfilePage
            registerBackHandler={(handler) => {
              pageBackHandlerRef.current = handler;
            }}
            onModalHistoryPush={(tag) => pushAppHistory(tag)}
          />
        )}

        {currentPage === 'more' && (
          <MorePage
            onOpenProfile={() => navigateTo('profile')}
            onOpenOrders={() => navigateTo('orders')}
            onOpenPolicy={handleOpenPolicy}
          />
        )}

        {currentPage === 'policy' && (
          <PolicyPage
            policyType={selectedPolicy}
            onBack={() =>
              navigateTo(previousPage === 'more' ? 'more' : 'home')
            }
          />
        )}
      </main>

      {/* Storefront Footer with Store Contact Info, Optional Licences & Policy Links */}
      <footer className="bg-white border-t border-slate-200 mb-14 md:mb-0 pb-safe">
        <div className="max-w-7xl mx-auto px-3 md:px-6 py-5 md:py-7 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px] text-slate-600">
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900">
                {storeSettings.storeName}
              </p>
              <div className="flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
                <span>{storeSettings.storeAddress}</span>
              </div>
              {safeMapsHref && (
                <a
                  href={safeMapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0078ad] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('viewOnMaps')}</span>
                </a>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900">
                {t('openingHoursTitle')}
              </p>
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#15803d] shrink-0" />
                <span>{storeStatus.getHoursLabel(lang)}</span>
              </div>
              {(telHref || waHref) && (
                <div className="flex items-center gap-3 flex-wrap pt-0.5">
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1 font-semibold text-[#0078ad] hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{storeSettings.storePhone}</span>
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#15803d] hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('whatsappStore')}</span>
                    </a>
                  )}
                </div>
              )}
              {hasRegistrations && (
                <div className="text-[12px] text-slate-500 pt-0.5 space-x-2">
                  {storeSettings.fssaiNumber?.trim() && (
                    <span>FSSAI: {storeSettings.fssaiNumber.trim()}</span>
                  )}
                  {storeSettings.gstNumber?.trim() && (
                    <span>GSTIN: {storeSettings.gstNumber.trim()}</span>
                  )}
                  {storeSettings.businessRegNo?.trim() && (
                    <span>Reg: {storeSettings.businessRegNo.trim()}</span>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900">
                {t('policiesSectionTitle')}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('about')}
                  className="text-left font-semibold text-slate-700 hover:text-[#0078ad] cursor-pointer"
                >
                  {t('policyAbout')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('privacy')}
                  className="text-left font-semibold text-slate-700 hover:text-[#0078ad] cursor-pointer"
                >
                  {t('policyPrivacy')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('terms')}
                  className="text-left font-semibold text-slate-700 hover:text-[#0078ad] cursor-pointer"
                >
                  {t('policyTerms')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('refund')}
                  className="text-left font-semibold text-slate-700 hover:text-[#0078ad] cursor-pointer"
                >
                  {t('policyRefund')}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[13px] text-slate-600 text-center sm:text-left">
            <p className="font-semibold text-slate-800">{t('footerRights')}</p>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1">
              <span>{t('footerSub')}</span>
              <span className="text-[12px] font-mono text-slate-500">
                {diagCopy.buildLabel}: {APP_BUILD_INFO.version} · {APP_BUILD_INFO.timestamp}
              </span>
            </div>
          </div>
        </div>
      </footer>

      <FloatingCartBar
        currentPage={currentPage}
        onOpenCart={() => navigateTo('cart')}
      />

      <BottomNav currentPage={currentPage} onNavigate={navigateTo} />

      <FulfillmentModal
        open={fulfillmentModalOpen}
        initialFocus={fulfillmentFocus}
        onClose={() => setFulfillmentModalOpen(false)}
      />

      <AuthModal
        open={authModalReason !== null}
        reason={authModalReason ?? 'checkout'}
        onClose={() => setAuthModalReason(null)}
        onSuccess={handleAuthSuccess}
      />

      <DiagnosticsModal
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
      />

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className={`fixed ${
            cartCount > 0
              ? 'bottom-[calc(7.5rem+env(safe-area-inset-bottom,0px))]'
              : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
          } md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-xs pointer-events-none`}
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg pointer-events-auto ${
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
