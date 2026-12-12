import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  MapPin,
  Smartphone,
  Store,
  Truck,
} from 'lucide-react';
import { db } from '../firebase.js';
import { useStore } from '../context/StoreContext';
import { formatRupee } from '../i18n';
import type { FulfillmentType } from '../types';

const CHECKOUT_PREFS_KEY = 'mm_checkout_prefs_v1';

interface SavedCheckoutPrefs {
  phone?: string;
  area?: string;
  address?: string;
}

interface ConfirmedOrderSummary {
  orderId: string;
  deliveryPin: string;
  fulfillmentType: FulfillmentType;
  totalAmount: number;
  area: string;
  address: string;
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
    t,
    getProductName,
    user,
    userProfile,
    cart,
    clearCart,
    appliedCoupon,
    cartTotals,
    storeSettings,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
  } = useStore();

  const [customerName, setCustomerName] = useState(
    userProfile?.name || user?.displayName || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    userProfile?.email || user?.email || ''
  );
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'cash' | 'upi'>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderSummary | null>(null);

  // Hydrate saved customer prefs from localStorage / userProfile
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHECKOUT_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedCheckoutPrefs;
        if (parsed.phone) setPhone(parsed.phone);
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
  }, [userProfile]);

  const paymentMethodLabel =
    fulfillmentType === 'Home Delivery'
      ? paymentChoice === 'cash'
        ? 'Cash on Delivery'
        : 'UPI on Delivery'
      : paymentChoice === 'cash'
        ? 'Cash at Store'
        : 'UPI at Store';

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user) return;
    if (cart.length === 0) return;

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
      if (!cleanAddress) {
        setFormError(t('errAddressRequired'));
        return;
      }
    }

    setSubmitting(true);

    try {
      const orderId = `MM-${Math.floor(10000 + Math.random() * 90000)}`;
      const deliveryPin = String(Math.floor(1000 + Math.random() * 9000));

      const orderItems = cart.map((item) => ({
        id: item.id,
        name: item.name,
        variant: item.variant || '',
        price: Number(item.price),
        mrp: Number(item.mrp || item.price),
        qty: Number(item.qty),
        barcode: item.barcode || '',
        isLoose: Boolean(item.isLoose),
        packStatus: 'pending',
      }));

      const resolvedArea = fulfillmentType === 'Home Delivery' ? selectedArea : '';
      const resolvedAddress =
        fulfillmentType === 'Home Delivery'
          ? cleanAddress
          : storeSettings.storeAddress;

      const orderBase = {
        orderId,
        userId: user.uid,
        customerName: cleanName,
        phone: cleanPhone,
        customerEmail: customerEmail.trim() || user.email || '',
        fulfillmentType,
        area: resolvedArea,
        address: resolvedAddress,
        paymentMethod: paymentMethodLabel,
        items: orderItems,
        subtotal: cartTotals.subtotal,
        deliveryCharge: cartTotals.deliveryCharge,
        discount: cartTotals.couponDiscount,
        couponCode: appliedCoupon && cartTotals.couponDiscount > 0 ? appliedCoupon.code : '',
        totalAmount: cartTotals.grandTotal,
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

      // Persist customer phone/area/address locally for faster repeat orders
      try {
        localStorage.setItem(
          CHECKOUT_PREFS_KEY,
          JSON.stringify({
            phone: cleanPhone,
            area: selectedArea,
            address: cleanAddress || address,
          })
        );
      } catch {
        // ignore
      }

      // Non-blocking profile phone sync
      setDoc(doc(db, 'users', user.uid), { phone: cleanPhone, name: cleanName }, { merge: true }).catch(
        () => {}
      );

      // Optional non-blocking Gmail Notification Hook via Apps Script URL
      const webhookUrl = storeSettings.appsScriptUrl?.trim();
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
          // Silently ignore notification webhook failures
        }
      }

      setConfirmedOrder({
        orderId,
        deliveryPin,
        fulfillmentType,
        totalAmount: cartTotals.grandTotal,
        area: resolvedArea,
        address: resolvedAddress,
      });

      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to place order:', err);
      setFormError(t('errAuthGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  // Order Confirmation Screen
  if (confirmedOrder) {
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
            <p className="text-sm text-slate-600 mt-1.5">
              {t('orderConfirmedSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">
                {t('orderIdLabel')}
              </p>
              <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                {confirmedOrder.orderId}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {t('grandTotal')}:{' '}
                <strong className="text-slate-800">
                  {formatRupee(confirmedOrder.totalAmount)}
                </strong>
              </p>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <KeyRound className="w-4 h-4 text-amber-700" />
                <span>{t('secretPinLabel')}</span>
              </div>
              <p className="text-3xl font-bold tracking-[0.25em] text-slate-950 tabular-nums mt-1">
                {confirmedOrder.deliveryPin}
              </p>
              <p className="text-[11px] text-amber-900/80 mt-1 leading-snug">
                {t('secretPinHelp')}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 text-left text-xs sm:text-sm text-slate-700 space-y-1">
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
            {confirmedOrder.fulfillmentType === 'Store Pickup' &&
              storeSettings.storeMapsUrl && (
                <a
                  href={storeSettings.storeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0078ad] hover:underline pt-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('viewOnMaps')}</span>
                </a>
              )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={onViewOrders}
              className="px-6 h-11 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {t('viewMyOrders')}
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 h-11 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
            >
              {t('continueShopping')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 py-3 md:px-6 md:py-7">
      <button
        type="button"
        onClick={onBackToCart}
        className="inline-flex items-center gap-1.5 text-xs md:text-sm font-semibold text-slate-600 hover:text-[#0078ad] mb-2.5 md:mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back')}</span>
      </button>

      <h1 className="text-[15px] md:text-2xl font-bold text-slate-900 mb-3 md:mb-5">
        {t('checkoutTitle')}
      </h1>

      <form
        onSubmit={handlePlaceOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 md:gap-6 items-start"
      >
        {/* Left: Checkout Form */}
        <div className="lg:col-span-8 space-y-3 md:space-y-5">
          {/* Step 1: Fulfillment Mode */}
          <section className="bg-white border border-slate-200 rounded-xl p-3 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('fulfillmentSection')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('Home Delivery')}
                className={`p-3 md:p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  fulfillmentType === 'Home Delivery'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-xs md:text-sm">
                    <Truck className="w-4 h-4 text-[#0078ad]" />
                    <span>{t('homeDeliveryTitle')}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {cartTotals.subtotal >= storeSettings.freeDeliveryMinOrder
                      ? t('free')
                      : formatRupee(storeSettings.deliveryCharge)}
                  </span>
                </div>
                <p className="text-[11px] md:text-xs text-slate-500 mt-1">{t('homeDeliveryDesc')}</p>
              </button>

              <button
                type="button"
                onClick={() => setFulfillmentType('Store Pickup')}
                className={`p-3 md:p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  fulfillmentType === 'Store Pickup'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-xs md:text-sm">
                    <Store className="w-4 h-4 text-[#15803d]" />
                    <span>{t('storePickupTitle')}</span>
                  </div>
                  <span className="text-xs font-bold text-[#15803d]">
                    ₹0 {t('free')}
                  </span>
                </div>
                <p className="text-[11px] md:text-xs text-slate-500 mt-1">{t('storePickupDesc')}</p>
              </button>
            </div>

            {fulfillmentType === 'Home Delivery' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="checkout-area"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('selectAreaLabel')} *
                  </label>
                  <select
                    id="checkout-area"
                    value={selectedArea}
                    onChange={(e) => setSelectedArea(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  >
                    {storeSettings.deliveryAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-slate-700 mb-1"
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
            ) : (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 md:p-4 space-y-1.5">
                <div className="flex items-start gap-2 text-xs md:text-sm">
                  <MapPin className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">{t('storeAddressLabel')}</p>
                    <p className="text-slate-700 text-xs mt-0.5">
                      {storeSettings.storeAddress}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] md:text-xs text-slate-600 leading-relaxed pl-6">
                  {t('pickupCounterNote')}
                </p>
                {storeSettings.storeMapsUrl && (
                  <div className="pl-6 pt-0.5">
                    <a
                      href={storeSettings.storeMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0078ad] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t('viewOnMaps')}</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Step 2: Customer Details */}
          <section className="bg-white border border-slate-200 rounded-xl p-3 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('customerSection')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t('fullNameLabel')} *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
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
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t('emailLabel')}
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>
            </div>
          </section>

          {/* Step 3: Payment Method */}
          <section className="bg-white border border-slate-200 rounded-xl p-3 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('paymentSection')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
              <button
                type="button"
                onClick={() => setPaymentChoice('cash')}
                className={`p-3 md:p-4 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  paymentChoice === 'cash'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Banknote className="w-4 h-4 md:w-5 md:h-5 text-[#15803d] shrink-0" />
                <span className="text-xs md:text-sm font-semibold text-slate-900">
                  {fulfillmentType === 'Home Delivery' ? t('codDelivery') : t('codPickup')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice('upi')}
                className={`p-3 md:p-4 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  paymentChoice === 'upi'
                    ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Smartphone className="w-4 h-4 md:w-5 md:h-5 text-[#0078ad] shrink-0" />
                <span className="text-xs md:text-sm font-semibold text-slate-900">
                  {fulfillmentType === 'Home Delivery' ? t('upiDelivery') : t('upiPickup')}
                </span>
              </button>
            </div>
          </section>

          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs md:text-sm font-medium text-red-700">
              {formError}
            </div>
          )}
        </div>

        {/* Right: Sticky Order Summary Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-5 space-y-3 md:space-y-4">
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('billSummary')}
            </h2>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 pr-1">
              {cart.map((item) => (
                <div key={item.id} className="py-1.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">
                      {getProductName(item)}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {item.qty} × {formatRupee(item.price)}
                      {item.variant ? ` · ${item.variant}` : ''}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums shrink-0">
                    {formatRupee(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2.5 border-t border-slate-200 space-y-1.5 text-xs md:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t('totalMrp')}</span>
                <span className="tabular-nums">{formatRupee(cartTotals.totalMrp)}</span>
              </div>
              {cartTotals.productSavings > 0 && (
                <div className="flex justify-between text-[#15803d]">
                  <span>{t('productSavings')}</span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.productSavings)}
                  </span>
                </div>
              )}
              {cartTotals.couponDiscount > 0 && (
                <div className="flex justify-between text-[#15803d]">
                  <span>{t('couponDiscount')}</span>
                  <span className="tabular-nums font-semibold">
                    −{formatRupee(cartTotals.couponDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>{t('deliveryCharge')}</span>
                {cartTotals.deliveryCharge === 0 ? (
                  <span className="text-[#15803d] font-bold">{t('free')} (₹0)</span>
                ) : (
                  <span className="tabular-nums">{formatRupee(cartTotals.deliveryCharge)}</span>
                )}
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex justify-between text-sm md:text-base font-bold text-slate-900">
                <span>{t('grandTotal')}</span>
                <span className="tabular-nums text-base md:text-lg">
                  {formatRupee(cartTotals.grandTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full h-11 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {submitting
                ? t('placingOrder')
                : `${t('placeOrderBtn')} · ${formatRupee(cartTotals.grandTotal)}`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
