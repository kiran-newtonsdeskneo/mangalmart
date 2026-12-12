import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Globe,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { db } from '../firebase.js';
import { useStore } from '../context/StoreContext';
import { formatOrderTimestamp, formatRupee } from '../i18n';
import type { Order } from '../types';

interface MyOrdersPageProps {
  onStartShopping: () => void;
}

function getTimestampSeconds(ts: Order['createdAt']): number {
  if (!ts) return 0;
  if ('toMillis' in ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  if (typeof ts.seconds === 'number') {
    return ts.seconds * 1000;
  }
  return 0;
}

export function MyOrdersPage({ onStartShopping }: MyOrdersPageProps) {
  const {
    lang,
    setLoggedInLanguage,
    t,
    user,
    userProfile,
    logout,
    storeSettings,
  } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Real-time listener querying ONLY orders where userId == currentUser.uid
  // Client-side sort by createdAt descending (NO orderBy in Firestore query -> no composite index needed)
  useEffect(() => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Order[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            orderId: String(d.orderId ?? docSnap.id),
            userId: String(d.userId ?? ''),
            customerName: String(d.customerName ?? ''),
            phone: String(d.phone ?? ''),
            customerEmail: String(d.customerEmail ?? ''),
            fulfillmentType:
              d.fulfillmentType === 'Store Pickup' ? 'Store Pickup' : 'Home Delivery',
            area: String(d.area ?? ''),
            address: String(d.address ?? ''),
            paymentMethod: String(d.paymentMethod ?? ''),
            items: Array.isArray(d.items) ? d.items : [],
            subtotal: Number(d.subtotal ?? 0),
            deliveryCharge: Number(d.deliveryCharge ?? 0),
            discount: Number(d.discount ?? 0),
            couponCode: String(d.couponCode ?? ''),
            totalAmount: Number(d.totalAmount ?? 0),
            status: String(d.status ?? 'Pending'),
            deliveryPin: String(d.deliveryPin ?? ''),
            assignedDeliveryUid: String(d.assignedDeliveryUid ?? ''),
            assignedDeliveryName: String(d.assignedDeliveryName ?? ''),
            createdAt: d.createdAt ?? null,
            updatedAt: d.updatedAt ?? null,
          };
        });

        list.sort((a, b) => getTimestampSeconds(b.createdAt) - getTimestampSeconds(a.createdAt));
        setOrders(list);
        setLoading(false);
      },
      (error) => {
        console.error('Orders listener error:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'Pending':
        return t('statusPending');
      case 'Packing':
        return t('statusPacking');
      case 'Out for Delivery':
        return t('statusOutForDelivery');
      case 'Ready for Pickup':
        return t('statusReadyForPickup');
      case 'Delivered':
        return t('statusDelivered');
      case 'Cancelled':
        return t('statusCancelled');
      default:
        return status;
    }
  };

  const getStatusClasses = (status: string) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-50 text-[#15803d] border-emerald-200';
      case 'Cancelled':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'Out for Delivery':
      case 'Ready for Pickup':
        return 'bg-sky-50 text-[#0078ad] border-sky-200';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  const getProgressSteps = (order: Order) => {
    const steps =
      order.fulfillmentType === 'Store Pickup'
        ? [
            { key: 'Pending', label: t('statusPending') },
            { key: 'Packing', label: t('statusPacking') },
            { key: 'Ready for Pickup', label: t('statusReadyForPickup') },
            { key: 'Delivered', label: t('statusDelivered') },
          ]
        : [
            { key: 'Pending', label: t('statusPending') },
            { key: 'Packing', label: t('statusPacking') },
            { key: 'Out for Delivery', label: t('statusOutForDelivery') },
            { key: 'Delivered', label: t('statusDelivered') },
          ];

    const currentIndex = steps.findIndex((s) => s.key === order.status);
    return { steps, currentIndex: currentIndex === -1 ? 0 : currentIndex };
  };

  return (
    <div className="max-w-5xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7 md:space-y-6">
      {/* Account Bar with Language Switcher & Logout (Logged-in Users Only) */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-500">{t('loggedInAs')}</p>
          <h2 className="text-sm md:text-lg font-bold text-slate-900 truncate">
            {userProfile?.name || user?.displayName || user?.email}
          </h2>
          {user?.email && (
            <p className="text-[11px] md:text-xs text-slate-500 truncate">{user.email}</p>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Language Switcher for logged-in user */}
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <Globe className="w-3.5 h-3.5 text-slate-500 ml-1" />
            <button
              type="button"
              onClick={() => setLoggedInLanguage('bn')}
              className={`px-2.5 h-7 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-[#0078ad] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLoggedInLanguage('en')}
              className={`px-2.5 h-7 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#0078ad] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </div>

      {/* Orders List */}
      <div>
        <h1 className="text-[15px] md:text-2xl font-bold text-slate-900 mb-3 md:mb-4">
          {t('myOrdersTitle')}
        </h1>

        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 animate-pulse space-y-2.5"
              >
                <div className="flex justify-between">
                  <div className="h-4 bg-slate-100 rounded w-28" />
                  <div className="h-4 bg-slate-100 rounded w-20" />
                </div>
                <div className="h-3.5 bg-slate-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('noOrdersTitle')}
            </h2>
            <p className="text-xs md:text-sm text-slate-500 mt-1">{t('noOrdersDesc')}</p>
            <button
              type="button"
              onClick={onStartShopping}
              className="mt-4 px-5 h-9 md:h-10 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-semibold text-xs md:text-sm transition-colors cursor-pointer"
            >
              {t('startShopping')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 md:space-y-3">
            {orders.map((order) => {
              const totalItems = order.items.reduce((sum, i) => sum + Number(i.qty || 0), 0);
              const hasOos = order.items.some((i) => i.packStatus === 'out_of_stock');

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className="w-full text-left bg-white border border-slate-200 hover:border-[#0078ad]/50 hover:shadow-sm rounded-xl p-3 md:p-5 transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2.5 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm md:text-base font-bold text-slate-900 tabular-nums">
                          {order.orderId}
                        </span>
                        <span
                          className={`text-[10px] md:text-xs font-bold px-2 py-0.5 rounded border ${getStatusClasses(
                            order.status
                          )}`}
                        >
                          {getStatusLabel(order.status)}
                        </span>
                      </div>
                      <p className="text-[11px] md:text-xs text-slate-500 mt-1">
                        {formatOrderTimestamp(order.createdAt, lang)}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        {t('itemsCount', { count: totalItems })}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm md:text-lg font-bold text-slate-900 tabular-nums">
                        {formatRupee(order.totalAmount)}
                      </p>
                      <span className="inline-flex items-center gap-0.5 text-[11px] md:text-xs font-semibold text-[#0078ad] mt-0.5">
                        <span>{t('viewDetails')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[11px] md:text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      {order.fulfillmentType === 'Store Pickup' ? (
                        <Store className="w-3.5 h-3.5 text-[#15803d]" />
                      ) : (
                        <Truck className="w-3.5 h-3.5 text-[#0078ad]" />
                      )}
                      <span className="font-medium">
                        {order.fulfillmentType === 'Store Pickup'
                          ? t('storePickupTitle')
                          : `${t('homeDeliveryTitle')}${order.area ? ` · ${order.area}` : ''}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {hasOos && (
                        <span className="text-red-600 font-semibold">
                          {t('itemOutOfStockBadge')}
                        </span>
                      )}
                      {order.deliveryPin && order.status !== 'Cancelled' && (
                        <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded tabular-nums">
                          PIN: {order.deliveryPin}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live-Synced Private Order Detail Modal */}
      {activeOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
        >
          <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-4 py-3 md:px-5 md:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="order-detail-title" className="text-base md:text-lg font-bold text-slate-900 tabular-nums">
                  {t('orderDetailsTitle')} · {activeOrder.orderId}
                </h2>
                <p className="text-[11px] md:text-xs text-slate-500">
                  {formatOrderTimestamp(activeOrder.createdAt, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label={t('close')}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-3.5 md:p-5 space-y-4 md:space-y-5 overflow-y-auto">
              {/* Live Status Progress Tracker OR Cancelled Banner */}
              {activeOrder.status === 'Cancelled' ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-red-800">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-red-600" />
                  <p className="text-sm font-bold">{t('cancelledBanner')}</p>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  {(() => {
                    const { steps, currentIndex } = getProgressSteps(activeOrder);
                    return (
                      <div className="grid grid-cols-4 gap-2">
                        {steps.map((step, idx) => {
                          const completed = idx <= currentIndex;
                          const isCurrent = idx === currentIndex;
                          return (
                            <div key={step.key} className="relative flex flex-col items-center text-center">
                              {idx > 0 && (
                                <div
                                  className={`absolute top-3.5 -left-1/2 w-full h-0.5 ${
                                    idx <= currentIndex ? 'bg-[#0078ad]' : 'bg-slate-200'
                                  }`}
                                />
                              )}
                              <div
                                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                                  completed
                                    ? 'bg-[#0078ad] border-[#0078ad] text-white'
                                    : 'bg-white border-slate-300 text-slate-400'
                                } ${isCurrent ? 'ring-4 ring-sky-100' : ''}`}
                              >
                                {completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                              </div>
                              <span
                                className={`mt-2 text-[11px] leading-tight font-semibold ${
                                  completed ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Prominent 4-digit Secret PIN Box */}
              {activeOrder.deliveryPin && activeOrder.status !== 'Cancelled' && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <KeyRound className="w-4 h-4 text-amber-700" />
                      <span>{t('secretPinLabel')}</span>
                    </div>
                    <p className="text-xs text-amber-900/80 mt-1 max-w-md leading-snug">
                      {t('secretPinHelp')}
                    </p>
                  </div>
                  <div className="px-4 py-2 rounded-lg bg-white border border-amber-300 text-2xl font-bold tracking-[0.25em] text-slate-950 tabular-nums self-start sm:self-center shrink-0">
                    {activeOrder.deliveryPin}
                  </div>
                </div>
              )}

              {/* Fulfillment & Payment Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-slate-500">
                    {activeOrder.fulfillmentType === 'Store Pickup'
                      ? t('pickupStoreLabel')
                      : t('deliveryAddressLabel')}
                  </p>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    {activeOrder.fulfillmentType === 'Store Pickup' ? (
                      <Store className="w-4 h-4 text-[#15803d]" />
                    ) : (
                      <MapPin className="w-4 h-4 text-[#0078ad]" />
                    )}
                    <span>
                      {activeOrder.fulfillmentType === 'Store Pickup'
                        ? t('storePickupTitle')
                        : `${t('homeDeliveryTitle')}${activeOrder.area ? ` · ${activeOrder.area}` : ''}`}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600">
                    {activeOrder.address || storeSettings.storeAddress}
                  </p>
                  {activeOrder.fulfillmentType === 'Store Pickup' &&
                    storeSettings.storeMapsUrl && (
                      <a
                        href={storeSettings.storeMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 mt-1.5 px-3 py-1.5 rounded-lg bg-sky-50 text-[#0078ad] text-xs font-bold hover:bg-sky-100 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t('viewOnMaps')}</span>
                      </a>
                    )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-slate-500">{t('paymentMode')}</p>
                  <p className="font-bold text-slate-900">{activeOrder.paymentMethod}</p>
                  <p className="text-xs text-slate-600">
                    {activeOrder.customerName}
                    {activeOrder.phone ? ` · ${activeOrder.phone}` : ''}
                  </p>
                </div>
              </div>

              {/* Itemized Breakdown with Out-of-Stock Support */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#0078ad]" />
                  <span>{t('itemizedBreakdown')}</span>
                </h3>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                  {activeOrder.items.map((item, index) => {
                    const isOutOfStock = item.packStatus === 'out_of_stock';
                    const lineTotal = Number(item.price) * Number(item.qty);

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className={`p-3.5 flex items-start justify-between gap-3 ${
                          isOutOfStock ? 'bg-red-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold ${
                              isOutOfStock
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p
                            className={`text-xs mt-0.5 tabular-nums ${
                              isOutOfStock ? 'line-through text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {item.qty} × {formatRupee(item.price)}
                            {item.variant ? ` · ${item.variant}` : ''}
                          </p>
                          {isOutOfStock && (
                            <span className="inline-block mt-1.5 text-[11px] font-bold text-red-700 bg-red-100 border border-red-200 px-2 py-0.5 rounded">
                              {t('itemOutOfStockBadge')}
                            </span>
                          )}
                        </div>

                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            isOutOfStock ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {formatRupee(lineTotal)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {activeOrder.items.some((i) => i.packStatus === 'out_of_stock') && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {t('adjustedTotalNote')}
                  </p>
                )}
              </div>

              {/* Final Bill Breakdown */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>{t('billSummary')}</span>
                  <span className="tabular-nums">{formatRupee(activeOrder.subtotal)}</span>
                </div>
                {activeOrder.discount > 0 && (
                  <div className="flex justify-between text-[#15803d]">
                    <span>
                      {t('couponDiscount')}
                      {activeOrder.couponCode ? ` (${activeOrder.couponCode})` : ''}
                    </span>
                    <span className="tabular-nums font-semibold">
                      −{formatRupee(activeOrder.discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{t('deliveryCharge')}</span>
                  {activeOrder.deliveryCharge === 0 ? (
                    <span className="text-[#15803d] font-bold">{t('free')} (₹0)</span>
                  ) : (
                    <span className="tabular-nums">
                      {formatRupee(activeOrder.deliveryCharge)}
                    </span>
                  )}
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-bold text-slate-900">
                  <span>{t('finalPayable')}</span>
                  <span className="tabular-nums text-lg text-[#0078ad]">
                    {formatRupee(activeOrder.totalAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
