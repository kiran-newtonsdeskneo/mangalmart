import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  MapPin,
  Smartphone,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { db, firebaseInitError } from '../firebase.js';
import { getDiagnosticsCopy } from '../constants/diagnosticsCopy';
import { useStore } from '../context/StoreContext';
import {
  formatNumber,
  formatRupee,
  formatUnit,
  toLocalizedDigits,
} from '../utils/format';
import {
  buildUpiIntentUrl,
  getSafeHref,
  getStoreOpenStatus,
  isDeliveryZoneSupported,
  mapFirestoreOrderError,
  parseCouponDoc,
  parseProductDoc,
  parseStoreSettingsDoc,
  roundCurrency,
  validateAndBuildOrderFromFreshDocs,
} from '../utils/pricing';
import type { Coupon, FulfillmentType, Product, SavedAddress } from '../types';

const CHECKOUT_PREFS_KEY = 'mm_checkout_prefs_v1';

interface SavedCheckoutPrefs {
  phone?: string;
  area?: string;
  pinCode?: string;
  address?: string;
}

interface ConfirmedOrderSummary {
  orderId: string;
  deliveryPin: string;
  fulfillmentType: FulfillmentType;
  totalAmount: number;
  area: string;
  address: string;
  paymentChoice: 'cash' | 'upi';
}

interface CheckoutPageProps {
  onBackToCart: () => void;
  onViewOrders: () => void;
  onContinueShopping: () => void;
}

