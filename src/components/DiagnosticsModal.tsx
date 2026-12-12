import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { APP_BUILD_INFO, FIREBASE_CONFIG_STATUS } from '../config/appConfig';
import { getDiagnosticsCopy } from '../constants/diagnosticsCopy';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../utils/format';
import {
  getDealDiagnosticReasonText,
  getDealEligibility,
  isDealProduct,
} from '../utils/pricing';

interface DiagnosticsModalProps {
  open: boolean;
  onClose: () => void;
}

export function DiagnosticsModal({ open, onClose }: DiagnosticsModalProps) {
  const {
    lang,
    getProductName,
    products,
    productsLoading,
    productsError,
    productsErrorDetail,
    isOffline,
    retryLoadProducts,
    storeSettings,
    storeSettingsStatus,
    storeSettingsError,
    fulfillmentType,
    selectedArea,
    cart,
    cartTotals,
    lastOrderError,
    clearOrderError,
    firebaseConfigError,
    showToast,
  } = useStore();

  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copy = getDiagnosticsCopy(lang);
  const dealProducts = products.filter((p) => isDealProduct(p));
  const dealCandidates = products.filter(
    (p) => isDealProduct(p) || Boolean(p.deal) || p.price <= 0
  );

  const sanitizedReport = {
    build: {
      version: APP_BUILD_INFO.version,
      timestamp: APP_BUILD_INFO.timestamp,
      mode: APP_BUILD_INFO.mode,
    },
    backend: {
      configured: FIREBASE_CONFIG_STATUS.ok && !firebaseConfigError,
      projectId: FIREBASE_CONFIG_STATUS.projectId || '(missing)',
      authDomain: FIREBASE_CONFIG_STATUS.authDomain || '(missing)',
      databaseId: FIREBASE_CONFIG_STATUS.databaseId,
      missingEnvKeys: FIREBASE_CONFIG_STATUS.missingKeys,
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      isOffline,
    },
    catalog: {
      productsLoaded: products.length,
      productsLoading,
      productsError,
      productsErrorDetail,
      dealItemsCount: dealProducts.length,
      unconfiguredZeroPriceCount: products.filter(
        (p) => !isDealProduct(p) && p.price <= 0
      ).length,
    },
    settings: {
      status: storeSettingsStatus,
      error: storeSettingsError,
      fulfillmentType,
      selectedArea,
      deliveryFee: storeSettings.deliveryFee,
      freeDeliveryMin: storeSettings.freeDeliveryMin,
      minOrderValue: storeSettings.minOrderValue,
      isClosed: Boolean(storeSettings.isClosed),
      openHour: storeSettings.openHour ?? 7,
      closeHour: storeSettings.closeHour ?? 21,
      sameDayCutoffHour: storeSettings.sameDayCutoffHour,
      deliveryAreasCount: storeSettings.deliveryAreas.length,
    },
    cart: {
      itemLines: cart.length,
      regularItemCount: cartTotals.regularItemCount,
      dealItemCount: cartTotals.dealItemCount,
      qualifyingAmount: cartTotals.qualifyingAmount,
      deliveryFee: cartTotals.deliveryFee,
      grandTotal: cartTotals.grandTotal,
    },
    deals: dealCandidates.map((p) => {
      const elig = getDealEligibility(p, cartTotals.qualifyingAmount);
      return {
        id: p.id,
        name: getProductName(p),
        isActiveDeal: isDealProduct(p),
        price: p.price,
        dealPrice: p.deal?.dealPrice ?? null,
        minCartValue: p.deal?.minCartValue ?? null,
        stock: p.stock,
        stockLimit: p.deal?.stockLimit ?? null,
        unlocked: elig.unlocked,
        eligibleToAdd: elig.eligibleToAdd,
        reason: getDealDiagnosticReasonText(p, cartTotals.qualifyingAmount, 'en'),
      };
    }),
    lastOrderError,
  };

  const handleCopyReport = async () => {
    const text = JSON.stringify(sanitizedReport, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast(copy.copiedReportBtn, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(copy.copyReportBtn, 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-modal-title"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col pb-safe">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 py-3.5 md:px-5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Activity className="w-5 h-5 text-[#fbbf24] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 id="diagnostics-modal-title" className="text-base md:text-lg font-bold leading-snug">
                {copy.diagnosticsTitle}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{copy.diagnosticsSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-300 hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 md:p-5 space-y-4 overflow-y-auto text-[13px] text-slate-800">
          {/* Build & Backend */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              {copy.sectionBuildBackend}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
              <div>
                <span className="text-slate-500">Version:</span>{' '}
                <strong className="text-slate-900">{APP_BUILD_INFO.version}</strong>
              </div>
              <div>
                <span className="text-slate-500">Built:</span>{' '}
                <strong className="text-slate-900">{APP_BUILD_INFO.timestamp}</strong>
              </div>
              <div>
                <span className="text-slate-500">Project ID:</span>{' '}
                <strong className="text-slate-900">
                  {FIREBASE_CONFIG_STATUS.projectId || '(missing)'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Auth Domain:</span>{' '}
                <strong className="text-slate-900">
                  {FIREBASE_CONFIG_STATUS.authDomain || '(missing)'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">DB ID:</span>{' '}
                <strong className="text-slate-900">{FIREBASE_CONFIG_STATUS.databaseId}</strong>
              </div>
              <div>
                <span className="text-slate-500">Network:</span>{' '}
                <strong className={isOffline ? 'text-red-700' : 'text-[#15803d]'}>
                  {isOffline ? 'offline' : 'online'}
                </strong>
              </div>
            </div>
            {(firebaseConfigError || FIREBASE_CONFIG_STATUS.missingKeys.length > 0) && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2 text-xs text-red-800 font-mono break-all">
                {firebaseConfigError ||
                  `Missing env keys: ${FIREBASE_CONFIG_STATUS.missingKeys.join(', ')}`}
              </div>
            )}
          </section>

          {/* Catalog & Delivery Settings */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                {copy.sectionCatalogSettings}
              </h3>
              <button
                type="button"
                onClick={retryLoadProducts}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{copy.retryBtn}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Products</p>
                <p className="font-bold text-slate-900 tabular-nums">{products.length}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Active Deals</p>
                <p className="font-bold text-slate-900 tabular-nums">{dealProducts.length}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Settings Doc</p>
                <p
                  className={`font-bold ${
                    storeSettingsStatus === 'loaded'
                      ? 'text-[#15803d]'
                      : storeSettingsStatus === 'loading'
                        ? 'text-slate-700'
                        : 'text-red-700'
                  }`}
                >
                  {storeSettingsStatus}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Delivery Fee</p>
                <p className="font-bold text-slate-900 tabular-nums">
                  {formatRupee(storeSettings.deliveryFee, lang)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Free Above</p>
                <p className="font-bold text-slate-900 tabular-nums">
                  {formatRupee(storeSettings.freeDeliveryMin, lang)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <p className="text-slate-500">Min Order</p>
                <p className="font-bold text-slate-900 tabular-nums">
                  {formatRupee(storeSettings.minOrderValue, lang)}
                </p>
              </div>
            </div>
            {(productsError || storeSettingsError) && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs text-amber-900 space-y-1 font-mono break-all">
                {productsErrorDetail && <p>Products: {productsErrorDetail}</p>}
                {storeSettingsError && <p>Settings: {storeSettingsError}</p>}
              </div>
            )}
          </section>

          {/* Cart & Qualifying Amount */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              {copy.sectionCartQualifying}
            </h3>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <span>
                Mode: <strong>{fulfillmentType}</strong>
              </span>
              <span>
                Area: <strong>{selectedArea || '(none)'}</strong>
              </span>
              <span>
                Qualifying: <strong className="tabular-nums">{formatRupee(cartTotals.qualifyingAmount, lang)}</strong>
              </span>
              <span>
                Fee: <strong className="tabular-nums">{formatRupee(cartTotals.deliveryFee, lang)}</strong>
              </span>
              <span>
                Total: <strong className="tabular-nums">{formatRupee(cartTotals.grandTotal, lang)}</strong>
              </span>
            </div>
          </section>

          {/* Deal Items Breakdown */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              {copy.sectionDealBreakdown}
            </h3>
            {dealCandidates.length === 0 ? (
              <p className="text-xs text-slate-600">{copy.noDealCandidates}</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {dealCandidates.map((item) => {
                  const elig = getDealEligibility(item, cartTotals.qualifyingAmount);
                  const reasonText = getDealDiagnosticReasonText(
                    item,
                    cartTotals.qualifyingAmount,
                    lang
                  );
                  return (
                    <div key={item.id} className="p-2.5 bg-white space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">
                          {getProductName(item)} ({item.id})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold shrink-0 ${
                            elig.eligibleToAdd
                              ? 'bg-emerald-50 text-[#15803d]'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {elig.eligibleToAdd ? 'UNLOCKED' : isDealProduct(item) ? 'LOCKED' : 'INVALID/OFF'}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Deal: {formatRupee(item.deal?.dealPrice ?? item.price, lang)} · Min Cart:{' '}
                        {formatRupee(item.deal?.minCartValue ?? 0, lang)} · Stock: {item.stock}
                        {item.deal?.stockLimit !== undefined ? ` (cap ${item.deal.stockLimit})` : ''}
                      </p>
                      <p className="font-semibold text-slate-800">{reasonText}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Last Order / Validation Error */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                {copy.sectionLastOrderError}
              </h3>
              {lastOrderError && (
                <button
                  type="button"
                  onClick={clearOrderError}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{copy.clearErrorBtn}</span>
                </button>
              )}
            </div>
            {lastOrderError ? (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 space-y-1 text-xs text-red-900">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span>
                    [{lastOrderError.source}] {lastOrderError.code}
                  </span>
                </div>
                <p>{lastOrderError.userMessage}</p>
                <p className="font-mono text-[11px] text-red-800 break-all">
                  {lastOrderError.message} · {lastOrderError.timestamp}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600">{copy.noOrderError}</p>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#15803d]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? copy.copiedReportBtn : copy.copyReportBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 min-h-[40px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-xs font-bold cursor-pointer"
          >
            {copy.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
