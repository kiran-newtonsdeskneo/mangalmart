import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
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
  RefreshCw,
  RotateCcw,
  Sparkles,
  Store,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { db } from '../firebase.js';
import { type ReorderSkippedItem, useStore } from '../context/StoreContext';
import {
  formatNumber,
  formatOrderTimestamp,
  formatRupee,
  formatUnit,
  toLocalizedDigits,
} from '../utils/format';
import { emitOrderStatusTransition } from '../utils/orderStatus';
import { getSafeHref } from '../utils/pricing';
import type { Order } from '../types';
import { ConfirmModal } from '../components/ConfirmModal';

interface MyOrdersPageProps {
  onStartShopping: () => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  registerBackHandler?: (handler: (() => boolean) | null) => void;
  onModalHistoryPush?: () => void;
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

export function MyOrdersPage({
  onStartShopping,
  onOpenCart,
  onOpenProfile,
  registerBackHandler,
  onModalHistoryPush,
}: MyOrdersPageProps) {
  const {
    lang,
    setLanguage,
    t,
    user,
    userProfile,
    logout,
    storeSettings,
    reorderOrderItems,
    showToast,
  } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [reorderModal, setReorderModal] = useState<{
    addedCount: number;
    skippedItems: ReorderSkippedItem[];
  } | null>(null);

  const [cancelOrderTarget, setCancelOrderTarget] = useState<Order | null>(null);
  const [cancelReasonKey, setCancelReasonKey] = useState<
    'changed' | 'wrong' | 'delay' | 'other'
  >('changed');
  const [cancelReasonNote, setCancelReasonNote] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const prevStatusByOrderRef = useRef<Map<string, string>>(new Map());
  const initialSnapshotDoneRef = useRef(false);

  useEffect(() => {
    if (!user || !db) {
      setOrders([]);
      setLoading(false);
      if (user && !db) setLoadError(true);
      prevStatusByOrderRef.current.clear();
      initialSnapshotDoneRef.current = false;
      return;
    }

    setLoading(true);
    setLoadError(false);
    initialSnapshotDoneRef.current = false;
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Order[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const fulfillment =
            d.deliveryMode === 'Store Pickup' || d.fulfillmentType === 'Store Pickup'
              ? 'Store Pickup'
              : 'Home Delivery';
          const pricing =
            d.pricing && typeof d.pricing === 'object'
              ? {
                  itemsSubtotal: Number(d.pricing.itemsSubtotal ?? 0),
                  dealItemsTotal: Number(d.pricing.dealItemsTotal ?? 0),
                  discount: Number(d.pricing.discount ?? 0),
                  deliveryFee: Number(d.pricing.deliveryFee ?? 0),
                  total: Number(d.pricing.total ?? 0),
                }
              : undefined;

          const parsedOrder: Order = {
            id: docSnap.id,
            orderId: String(d.orderId ?? docSnap.id),
            userId: String(d.userId ?? ''),
            customerName: String(d.customerName ?? ''),
            phone: String(d.phone ?? ''),
            customerEmail: String(d.customerEmail ?? ''),
            fulfillmentType: fulfillment,
            deliveryMode: fulfillment,
            area: String(d.area ?? ''),
            pinCode: d.pinCode ? String(d.pinCode) : undefined,
            address: String(d.address ?? ''),
            paymentMethod: String(d.paymentMethod ?? ''),
            paymentStatus: d.paymentStatus ? String(d.paymentStatus) : 'Pending',
            items: Array.isArray(d.items) ? d.items : [],
            pricing,
            subtotal: Number(d.subtotal ?? pricing?.itemsSubtotal ?? 0),
            deliveryCharge: Number(d.deliveryCharge ?? pricing?.deliveryFee ?? 0),
            discount: Number(d.discount ?? pricing?.discount ?? 0),
            couponCode: String(d.couponCode ?? ''),
            totalAmount: Number(d.totalAmount ?? pricing?.total ?? 0),
            status: String(d.status ?? 'Pending'),
            cancelReason: d.cancelReason ? String(d.cancelReason) : undefined,
            cancelledBy: d.cancelledBy ? String(d.cancelledBy) : undefined,
            deliveryPin: String(d.deliveryPin ?? ''),
            assignedDeliveryUid: String(d.assignedDeliveryUid ?? ''),
            assignedDeliveryName: String(d.assignedDeliveryName ?? ''),
            createdAt: d.createdAt ?? null,
            updatedAt: d.updatedAt ?? null,
          };

          const prevStatus = prevStatusByOrderRef.current.get(parsedOrder.id);
          if (
            initialSnapshotDoneRef.current &&
            prevStatus &&
            prevStatus !== parsedOrder.status
          ) {
            emitOrderStatusTransition({
              orderDocId: parsedOrder.id,
              orderId: parsedOrder.orderId,
              previousStatus: prevStatus,
              nextStatus: parsedOrder.status,
              fulfillmentType: parsedOrder.fulfillmentType,
              timestamp: Date.now(),
            });
          }
          prevStatusByOrderRef.current.set(parsedOrder.id, parsedOrder.status);

          return parsedOrder;
        });

        initialSnapshotDoneRef.current = true;
        list.sort(
          (a, b) => getTimestampSeconds(b.createdAt) - getTimestampSeconds(a.createdAt)
        );
        setOrders(list);
        setLoading(false);
        setLoadError(false);
      },
      (error) => {
        console.error('Orders listener error:', error);
        setLoading(false);
        setLoadError(true);
      }
    );