export function CheckoutPage({
  onBackToCart,
  onViewOrders,
  onContinueShopping,
}: CheckoutPageProps) {
  const {
    lang,
    t,
    getProductName,
    user,
    userProfile,
    cart,
    clearCart,
    appliedCoupon,
    cartTotals,
    storeSettings,
    storeSettingsStatus,
    firebaseConfigError,
    recordOrderError,
    clearOrderError,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
  } = useStore();
  const diagCopy = getDiagnosticsCopy(lang);

  const [customerName, setCustomerName] = useState(
    userProfile?.name || user?.displayName || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    userProfile?.email || user?.email || ''
  );
  const [phone, setPhone] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [address, setAddress] = useState('');
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [paymentChoice, setPaymentChoice] = useState<'cash' | 'upi'>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderSummary | null>(
    null
  );
  const [upiAttempted, setUpiAttempted] = useState(false);
  const [upiFallbackShown, setUpiFallbackShown] = useState(false);

  const savedAddresses = userProfile?.addresses || [];
  const storeStatus = getStoreOpenStatus(storeSettings);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHECKOUT_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedCheckoutPrefs;
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.pinCode) setPinCode(parsed.pinCode);
        if (parsed.address) setAddress(parsed.address);
        if (parsed.area && storeSettings.deliveryAreas.includes(parsed.area)) {
          setSelectedArea(parsed.area);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (userProfile?.name && !customerName) setCustomerName(userProfile.name);
    if (userProfile?.email && !customerEmail) setCustomerEmail(userProfile.email);
    if (userProfile?.phone && !phone) setPhone(userProfile.phone);

    if (savedAddresses.length > 0 && !address && !selectedSavedId) {
      const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (def) {
        setSelectedSavedId(def.id);
        setAddress(def.landmark ? `${def.addressLine} (${def.landmark})` : def.addressLine);
        if (def.area) setSelectedArea(def.area);
        if (def.pinCode) setPinCode(def.pinCode);
        if (def.phone && !phone) setPhone(def.phone);
      }
    }
  }, [userProfile]);

  const applySavedAddress = (addr: SavedAddress) => {
    setSelectedSavedId(addr.id);
    setAddress(addr.landmark ? `${addr.addressLine} (${addr.landmark})` : addr.addressLine);
    if (addr.area) setSelectedArea(addr.area);
    setPinCode(addr.pinCode || '');
    if (addr.phone) setPhone(addr.phone);
  };

  const belowGatewayMin = cartTotals.grandTotal < 1;

  useEffect(() => {
    if (belowGatewayMin && paymentChoice === 'upi') {
      setPaymentChoice('cash');
    }
  }, [belowGatewayMin, paymentChoice]);

  // WebView UPI fallback detector if customer taps Pay via UPI App
  useEffect(() => {
    if (!upiAttempted) return;
    let leftPage = false;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        leftPage = true;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    const timer = window.setTimeout(() => {
      if (!leftPage) {
        setUpiFallbackShown(true);
      }
    }, 1800);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearTimeout(timer);
    };
  }, [upiAttempted]);

  const cleanPin = pinCode.replace(/\D/g, '').slice(0, 6);
  const pinProvidedAndOutside =
    fulfillmentType === 'Home Delivery' &&
    cleanPin.length === 6 &&
    (storeSettings.allowedPinCodes?.length ?? 0) > 0 &&
    !isDeliveryZoneSupported(cleanPin, storeSettings);

  const areaOutsideZone =
    fulfillmentType === 'Home Delivery' &&
    Boolean(selectedArea) &&
    !isDeliveryZoneSupported(selectedArea, storeSettings);

  const isOutsideDeliveryZone = pinProvidedAndOutside || areaOutsideZone;

  const checkoutBlockedReason = !storeStatus.canAcceptOrders
    ? t('storeClosedBlocked')
    : cartTotals.hasOnlyDealItems
      ? t('errDealOnlyOrder')
      : cartTotals.minOrderShortfall > 0
        ? t('errMinOrderNotMet', {
            amount: cartTotals.minOrderValue,
            shortfall: Math.ceil(cartTotals.minOrderShortfall),
          })
        : '';

  const effectivePaymentChoice = belowGatewayMin ? 'cash' : paymentChoice;
  const paymentMethodLabel =
    fulfillmentType === 'Home Delivery'
      ? effectivePaymentChoice === 'cash'
        ? 'Cash on Delivery'
        : 'UPI on Delivery'
      : effectivePaymentChoice === 'cash'
        ? 'Cash at Store'
        : 'UPI at Store';

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user) return;
    if (cart.length === 0) return;
    if (checkoutBlockedReason) {
      setFormError(checkoutBlockedReason);
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = phone.replace(/\D/g, '');
    const cleanAddress = address.trim();

    if (!cleanName) {
      setFormError(t('errNameRequired'));
      return;
    }
    if (cleanPhone.length !== 10) {
      setFormError(t('errPhoneInvalid'));
      return;
    }
    if (fulfillmentType === 'Home Delivery') {
      if (!selectedArea) {
        setFormError(t('errAreaRequired'));
        return;
      }
      if (isOutsideDeliveryZone) {
        setFormError(t('outsideDeliveryZoneTitle'));
        return;
      }
      if (!cleanAddress) {
        setFormError(t('errAddressRequired'));
        return;
      }
    }

    if (!db) {
      const msg = firebaseInitError || diagCopy.backendConfigErrorDesc;
      console.error('[MangalMart Order Error] Firestore is not initialized:', msg);
      recordOrderError({
        source: 'config',
        code: 'FIREBASE_NOT_CONFIGURED',
        message: msg,
        userMessage: msg,
      });
      setFormError(msg);
      return;
    }

    const firestore = db;
    setSubmitting(true);
    clearOrderError();

    try {
      const [settingsSnap, productSnaps, couponSnap] = await Promise.all([
        getDoc(doc(firestore, 'settings', 'store')),
        Promise.all(cart.map((item) => getDoc(doc(firestore, 'products', item.id)))),
        appliedCoupon
          ? getDoc(doc(firestore, 'coupons', appliedCoupon.code))
          : Promise.resolve(null),
      ]);

      if (!settingsSnap.exists()) {
        console.error(
          '[MangalMart Checkout] settings/store document missing in Firestore; validating against configured defaults.'
        );
      }
      const freshStoreSettings = settingsSnap.exists()
        ? parseStoreSettingsDoc(settingsSnap.data() as Record<string, unknown>)
        : storeSettings;

      const freshProductsById = new Map<string, Product>();
      productSnaps.forEach((snap) => {
        if (snap.exists()) {
          freshProductsById.set(
            snap.id,
            parseProductDoc(snap.id, snap.data() as Record<string, unknown>)
          );
        }
      });

      let freshCoupon: Coupon | null = null;
      if (couponSnap && couponSnap.exists()) {
        freshCoupon = parseCouponDoc(
          couponSnap.id,
          couponSnap.data() as Record<string, unknown>
        );
      }

      const validation = validateAndBuildOrderFromFreshDocs({
        clientCart: cart,
        clientGrandTotal: cartTotals.grandTotal,
        freshProductsById,
        freshStoreSettings,
        freshCoupon,
        appliedCouponCode: appliedCoupon?.code,
        fulfillmentType,
      });

      if (!validation.ok) {
        const err = validation.error;
        let userMessage = t('errPriceMismatch');
        if (err.code === 'STORE_CLOSED') {
          userMessage = t('storeClosedBlocked');
        } else if (err.code === 'DEAL_ONLY_ORDER') {
          userMessage = t('errDealOnlyOrder');
        } else if (err.code === 'MIN_ORDER_NOT_MET') {
          userMessage = t('errMinOrderNotMet', {
            amount: err.minAmount ?? freshStoreSettings.minOrderValue,
            shortfall: Math.ceil(err.shortfall ?? 0),
          });
        } else if (err.code === 'PRICE_NOT_SET') {
          userMessage = t('errProductPriceNotSet', { item: err.productName || '' });
        } else if (err.code === 'OUT_OF_STOCK' || err.code === 'PRODUCT_UNAVAILABLE') {
          userMessage = t('errProductOutOfStock', { item: err.productName || '' });
        } else if (err.code === 'DEAL_INELIGIBLE' || err.code === 'DEAL_QTY_EXCEEDED') {
          userMessage = t('errDealNotEligible', { item: err.productName || '' });
        } else if (err.code === 'COUPON_EXPIRED') {
          userMessage = t('couponExpired');
        } else if (err.code === 'COUPON_USAGE_LIMIT') {
          userMessage = t('couponUsageLimit');
        } else if (err.code === 'COUPON_MIN_ORDER') {
          userMessage = t('couponMinOrder', { amount: err.minAmount ?? 0 });
        } else if (err.code === 'COUPON_INVALID') {
          userMessage = t('couponInvalid');
        }

        console.error('[MangalMart Order Validation Rejected]', err);
        recordOrderError({
          source: 'validation',
          code: err.code,
          message: JSON.stringify(err),
          userMessage,
        });
        setFormError(userMessage);
        setSubmitting(false);
        return;
      }

      const orderId = `MM-${Math.floor(10000 + Math.random() * 90000)}`;
      const deliveryPin = String(Math.floor(1000 + Math.random() * 9000));

      const resolvedArea = fulfillmentType === 'Home Delivery' ? selectedArea : '';
      const resolvedAddress =
        fulfillmentType === 'Home Delivery'
          ? cleanAddress
          : freshStoreSettings.storeAddress;

      const orderBase = {
        orderId,
        userId: user.uid,
        customerName: cleanName,
        phone: cleanPhone,
        customerEmail: customerEmail.trim() || user.email || '',
        fulfillmentType,
        deliveryMode: fulfillmentType,
        area: resolvedArea,
        pinCode: fulfillmentType === 'Home Delivery' ? cleanPin : '',
        address: resolvedAddress,
        paymentMethod: paymentMethodLabel,
        paymentStatus: 'Pending',
        items: validation.items,
        pricing: validation.pricing,
        subtotal: roundCurrency(
          validation.pricing.itemsSubtotal + validation.pricing.dealItemsTotal
        ),
        deliveryCharge: validation.pricing.deliveryFee,
        discount: validation.pricing.discount,
        couponCode: validation.couponCode,
        totalAmount: validation.pricing.total,
        status: 'Pending',
        deliveryPin,
        assignedDeliveryUid: '',
        assignedDeliveryName: '',
      };

      await addDoc(collection(db, 'orders'), {
        ...orderBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        localStorage.setItem(
          CHECKOUT_PREFS_KEY,
          JSON.stringify({
            phone: cleanPhone,
            area: selectedArea,
            pinCode: cleanPin,
            address: cleanAddress || address,
          })
        );
      } catch {
        // ignore
      }

      setDoc(
        doc(db, 'users', user.uid),
        { phone: cleanPhone, name: cleanName },
        { merge: true }
      ).catch(() => {});

      const webhookUrl = freshStoreSettings.appsScriptUrl?.trim();
      if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
        try {
          fetch(webhookUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'text/plain;charset=utf-8',
            },
            body: JSON.stringify({
              action: 'NEW_ORDER',
              ...orderBase,
            }),
          }).catch(() => {});
        } catch {
          // ignore
        }
      }

      setConfirmedOrder({
        orderId,
        deliveryPin,
        fulfillmentType,
        totalAmount: validation.pricing.total,
        area: resolvedArea,
        address: resolvedAddress,
        paymentChoice: effectivePaymentChoice,
      });

      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const mapped = mapFirestoreOrderError(err, lang);
      console.error('[MangalMart Order Error]', {
        code: mapped.code,
        message: mapped.rawMessage,
        err,
      });
      recordOrderError({
        source: 'firestore',
        code: mapped.code,
        message: mapped.rawMessage,
        userMessage: mapped.userMessage,
      });
      setFormError(mapped.userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);
    const upiHref =
      confirmedOrder.paymentChoice === 'upi' && storeSettings.upiId
        ? buildUpiIntentUrl({
            upiId: storeSettings.upiId,
            payeeName: storeSettings.storeName,
            amount: confirmedOrder.totalAmount,
            orderId: confirmedOrder.orderId,
          })
        : '';

    return (
      <div className="max-w-2xl mx-auto px-4 py-10 md:py-14">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-6 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#15803d] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {t('orderConfirmedTitle')}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">{t('orderConfirmedSubtitle')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-[13px] font-semibold text-slate-600">
                {confirmedOrder.fulfillmentType === 'Store Pickup'
                  ? t('pickupCodeTitle')
                  : t('orderIdLabel')}
              </p>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {confirmedOrder.orderId}
              </p>
              <p className="text-[13px] text-slate-600 mt-1 tabular-nums">
                {t('totalPayable')}:{' '}
                <strong className="text-slate-900">
                  {formatRupee(confirmedOrder.totalAmount, lang)}
                </strong>
              </p>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-amber-900">
                <KeyRound className="w-4 h-4 text-amber-700" />
                <span>{t('secretPinLabel')}</span>
              </div>
              <p className="text-3xl font-bold tracking-[0.25em] text-slate-950 tabular-nums mt-1">
                {toLocalizedDigits(confirmedOrder.deliveryPin, lang)}
              </p>
              <p className="text-[13px] text-amber-900/90 mt-1 leading-snug">
                {t('secretPinHelp')}
              </p>
            </div>
          </div>

          {/* Optional UPI Deep-Link with Safe WebView Fallback */}
          {upiHref && confirmedOrder.totalAmount >= 1 && (
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-2.5 text-center">
              <a
                href={upiHref}
                onClick={() => setUpiAttempted(true)}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-sm transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                <span>
                  {t('openUpiAppBtn')} · {formatRupee(confirmedOrder.totalAmount, lang)}
                </span>
              </a>
              <p className="text-[12px] text-slate-600">
                {upiFallbackShown ? t('upiFallbackNotice') : t('upiFallbackNotice')}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 p-4 text-left text-sm text-slate-700 space-y-1">
            <p className="font-bold text-slate-900">
              {confirmedOrder.fulfillmentType === 'Home Delivery'
                ? t('homeDeliveryTitle')
                : t('storePickupTitle')}
            </p>
            <p className="text-slate-600">
              {confirmedOrder.fulfillmentType === 'Home Delivery'
                ? `${confirmedOrder.area} — ${confirmedOrder.address}`
                : confirmedOrder.address}
            </p>
            {confirmedOrder.fulfillmentType === 'Store Pickup' && safeMapsHref && (
              <a
                href={safeMapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline pt-1"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('viewOnMaps')}</span>
              </a>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={onViewOrders}
              className="px-6 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {t('viewMyOrders')}
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
            >
              {t('continueShopping')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 md:px-6 md:py-7">
      <button
        type="button"
        onClick={onBackToCart}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-semibold text-slate-700 hover:text-[#0078ad] mb-2 md:mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back')}</span>
      </button>

      <div className="flex items-center justify-between gap-2 flex-wrap mb-3 md:mb-5">
        <h1 className="text-lg md:text-2xl font-bold text-slate-900">
          {t('checkoutTitle')}
        </h1>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-bold border ${
            storeStatus.isOpen
              ? 'bg-emerald-50 text-[#15803d] border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>
            {storeStatus.isOpen ? t('storeOpenBadge') : t('storeClosedBadge')} ·{' '}
            {storeStatus.getHoursLabel(lang)}
          </span>
        </span>
      </div>

      {(firebaseConfigError ||
        storeSettingsStatus === 'missing' ||
        storeSettingsStatus === 'error') && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2 text-[13px] text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {firebaseConfigError
                ? diagCopy.backendConfigErrorTitle
                : storeSettingsStatus === 'missing'
                  ? diagCopy.settingsMissingTitle
                  : diagCopy.settingsErrorTitle}
            </p>
            <p>
              {firebaseConfigError
                ? diagCopy.backendConfigErrorDesc
                : storeSettingsStatus === 'missing'
                  ? diagCopy.settingsMissingDesc
                  : diagCopy.settingsErrorDesc}
            </p>
          </div>
        </div>
      )}

      {!storeStatus.isOpen && storeStatus.allowNextDay && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-sm font-semibold text-amber-900">
          <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{t('storeClosedNextDayNote')}</span>
        </div>
      )}

      {checkoutBlockedReason && (
        <div className="mb-4 rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-3 flex items-start gap-2 text-sm font-semibold text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{checkoutBlockedReason}</span>
        </div>
      )}

      <form
        onSubmit={handlePlaceOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 items-start"
      >
        {/* Left: Checkout Form */}
        <div className="lg:col-span-8 space-y-4 md:space-y-5">
          {/* Step 1: Fulfillment Mode */}
          <section className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {t('fulfillmentSection')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('Home Delivery')}
                className={`p-3.5 md:p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  fulfillmentType === 'Home Delivery'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                    <Truck className="w-4 h-4 text-[#0078ad]" />
                    <span>{t('homeDeliveryTitle')}</span>
                  </div>
                  <span className="text-[13px] font-semibold text-slate-700 tabular-nums">
                    {cartTotals.qualifyingAmount >= storeSettings.freeDeliveryMin
                      ? t('free')
                      : formatRupee(storeSettings.deliveryFee, lang)}
                  </span>
                </div>
                <p className="text-[13px] text-slate-600 mt-1">{t('homeDeliveryDesc')}</p>
              </button>

              <button
                type="button"
                onClick={() => setFulfillmentType('Store Pickup')}
                className={`p-3.5 md:p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  fulfillmentType === 'Store Pickup'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                    <Store className="w-4 h-4 text-[#15803d]" />
                    <span>{t('storePickupTitle')}</span>
                  </div>
                  <span className="text-[13px] font-bold text-[#15803d]">
                    {t('feeLabel')} {formatRupee(0, lang)}
                  </span>
                </div>
                <p className="text-[13px] text-slate-600 mt-1">{t('storePickupDesc')}</p>
              </button>
            </div>

            {fulfillmentType === 'Home Delivery' ? (
              <div className="space-y-3 pt-1">
                {savedAddresses.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[13px] font-semibold text-slate-700">
                      {t('savedAddressesLabel')}
                    </p>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {savedAddresses.map((addr) => {
                        const active = selectedSavedId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => applySavedAddress(addr)}
                            className={`min-w-[175px] max-w-[230px] shrink-0 text-left p-2.5 rounded-xl border text-[12px] transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0078ad] bg-sky-50/60 ring-1 ring-[#0078ad]'
                                : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                            }`}
                          >
                            <p className="font-bold text-slate-900 truncate">
                              {addr.label} · {addr.area}
                            </p>
                            <p className="text-slate-600 line-clamp-1 mt-0.5">
                              {addr.addressLine}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="checkout-area"
                      className="block text-[13px] font-semibold text-slate-700 mb-1"
                    >
                      {t('selectAreaLabel')} *
                    </label>
                    <select
                      id="checkout-area"
                      value={
                        storeSettings.deliveryAreas.includes(selectedArea)
                          ? selectedArea
                          : '__CUSTOM__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__CUSTOM__') {
                          setSelectedArea(e.target.value);
                        }
                      }}
                      required
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                    >
                      {storeSettings.deliveryAreas.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                      {!storeSettings.deliveryAreas.includes(selectedArea) && selectedArea && (
                        <option value="__CUSTOM__">{selectedArea}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-pin"
                      className="block text-[13px] font-semibold text-slate-700 mb-1"
                    >
                      {t('pinCodeLabel')}
                    </label>
                    <input
                      id="checkout-pin"
                      type="tel"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinCode}
                      onChange={(e) =>
                        setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder={t('pinCodePlaceholder')}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                    />
                  </div>

                  {isOutsideDeliveryZone && (
                    <div className="sm:col-span-2 rounded-xl bg-amber-50 border border-amber-300 p-3 space-y-2 text-[13px]">
                      <div className="flex items-start gap-2 font-bold text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <span>{t('outsideDeliveryZoneTitle')}</span>
                      </div>
                      <p className="text-amber-900/90 pl-6">
                        {t('outsideDeliveryZoneDesc')}
                      </p>
                      <div className="pl-6">
                        <button
                          type="button"
                          onClick={() => setFulfillmentType('Store Pickup')}
                          className="px-3.5 min-h-[40px] rounded-lg bg-[#15803d] hover:bg-emerald-800 text-white font-bold text-[13px] cursor-pointer"
                        >
                          {t('switchToPickup')}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-address"
                      className="block text-[13px] font-semibold text-slate-700 mb-1"
                    >
                      {t('addressLabel')} *
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t('addressPlaceholder')}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 md:p-4 space-y-1.5">
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">{t('storeAddressLabel')}</p>
                    <p className="text-slate-700 text-[13px] mt-0.5">
                      {storeSettings.storeAddress}
                    </p>
                  </div>
                </div>
                <p className="text-[13px] text-slate-600 leading-relaxed pl-6">
                  {t('pickupCounterNote')}
                </p>
                {safeMapsHref && (
                  <div className="pl-6 pt-0.5">
                    <a
                      href={safeMapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{t('viewOnMaps')}</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Step 2: Customer Details */}
          <section className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {t('customerSection')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-[13px] font-semibold text-slate-700 mb-1"
                >
                  {t('fullNameLabel')} *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-[13px] font-semibold text-slate-700 mb-1"
                >
                  {t('phoneLabel')} *
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={t('phonePlaceholder')}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-email"
                  className="block text-[13px] font-semibold text-slate-700 mb-1"
                >
                  {t('emailLabel')}
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-slate-50 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>
            </div>
          </section>

          {/* Step 3: Payment Method */}
          <section className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('paymentSection')}</h2>

            {belowGatewayMin && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[13px] font-semibold text-[#15803d]">
                {cartTotals.grandTotal === 0
                  ? t('noPaymentNeededZero')
                  : t('upiMinGatewayNote')}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentChoice('cash')}
                className={`min-h-[52px] p-3.5 md:p-4 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  effectivePaymentChoice === 'cash'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Banknote className="w-5 h-5 text-[#15803d] shrink-0" />
                <span className="text-sm font-semibold text-slate-900">
                  {fulfillmentType === 'Home Delivery' ? t('codDelivery') : t('codPickup')}
                </span>
              </button>

              <button
                type="button"
                disabled={belowGatewayMin}
                onClick={() => setPaymentChoice('upi')}
                className={`min-h-[52px] p-3.5 md:p-4 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                  belowGatewayMin
                    ? 'border-slate-200 bg-slate-50 text-slate-600 opacity-60 cursor-not-allowed'
                    : effectivePaymentChoice === 'upi'
                      ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad] cursor-pointer'
                      : 'border-slate-200 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <Smartphone className="w-5 h-5 text-[#0078ad] shrink-0" />
                <span className="text-sm font-semibold text-slate-900">
                  {fulfillmentType === 'Home Delivery' ? t('upiDelivery') : t('upiPickup')}
                </span>
              </button>
            </div>

            {effectivePaymentChoice === 'upi' && storeSettings.upiId && !belowGatewayMin && (
              <p className="text-[13px] text-slate-600">{t('upiWebViewNotice')}</p>
            )}
          </section>

          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {formError}
            </div>
          )}
        </div>

        {/* Right: Sticky Order Summary Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t('billSummary')}</h2>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 pr-1">
              {cart.map((item) => {
                const unitLabel = formatUnit(item.variant, lang);
                return (
                  <div
                    key={item.id}
                    className="py-2 flex items-start justify-between gap-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        {item.isDealItem && (
                          <span className="inline-flex items-center gap-0.5 bg-amber-400 text-slate-950 text-[12px] font-extrabold px-1.5 py-0.5 rounded leading-none">
                            <Sparkles className="w-3 h-3" />
                            <span>{t('dealBadge')}</span>
                          </span>
                        )}
                        <p className="font-semibold text-slate-900 truncate">
                          {getProductName(item)}
                        </p>
                      </div>
                      <p className="text-[13px] text-slate-600 tabular-nums">
                        {formatNumber(item.qty, lang)} ×{' '}
                        {item.isDealItem && item.price === 0
                          ? t('freeBadge')
                          : formatRupee(item.price, lang)}
                        {unitLabel ? ` · ${unitLabel}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        item.isDealItem && item.price === 0
                          ? 'text-[#15803d]'
                          : 'text-slate-900'
                      }`}
                    >
                      {item.isDealItem && item.price === 0
                        ? t('freeBadge')
                        : formatRupee(item.price * item.qty, lang)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2.5 border-t border-slate-200 space-y-2 text-sm">
              <div className="flex justify-between text-slate-700">
                <span>{t('itemsSubtotal')}</span>
                <span className="tabular-nums font-medium">
                  {formatRupee(cartTotals.itemsSubtotal, lang)}
                </span>
              </div>

              {cartTotals.dealItemCount > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>{t('dealItems')}</span>
                  <span
                    className={`tabular-nums font-semibold ${
                      cartTotals.dealItemsTotal === 0 ? 'text-[#15803d]' : ''
                    }`}
                  >
                    {cartTotals.dealItemsTotal === 0
                      ? `${t('freeBadge')} (${formatRupee(0, lang)})`
                      : formatRupee(cartTotals.dealItemsTotal, lang)}
                  </span>
                </div>
              )}

              {cartTotals.couponDiscount > 0 && (
                <div className="flex justify-between text-[#15803d]">
                  <span>{t('discountCoupon')}</span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.couponDiscount, lang)}
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between text-slate-700 gap-2">
                <div>
                  <span>{t('deliveryFeeLabel')}</span>
                  {fulfillmentType === 'Home Delivery' &&
                    cartTotals.amountToFreeDelivery > 0 && (
                      <p className="text-[13px] text-[#0078ad] font-medium">
                        {t('addMoreForFreeDeliveryHint', {
                          amount: Math.ceil(cartTotals.amountToFreeDelivery),
                        })}
                      </p>
                    )}
                </div>
                {cartTotals.deliveryFee === 0 ? (
                  <span className="text-[#15803d] font-bold whitespace-nowrap">
                    {t('free')} ({formatRupee(0, lang)})
                  </span>
                ) : (
                  <span className="tabular-nums whitespace-nowrap">
                    {formatRupee(cartTotals.deliveryFee, lang)}
                  </span>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-bold text-slate-900">
                <span>{t('totalPayable')}</span>
                <span className="tabular-nums text-lg">
                  {formatRupee(cartTotals.grandTotal, lang)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                cart.length === 0 ||
                Boolean(checkoutBlockedReason) ||
                isOutsideDeliveryZone
              }
              className="w-full min-h-[48px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting
                ? t('placingOrder')
                : `${t('placeOrderBtn')} · ${formatRupee(cartTotals.grandTotal, lang)}`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