    return () => unsubscribe();
  }, [user, retryTick]);

  // Register Android/browser Back handler for open modals on Orders page
  useEffect(() => {
    if (!registerBackHandler) return;
    const anyModal =
      Boolean(cancelOrderTarget) ||
      Boolean(reorderModal) ||
      logoutConfirmOpen ||
      Boolean(selectedOrderId);

    if (anyModal) {
      registerBackHandler(() => {
        if (cancelOrderTarget && !cancelling) {
          setCancelOrderTarget(null);
          return true;
        }
        if (reorderModal) {
          setReorderModal(null);
          return true;
        }
        if (logoutConfirmOpen) {
          setLogoutConfirmOpen(false);
          return true;
        }
        if (selectedOrderId) {
          setSelectedOrderId(null);
          return true;
        }
        return false;
      });
    } else {
      registerBackHandler(null);
    }
    return () => registerBackHandler(null);
  }, [
    selectedOrderId,
    cancelOrderTarget,
    cancelling,
    reorderModal,
    logoutConfirmOpen,
    registerBackHandler,
  ]);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const openOrderDetail = (orderId: string) => {
    setSelectedOrderId(orderId);
    onModalHistoryPush?.();
  };

  const handleReorder = (order: Order) => {
    const result = reorderOrderItems(order.items);
    if (result.skippedItems.length > 0) {
      setReorderModal(result);
      onModalHistoryPush?.();
      return;
    }
    if (result.addedCount > 0) {
      showToast(t('reorderAddedToast', { count: result.addedCount }), 'success');
      onOpenCart();
    } else {
      showToast(t('reorderNoneAvailableToast'), 'info');
    }
  };

  const handleOpenCancelModal = (order: Order) => {
    setCancelOrderTarget(order);
    setCancelReasonKey('changed');
    setCancelReasonNote('');
    onModalHistoryPush?.();
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelOrderTarget || !db) return;
    setCancelling(true);
    try {
      const orderRef = doc(db, 'orders', cancelOrderTarget.id);
      const freshSnap = await getDoc(orderRef);
      const latestStatus = freshSnap.exists()
        ? String(freshSnap.data().status ?? '')
        : cancelOrderTarget.status;

      if (latestStatus !== 'Pending') {
        showToast(t('orderCancelFailed'), 'error');
        setCancelOrderTarget(null);
        setCancelling(false);
        return;
      }

      const presetMap: Record<typeof cancelReasonKey, string> = {
        changed: t('cancelReasonChangedMind'),
        wrong: t('cancelReasonWrongItems'),
        delay: t('cancelReasonDelay'),
        other: t('cancelReasonOther'),
      };
      const reasonText =
        cancelReasonNote.trim() || presetMap[cancelReasonKey];

      await updateDoc(orderRef, {
        status: 'Cancelled',
        cancelReason: reasonText,
        cancelledBy: 'customer',
        updatedAt: serverTimestamp(),
      });

      showToast(t('orderCancelledToast'), 'info');
      setCancelOrderTarget(null);
    } catch (err) {
      console.error('Cancel order error:', err);
      showToast(t('orderCancelFailed'), 'error');
    } finally {
      setCancelling(false);
    }
  };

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

  const getPaymentStatusLabel = (status?: string) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'paid') return t('payStatusPaid');
    if (s === 'refunded') return t('payStatusRefunded');
    return t('payStatusPending');
  };

  const getPaymentStatusClasses = (status?: string) => {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'paid') return 'bg-emerald-50 text-[#15803d] border-emerald-200';
    if (s === 'refunded') return 'bg-sky-50 text-[#0078ad] border-sky-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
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

  const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);

  return (
    <div className="max-w-5xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7 md:space-y-6">
      {/* Account Bar with Profile Link, Language Switcher & Confirmed Logout */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-slate-600">{t('loggedInAs')}</p>
          <h2 className="text-base md:text-lg font-bold text-slate-900 truncate">
            {userProfile?.name || user?.displayName || user?.email}
          </h2>
          {user?.email && (
            <p className="text-[13px] text-slate-600 truncate">{user.email}</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <UserIcon className="w-4 h-4 text-[#0078ad]" />
            <span>{t('navProfile')}</span>
          </button>

          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg min-h-[44px]">
            <Globe className="w-4 h-4 text-slate-600 ml-1.5" />
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`px-3 min-h-[36px] rounded-md text-[13px] font-bold transition-colors cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-[#0078ad] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 min-h-[36px] rounded-md text-[13px] font-bold transition-colors cursor-pointer ${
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
            onClick={() => {
              setLogoutConfirmOpen(true);
              onModalHistoryPush?.();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </div>

      {/* Orders List */}
      <div>
        <h1 className="text-lg md:text-2xl font-bold text-slate-900 mb-3 md:mb-4">
          {t('myOrdersTitle')}
        </h1>

        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 animate-pulse space-y-2.5"
              >
                <div className="flex justify-between">
                  <div className="h-4 bg-slate-100 rounded w-28" />
                  <div className="h-4 bg-slate-100 rounded w-20" />
                </div>
                <div className="h-3.5 bg-slate-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : loadError && orders.length === 0 ? (
          <div
            role="alert"
            className="bg-white border border-red-200 rounded-xl p-8 text-center space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900">{t('loadErrorTitle')}</h2>
            <p className="text-sm text-slate-600">{t('loadErrorDesc')}</p>
            <button
              type="button"
              onClick={() => setRetryTick((prev) => prev + 1)}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('retry')}</span>
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <ClipboardList className="w-10 h-10 text-slate-500 mx-auto mb-2.5" />
            <h2 className="text-base font-bold text-slate-900">{t('noOrdersTitle')}</h2>
            <p className="text-sm text-slate-600 mt-1">{t('noOrdersDesc')}</p>
            <button
              type="button"
              onClick={onStartShopping}
              className="mt-4 px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {t('startShopping')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const totalItems = order.items.reduce(
                (sum, i) => sum + Number(i.qty || 0),
                0
              );
              const hasOos = order.items.some((i) => i.packStatus === 'out_of_stock');

              return (
                <div
                  key={order.id}
                  className="bg-white border border-slate-200 hover:border-[#0078ad]/50 rounded-xl p-3.5 md:p-5 space-y-3 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => openOrderDetail(order.id)}
                    className="w-full text-left cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm md:text-base font-bold text-slate-900 tabular-nums">
                            {order.orderId}
                          </span>
                          <span
                            className={`text-[13px] font-bold px-2 py-0.5 rounded border ${getStatusClasses(
                              order.status
                            )}`}
                          >
                            {getStatusLabel(order.status)}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-600 mt-1">
                          {formatOrderTimestamp(order.createdAt, lang)}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          {t('itemsCount', { count: totalItems })}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-base md:text-lg font-bold text-slate-900 tabular-nums">
                          {formatRupee(order.totalAmount, lang)}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#0078ad] mt-0.5">
                          <span>{t('viewDetails')}</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[13px] text-slate-700">
                      <div className="flex items-center gap-1.5">
                        {order.fulfillmentType === 'Store Pickup' ? (
                          <Store className="w-4 h-4 text-[#15803d]" />
                        ) : (
                          <Truck className="w-4 h-4 text-[#0078ad]" />
                        )}
                        <span className="font-medium">
                          {order.fulfillmentType === 'Store Pickup'
                            ? t('storePickupTitle')
                            : `${t('homeDeliveryTitle')}${order.area ? ` · ${order.area}` : ''}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {hasOos && (
                          <span className="text-red-700 font-semibold">
                            {t('itemOutOfStockBadge')}
                          </span>
                        )}
                        {order.deliveryPin && order.status !== 'Cancelled' && (
                          <span className="font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded tabular-nums">
                            PIN: {toLocalizedDigits(order.deliveryPin, lang)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-[#0078ad] text-[#0078ad] hover:bg-sky-50 text-[13px] font-bold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('reorderBtn')}</span>
                    </button>

                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleOpenCancelModal(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[13px] font-semibold transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t('cancelOrderBtn')}</span>
                      </button>
                    )}
                  </div>
                </div>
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
          <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col pb-safe">
            <div className="px-4 py-3 md:px-5 md:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="order-detail-title"
                  className="text-base md:text-lg font-bold text-slate-900 tabular-nums"
                >
                  {t('orderDetailsTitle')} · {activeOrder.orderId}
                </h2>
                <p className="text-[13px] text-slate-600">
                  {formatOrderTimestamp(activeOrder.createdAt, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label={t('close')}
                className="min-w-[44px] min-h-[44px] rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 md:p-5 space-y-4 md:space-y-5 overflow-y-auto">
              {activeOrder.status === 'Cancelled' ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-1 text-red-800">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-red-600" />
                    <p className="text-sm font-bold">{t('cancelledBanner')}</p>
                  </div>
                  {activeOrder.cancelReason && (
                    <p className="text-[13px] pl-7">
                      {t('cancelReasonLabel')}: {activeOrder.cancelReason}
                    </p>
                  )}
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
                            <div
                              key={step.key}
                              className="relative flex flex-col items-center text-center"
                            >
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
                                    : 'bg-white border-slate-300 text-slate-600'
                                } ${isCurrent ? 'ring-4 ring-sky-100' : ''}`}
                              >
                                {completed ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  formatNumber(idx + 1, lang)
                                )}
                              </div>
                              <span
                                className={`mt-2 text-[13px] leading-tight font-semibold ${
                                  completed ? 'text-slate-900' : 'text-slate-600'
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

              {/* Prominent Store Pickup Code + Secret PIN */}
              {activeOrder.fulfillmentType === 'Store Pickup' &&
                activeOrder.status !== 'Cancelled' && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-bold text-[#15803d]">
                        {t('pickupCodeTitle')}
                      </p>
                      <p className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-wide tabular-nums mt-0.5">
                        {activeOrder.orderId}
                      </p>
                    </div>
                    {activeOrder.deliveryPin && (
                      <div className="px-4 py-2 rounded-lg bg-white border border-emerald-300 text-center shrink-0">
                        <p className="text-[11px] font-bold text-slate-600 uppercase">
                          PIN
                        </p>
                        <p className="text-2xl font-extrabold tracking-[0.2em] text-slate-950 tabular-nums">
                          {toLocalizedDigits(activeOrder.deliveryPin, lang)}
                        </p>
                      </div>
                    )}
                  </div>
                )}

              {activeOrder.fulfillmentType === 'Home Delivery' &&
                activeOrder.deliveryPin &&
                activeOrder.status !== 'Cancelled' && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-amber-900">
                        <KeyRound className="w-4 h-4 text-amber-700" />
                        <span>{t('secretPinLabel')}</span>
                      </div>
                      <p className="text-[13px] text-amber-900/90 mt-1 max-w-md leading-snug">
                        {t('secretPinHelp')}
                      </p>
                    </div>
                    <div className="px-4 py-2 rounded-lg bg-white border border-amber-300 text-2xl font-bold tracking-[0.25em] text-slate-950 tabular-nums self-start sm:self-center shrink-0">
                      {toLocalizedDigits(activeOrder.deliveryPin, lang)}
                    </div>
                  </div>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="text-[13px] font-semibold text-slate-600">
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
                  <p className="text-[13px] text-slate-600">
                    {activeOrder.address || storeSettings.storeAddress}
                  </p>
                  {activeOrder.fulfillmentType === 'Store Pickup' && safeMapsHref && (
                    <a
                      href={safeMapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-1.5 px-3 min-h-[44px] rounded-lg bg-sky-50 text-[#0078ad] text-[13px] font-bold hover:bg-sky-100 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{t('viewOnMaps')}</span>
                    </a>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-slate-600">
                      {t('paymentMode')}
                    </p>
                    <span
                      className={`text-[12px] font-bold px-2 py-0.5 rounded border ${getPaymentStatusClasses(
                        activeOrder.paymentStatus
                      )}`}
                    >
                      {getPaymentStatusLabel(activeOrder.paymentStatus)}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900">{activeOrder.paymentMethod}</p>
                  <p className="text-[13px] text-slate-600">
                    {activeOrder.customerName}
                    {activeOrder.phone ? ` · ${activeOrder.phone}` : ''}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#0078ad]" />
                  <span>{t('itemizedBreakdown')}</span>
                </h3>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                  {activeOrder.items.map((item, index) => {
                    const isOutOfStock = item.packStatus === 'out_of_stock';
                    const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
                    const lineTotal = unitPrice * Number(item.qty);
                    const unitLabel = formatUnit(item.variant, lang);

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className={`p-3.5 flex items-start justify-between gap-3 ${
                          isOutOfStock ? 'bg-red-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {item.isDealItem && (
                              <span className="inline-flex items-center gap-0.5 bg-amber-400 text-slate-950 text-[12px] font-extrabold px-1.5 py-0.5 rounded leading-none">
                                <Sparkles className="w-3 h-3" />
                                <span>{t('dealBadge')}</span>
                              </span>
                            )}
                            <p
                              className={`text-sm font-semibold ${
                                isOutOfStock
                                  ? 'line-through text-slate-600'
                                  : 'text-slate-900'
                              }`}
                            >
                              {item.name}
                            </p>
                          </div>
                          <p
                            className={`text-[13px] mt-0.5 tabular-nums ${
                              isOutOfStock ? 'line-through text-slate-600' : 'text-slate-600'
                            }`}
                          >
                            {formatNumber(Number(item.qty), lang)} ×{' '}
                            {item.isDealItem && unitPrice === 0
                              ? t('freeBadge')
                              : formatRupee(unitPrice, lang)}
                            {unitLabel ? ` · ${unitLabel}` : ''}
                          </p>
                          {isOutOfStock && (
                            <span className="inline-block mt-1.5 text-[13px] font-bold text-red-700 bg-red-100 border border-red-200 px-2 py-0.5 rounded">
                              {t('itemOutOfStockBadge')}
                            </span>
                          )}
                        </div>

                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            isOutOfStock
                              ? 'line-through text-slate-600'
                              : item.isDealItem && lineTotal === 0
                                ? 'text-[#15803d]'
                                : 'text-slate-900'
                          }`}
                        >
                          {item.isDealItem && lineTotal === 0
                            ? t('freeBadge')
                            : formatRupee(lineTotal, lang)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {activeOrder.items.some((i) => i.packStatus === 'out_of_stock') && (
                  <p className="text-[13px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {t('adjustedTotalNote')}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-700">
                  <span>{t('itemsSubtotal')}</span>
                  <span className="tabular-nums">
                    {formatRupee(
                      activeOrder.pricing?.itemsSubtotal ?? activeOrder.subtotal,
                      lang
                    )}
                  </span>
                </div>
                {activeOrder.pricing?.dealItemsTotal !== undefined &&
                  activeOrder.items.some((i) => i.isDealItem) && (
                    <div className="flex justify-between text-slate-700">
                      <span>{t('dealItems')}</span>
                      <span
                        className={`tabular-nums font-semibold ${
                          activeOrder.pricing.dealItemsTotal === 0 ? 'text-[#15803d]' : ''
                        }`}
                      >
                        {activeOrder.pricing.dealItemsTotal === 0
                          ? `${t('freeBadge')} (${formatRupee(0, lang)})`
                          : formatRupee(activeOrder.pricing.dealItemsTotal, lang)}
                      </span>
                    </div>
                  )}
                {(activeOrder.pricing?.discount ?? activeOrder.discount) > 0 && (
                  <div className="flex justify-between text-[#15803d]">
                    <span>
                      {t('discountCoupon')}
                      {activeOrder.couponCode ? ` (${activeOrder.couponCode})` : ''}
                    </span>
                    <span className="tabular-nums font-semibold">
                      −{formatRupee(activeOrder.pricing?.discount ?? activeOrder.discount, lang)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-700">
                  <span>{t('deliveryFeeLabel')}</span>
                  {(activeOrder.pricing?.deliveryFee ?? activeOrder.deliveryCharge) === 0 ? (
                    <span className="text-[#15803d] font-bold">
                      {t('free')} ({formatRupee(0, lang)})
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      {formatRupee(
                        activeOrder.pricing?.deliveryFee ?? activeOrder.deliveryCharge,
                        lang
                      )}
                    </span>
                  )}
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-bold text-slate-900">
                  <span>{t('finalPayable')}</span>
                  <span className="tabular-nums text-lg text-[#0078ad]">
                    {formatRupee(
                      activeOrder.pricing?.total ?? activeOrder.totalAmount,
                      lang
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleReorder(activeOrder)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('reorderBtn')}</span>
                </button>

                {activeOrder.status === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => handleOpenCancelModal(activeOrder)}
                    className="flex-1 min-h-[44px] px-4 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>{t('cancelOrderBtn')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reorder Skipped Items Summary Modal */}
      {reorderModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reorder-modal-title"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden pb-safe">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="reorder-modal-title" className="text-base md:text-lg font-bold text-slate-900">
                {t('reorderSkippedTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setReorderModal(null)}
                aria-label={t('close')}
                className="min-w-[44px] min-h-[44px] rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-700">
                {t('reorderSkippedDesc', { added: reorderModal.addedCount })}
              </p>

              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 max-h-52 overflow-y-auto">
                {reorderModal.skippedItems.map((skipped, idx) => (
                  <li
                    key={idx}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <span className="font-semibold text-slate-900 truncate">
                      {skipped.name}
                    </span>
                    <span className="text-amber-800 font-medium shrink-0">
                      {skipped.reason === 'deal'
                        ? t('reorderSkipReasonDeal')
                        : skipped.reason === 'price_not_set'
                          ? t('reorderSkipReasonPrice')
                          : t('reorderSkipReasonOos')}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {reorderModal.addedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setReorderModal(null);
                      setSelectedOrderId(null);
                      onOpenCart();
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-bold cursor-pointer"
                  >
                    {t('goToCart')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReorderModal(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold cursor-pointer"
                >
                  {t('close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Pending Order Modal */}
      <ConfirmModal
        open={Boolean(cancelOrderTarget)}
        title={t('cancelOrderModalTitle')}
        description={t('cancelOrderModalDesc')}
        confirmLabel={cancelling ? t('pleaseWait') : t('cancelOrderBtn')}
        cancelLabel={t('close')}
        destructive
        loading={cancelling}
        onConfirm={handleConfirmCancelOrder}
        onClose={() => setCancelOrderTarget(null)}
      >
        <div className="space-y-2">
          {(
            [
              { key: 'changed', label: t('cancelReasonChangedMind') },
              { key: 'wrong', label: t('cancelReasonWrongItems') },
              { key: 'delay', label: t('cancelReasonDelay') },
              { key: 'other', label: t('cancelReasonOther') },
            ] as const
          ).map((opt) => (
            <label
              key={opt.key}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer text-sm ${
                cancelReasonKey === opt.key
                  ? 'border-[#0078ad] bg-sky-50/40 font-semibold text-slate-900'
                  : 'border-slate-200 text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="cancelReason"
                checked={cancelReasonKey === opt.key}
                onChange={() => setCancelReasonKey(opt.key)}
                className="accent-[#0078ad]"
              />
              <span>{opt.label}</span>
            </label>
          ))}

          <textarea
            rows={2}
            value={cancelReasonNote}
            onChange={(e) => setCancelReasonNote(e.target.value)}
            placeholder={t('cancelReasonPlaceholder')}
            className="w-full p-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
          />
        </div>
      </ConfirmModal>

      {/* Confirm Logout */}
      <ConfirmModal
        open={logoutConfirmOpen}
        title={t('logoutConfirmTitle')}
        description={t('logoutConfirmDesc')}
        confirmLabel={t('logout')}
        cancelLabel={t('cancel')}
        destructive
        onConfirm={async () => {
          setLogoutConfirmOpen(false);
          await logout();
        }}
        onClose={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
