import { DEFAULT_STORE_SETTINGS } from '../config/appConfig';
import type {
  CartItem,
  Coupon,
  FirestoreDateLike,
  FulfillmentType,
  Language,
  OrderItem,
  OrderPricingSnapshot,
  Product,
  ProductDeal,
  StoreSettings,
} from '../types';
import { formatTimeOfDay } from './format';

export interface DealEligibility {
  isDeal: boolean;
  enabled: boolean;
  withinDateWindow: boolean;
  hasStock: boolean;
  unlocked: boolean;
  eligibleToAdd: boolean;
  dealPrice: number;
  minCartValue: number;
  remainingToUnlock: number;
  progressPct: number;
  maxAllowedQty: number;
  reason?:
    | 'disabled'
    | 'not_started'
    | 'expired'
    | 'out_of_stock'
    | 'locked';
}

export interface CartPricingSummary {
  totalMrp: number;
  itemsSubtotal: number;
  dealItemsTotal: number;
  subtotal: number;
  qualifyingAmount: number;
  productSavings: number;
  couponDiscount: number;
  deliveryCharge: number;
  deliveryFee: number;
  grandTotal: number;
  totalSavings: number;
  amountToFreeDelivery: number;
  regularItemCount: number;
  dealItemCount: number;
  hasOnlyDealItems: boolean;
  minOrderValue: number;
  minOrderShortfall: number;
}

export interface StoreOpenStatus {
  isOpen: boolean;
  allowNextDay: boolean;
  canAcceptOrders: boolean;
  openHour: number;
  closeHour: number;
  getHoursLabel: (lang: Language) => string;
}

export type CouponValidationFailure =
  | 'invalid'
  | 'inactive'
  | 'expired'
  | 'usage_limit'
  | 'min_order';

export type CouponValidationResult =
  | { ok: true; discount: number }
  | { ok: false; reason: CouponValidationFailure; minOrder?: number };

export function roundCurrency(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function parseDateMillis(value: FirestoreDateLike): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'object') {
    if ('toDate' in value && typeof value.toDate === 'function') {
      const d = value.toDate();
      const ms = d.getTime();
      return Number.isFinite(ms) ? ms : null;
    }
    if ('seconds' in value && typeof value.seconds === 'number') {
      return value.seconds * 1000;
    }
  }
  return null;
}

export function getSafeHref(rawUrl: string | undefined): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'tel:' ||
      parsed.protocol === 'upi:'
    ) {
      return trimmed;
    }
  } catch {
    // Reject relative/malformed protocols
  }
  return '';
}

export function buildTelHref(phone: string | undefined): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.length >= 7 ? `tel:${cleaned}` : '';
}

export function buildWhatsAppHref(input: string | undefined): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return getSafeHref(trimmed);
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export function buildUpiIntentUrl(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  orderId: string;
}): string {
  const pa = params.upiId.trim();
  if (!pa || !pa.includes('@')) return '';
  const amount = roundCurrency(params.amount);
  if (amount < 1) return '';
  const query = new URLSearchParams({
    pa,
    pn: params.payeeName.trim() || 'MangalMart',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Order ${params.orderId}`,
  });
  return `upi://pay?${query.toString()}`;
}

export function parseDealConfig(rawDeal: unknown): ProductDeal | undefined {
  if (!rawDeal || typeof rawDeal !== 'object') return undefined;
  const d = rawDeal as Record<string, unknown>;
  const rawType = d.type;
  if (rawType !== undefined && rawType !== 'unlock_item') {
    return undefined;
  }

  const rawDealPrice = Number(d.dealPrice ?? 0);
  const rawMinCart = Number(d.minCartValue ?? 0);
  const rawMaxQty = Number(d.maxQtyPerOrder ?? 1);
  const rawStockLimit =
    d.stockLimit !== undefined && d.stockLimit !== null && d.stockLimit !== ''
      ? Number(d.stockLimit)
      : undefined;

  const enabled = d.enabled === true || d.enabled === 'true';

  return {
    enabled,
    type: 'unlock_item',
    dealPrice: Number.isFinite(rawDealPrice) && rawDealPrice >= 0 ? roundCurrency(rawDealPrice) : 0,
    minCartValue: Number.isFinite(rawMinCart) && rawMinCart >= 0 ? roundCurrency(rawMinCart) : 0,
    maxQtyPerOrder:
      Number.isFinite(rawMaxQty) && rawMaxQty >= 1 ? Math.floor(rawMaxQty) : 1,
    startsAt: (d.startsAt as FirestoreDateLike) ?? undefined,
    endsAt: (d.endsAt as FirestoreDateLike) ?? undefined,
    stockLimit:
      rawStockLimit !== undefined && Number.isFinite(rawStockLimit) && rawStockLimit >= 0
        ? Math.floor(rawStockLimit)
        : undefined,
  };
}

export function parseStoreSettingsDoc(data: Record<string, unknown> | undefined): StoreSettings {
  if (!data) return DEFAULT_STORE_SETTINGS;

  const areas =
    Array.isArray(data.deliveryAreas) && data.deliveryAreas.length > 0
      ? data.deliveryAreas.map((a) => String(a).trim()).filter(Boolean)
      : DEFAULT_STORE_SETTINGS.deliveryAreas;

  const allowedPinCodes = Array.isArray(data.allowedPinCodes)
    ? data.allowedPinCodes
        .map((p) => String(p).replace(/\D/g, '').slice(0, 6))
        .filter((p) => p.length === 6)
    : [];

  const rawDeliveryFee =
    data.deliveryFee !== undefined
      ? Number(data.deliveryFee)
      : data.deliveryCharge !== undefined
        ? Number(data.deliveryCharge)
        : DEFAULT_STORE_SETTINGS.deliveryFee;

  const rawFreeDeliveryMin =
    data.freeDeliveryMin !== undefined
      ? Number(data.freeDeliveryMin)
      : data.freeDeliveryMinOrder !== undefined
        ? Number(data.freeDeliveryMinOrder)
        : DEFAULT_STORE_SETTINGS.freeDeliveryMin;

  const rawMinOrderValue =
    data.minOrderValue !== undefined ? Number(data.minOrderValue) : 0;

  const deliveryFee =
    Number.isFinite(rawDeliveryFee) && rawDeliveryFee >= 0
      ? roundCurrency(rawDeliveryFee)
      : DEFAULT_STORE_SETTINGS.deliveryFee;

  const freeDeliveryMin =
    Number.isFinite(rawFreeDeliveryMin) && rawFreeDeliveryMin >= 0
      ? roundCurrency(rawFreeDeliveryMin)
      : DEFAULT_STORE_SETTINGS.freeDeliveryMin;

  const minOrderValue =
    Number.isFinite(rawMinOrderValue) && rawMinOrderValue >= 0
      ? roundCurrency(rawMinOrderValue)
      : 0;

  const rawOpenHour = Number(data.openHour ?? DEFAULT_STORE_SETTINGS.openHour ?? 7);
  const rawCloseHour = Number(data.closeHour ?? DEFAULT_STORE_SETTINGS.closeHour ?? 21);

  return {
    storeName: data.storeName ? String(data.storeName) : DEFAULT_STORE_SETTINGS.storeName,
    storeAddress: data.storeAddress
      ? String(data.storeAddress)
      : DEFAULT_STORE_SETTINGS.storeAddress,
    storeMapsUrl: data.storeMapsUrl
      ? String(data.storeMapsUrl)
      : DEFAULT_STORE_SETTINGS.storeMapsUrl,
    deliveryAreas: areas,
    allowedPinCodes,
    freeDeliveryMinOrder: freeDeliveryMin,
    freeDeliveryMin,
    deliveryCharge: deliveryFee,
    deliveryFee,
    minOrderValue,
    sameDayCutoffHour:
      data.sameDayCutoffHour !== undefined
        ? Number(data.sameDayCutoffHour)
        : DEFAULT_STORE_SETTINGS.sameDayCutoffHour,
    isClosed: Boolean(data.isClosed ?? data.storeClosed ?? false),
    openingHours: data.openingHours ? String(data.openingHours).trim() : '',
    openHour: Number.isFinite(rawOpenHour) ? Math.max(0, Math.min(23, rawOpenHour)) : 7,
    closeHour: Number.isFinite(rawCloseHour) ? Math.max(0, Math.min(24, rawCloseHour)) : 21,
    allowNextDayWhenClosed:
      data.allowNextDayWhenClosed === undefined
        ? true
        : Boolean(data.allowNextDayWhenClosed),
    storePhone: data.storePhone ? String(data.storePhone).trim() : '',
    storeWhatsApp: data.storeWhatsApp ? String(data.storeWhatsApp).trim() : '',
    fssaiNumber: data.fssaiNumber ? String(data.fssaiNumber).trim() : '',
    gstNumber: data.gstNumber ? String(data.gstNumber).trim() : '',
    businessRegNo: data.businessRegNo ? String(data.businessRegNo).trim() : '',
    aboutText: data.aboutText ? String(data.aboutText).trim() : '',
    upiId: data.upiId ? String(data.upiId).trim() : '',
    appsScriptUrl: data.appsScriptUrl ? String(data.appsScriptUrl).trim() : '',
  };
}

export function getStoreOpenStatus(
  storeSettings: StoreSettings,
  nowDate: Date = new Date()
): StoreOpenStatus {
  const openHour = storeSettings.openHour ?? 7;
  const closeHour = storeSettings.closeHour ?? 21;
  const currentHour = nowDate.getHours();

  let withinHours = true;
  if (closeHour > openHour) {
    withinHours = currentHour >= openHour && currentHour < closeHour;
  } else if (closeHour < openHour) {
    withinHours = currentHour >= openHour || currentHour < closeHour;
  }

  const isOpen = !Boolean(storeSettings.isClosed) && withinHours;
  const allowNextDay = storeSettings.allowNextDayWhenClosed !== false;
  const canAcceptOrders = isOpen || allowNextDay;

  return {
    isOpen,
    allowNextDay,
    canAcceptOrders,
    openHour,
    closeHour,
    getHoursLabel: (lang: Language) => {
      if (storeSettings.openingHours && storeSettings.openingHours.trim()) {
        return storeSettings.openingHours.trim();
      }
      return `${formatTimeOfDay(openHour, 0, lang)} – ${formatTimeOfDay(closeHour, 0, lang)}`;
    },
  };
}

export function isDeliveryZoneSupported(
  areaOrPin: string,
  storeSettings: StoreSettings
): boolean {
  const trimmed = areaOrPin.trim();
  if (!trimmed) return false;

  const pinOnly = trimmed.replace(/\D/g, '');
  const isSixDigitPin = /^\d{6}$/.test(trimmed) || (pinOnly.length === 6 && /^\d{6}$/.test(pinOnly));

  const normalizedAreas = storeSettings.deliveryAreas.map((a) => a.trim().toLowerCase());
  const pins = storeSettings.allowedPinCodes || [];

  if (isSixDigitPin) {
    if (pins.includes(pinOnly)) return true;
    return normalizedAreas.some((area) => area.includes(pinOnly));
  }

  const lower = trimmed.toLowerCase();
  if (normalizedAreas.some((area) => area === lower || area.includes(lower))) {
    return true;
  }
  return false;
}

export function parseCouponDoc(
  code: string,
  data: Record<string, unknown>
): Coupon {
  const minOrder = Number(data.minOrder ?? 0);
  const maxDiscount = Number(data.maxDiscount ?? 0);
  const rawUsageLimit = data.usageLimit ?? data.maxUses;
  const rawUsedCount = data.usedCount ?? data.usesCount;
  const usageLimit =
    rawUsageLimit !== undefined && rawUsageLimit !== null && rawUsageLimit !== ''
      ? Number(rawUsageLimit)
      : undefined;
  const usedCount =
    rawUsedCount !== undefined && rawUsedCount !== null && rawUsedCount !== ''
      ? Number(rawUsedCount)
      : undefined;

  return {
    code: code.trim().toUpperCase(),
    title: data.title ? String(data.title).trim() : undefined,
    description: data.description ? String(data.description).trim() : undefined,
    type: data.type === 'percent' ? 'percent' : 'flat',
    value: Number(data.value ?? 0),
    minOrder: Number.isFinite(minOrder) && minOrder > 0 ? roundCurrency(minOrder) : undefined,
    maxDiscount:
      Number.isFinite(maxDiscount) && maxDiscount > 0
        ? roundCurrency(maxDiscount)
        : undefined,
    active: Boolean(data.active),
    expiresAt: (data.expiresAt ?? data.endsAt ?? data.expiryDate) as FirestoreDateLike,
    usageLimit:
      usageLimit !== undefined && Number.isFinite(usageLimit) && usageLimit > 0
        ? Math.floor(usageLimit)
        : undefined,
    usedCount:
      usedCount !== undefined && Number.isFinite(usedCount) && usedCount >= 0
        ? Math.floor(usedCount)
        : undefined,
  };
}

export function parseProductDoc(
  id: string,
  d: Record<string, unknown>,
  options?: { warnOnZeroPrice?: boolean }
): Product {
  const rawPrice = Number(d.price ?? 0);
  const price = Number.isFinite(rawPrice) && rawPrice > 0 ? roundCurrency(rawPrice) : 0;
  const rawMrp = Number(d.mrp ?? price);
  const mrpBase = Number.isFinite(rawMrp) && rawMrp > 0 ? roundCurrency(rawMrp) : price;
  const deal = parseDealConfig(d.deal);
  const isActiveDeal = Boolean(deal && deal.enabled && deal.type === 'unlock_item');

  if (!isActiveDeal && price <= 0 && options?.warnOnZeroPrice) {
    console.warn(
      `[MangalMart] Product "${String(d.name ?? id)}" (${id}) is a regular product with invalid selling price ${rawPrice}. Treating as unavailable ("Price not set").`
    );
  }

  const effectiveComparisonPrice = isActiveDeal && deal ? deal.dealPrice : price;
  const stockNum = Number(d.stock ?? 0);

  let keywords: string | string[] | undefined;
  if (Array.isArray(d.keywords)) {
    keywords = d.keywords.map((k) => String(k).trim()).filter(Boolean);
  } else if (typeof d.keywords === 'string' && d.keywords.trim()) {
    keywords = d.keywords.trim();
  }

  return {
    id,
    name: String(d.name ?? d.nameBn ?? d.nameEn ?? ''),
    nameBn: d.nameBn ? String(d.nameBn) : undefined,
    nameEn: d.nameEn ? String(d.nameEn) : undefined,
    brand: d.brand ? String(d.brand).trim() : undefined,
    keywords,
    category: String(d.category ?? ''),
    variant: String(d.variant ?? ''),
    price,
    mrp: mrpBase >= effectiveComparisonPrice ? mrpBase : effectiveComparisonPrice,
    stock: Number.isFinite(stockNum) ? Math.max(0, Math.floor(stockNum)) : 0,
    barcode: String(d.barcode ?? ''),
    isLoose: Boolean(d.isLoose),
    image: String(d.image ?? ''),
    description: String(d.description ?? ''),
    featured: Boolean(d.featured),
    deal,
  };
}

export function isDealProduct(product: Pick<Product, 'deal'> | undefined | null): boolean {
  return Boolean(
    product?.deal && product.deal.enabled === true && product.deal.type === 'unlock_item'
  );
}

export function isRegularProductPriceValid(
  product: Pick<Product, 'price' | 'deal'>
): boolean {
  if (isDealProduct(product)) return true;
  return Number.isFinite(product.price) && product.price > 0;
}

export function getNormalDiscountPercent(mrp: number, price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (!Number.isFinite(mrp) || mrp <= price) return 0;
  const pct = Math.round(((mrp - price) / mrp) * 100);
  return Math.max(0, Math.min(99, pct));
}

export function getDealEligibility(
  product: Product,
  qualifyingAmount: number,
  nowMs: number = Date.now()
): DealEligibility {
  if (!isDealProduct(product) || !product.deal) {
    return {
      isDeal: false,
      enabled: false,
      withinDateWindow: false,
      hasStock: product.stock > 0,
      unlocked: false,
      eligibleToAdd: false,
      dealPrice: 0,
      minCartValue: 0,
      remainingToUnlock: 0,
      progressPct: 0,
      maxAllowedQty: Math.max(0, product.stock),
      reason: 'disabled',
    };
  }

  const deal = product.deal;
  const startsMs = parseDateMillis(deal.startsAt);
  const endsMs = parseDateMillis(deal.endsAt);
  const started = startsMs === null || nowMs >= startsMs;
  const notEnded = endsMs === null || nowMs <= endsMs;
  const withinDateWindow = started && notEnded;

  const stockCap =
    deal.stockLimit !== undefined
      ? Math.min(product.stock, deal.stockLimit)
      : product.stock;
  const maxAllowedQty = Math.max(0, Math.min(deal.maxQtyPerOrder || 1, stockCap));
  const hasStock = maxAllowedQty > 0;

  const safeQualifying = Math.max(0, roundCurrency(qualifyingAmount));
  const minCartValue = Math.max(0, roundCurrency(deal.minCartValue));
  const remainingToUnlock = Math.max(0, roundCurrency(minCartValue - safeQualifying));
  const unlocked = safeQualifying >= minCartValue;
  const progressPct =
    minCartValue <= 0
      ? 100
      : Math.min(100, Math.round((safeQualifying / minCartValue) * 100));

  let reason: DealEligibility['reason'];
  if (!deal.enabled) reason = 'disabled';
  else if (!started) reason = 'not_started';
  else if (!notEnded) reason = 'expired';
  else if (!hasStock) reason = 'out_of_stock';
  else if (!unlocked) reason = 'locked';

  return {
    isDeal: true,
    enabled: deal.enabled,
    withinDateWindow,
    hasStock,
    unlocked,
    eligibleToAdd: deal.enabled && withinDateWindow && hasStock && unlocked,
    dealPrice: Math.max(0, roundCurrency(deal.dealPrice)),
    minCartValue,
    remainingToUnlock,
    progressPct,
    maxAllowedQty,
    reason,
  };
}

export function getEffectiveUnitPrice(product: Product): number {
  if (isDealProduct(product) && product.deal) {
    return Math.max(0, roundCurrency(product.deal.dealPrice));
  }
  return roundCurrency(product.price);
}

export function validateCoupon(
  coupon: Coupon | null | undefined,
  regularItemsSubtotal: number,
  nowMs: number = Date.now()
): CouponValidationResult {
  if (!coupon) {
    return { ok: false, reason: 'invalid' };
  }
  if (!coupon.active) {
    return { ok: false, reason: 'inactive' };
  }
  const expiresMs = parseDateMillis(coupon.expiresAt);
  if (expiresMs !== null && nowMs > expiresMs) {
    return { ok: false, reason: 'expired' };
  }
  if (
    coupon.usageLimit !== undefined &&
    coupon.usageLimit > 0 &&
    (coupon.usedCount ?? 0) >= coupon.usageLimit
  ) {
    return { ok: false, reason: 'usage_limit' };
  }

  const minOrder = Number(coupon.minOrder ?? 0);
  if (minOrder > 0 && regularItemsSubtotal < minOrder) {
    return { ok: false, reason: 'min_order', minOrder };
  }

  if (regularItemsSubtotal <= 0) {
    return { ok: true, discount: 0 };
  }

  let discount = 0;
  if (coupon.type === 'percent') {
    discount = (regularItemsSubtotal * Number(coupon.value || 0)) / 100;
    if (coupon.maxDiscount && Number(coupon.maxDiscount) > 0) {
      discount = Math.min(discount, Number(coupon.maxDiscount));
    }
  } else {
    discount = Number(coupon.value || 0);
  }
  const safeDiscount = Math.max(0, Math.min(regularItemsSubtotal, Math.round(discount)));
  return { ok: true, discount: safeDiscount };
}

export function computeCouponDiscount(
  coupon: Coupon | null | undefined,
  regularItemsSubtotal: number,
  nowMs: number = Date.now()
): number {
  const result = validateCoupon(coupon, regularItemsSubtotal, nowMs);
  return result.ok ? result.discount : 0;
}

export function calculateOrderPricing(params: {
  cartItems: CartItem[];
  productsById?: Map<string, Product>;
  fulfillmentType: FulfillmentType;
  storeSettings: StoreSettings;
  coupon?: Coupon | null;
  nowMs?: number;
}): CartPricingSummary {
  const {
    cartItems,
    productsById,
    fulfillmentType,
    storeSettings,
    coupon,
    nowMs = Date.now(),
  } = params;

  let totalMrp = 0;
  let itemsSubtotal = 0;
  let dealItemsTotal = 0;
  let regularItemCount = 0;
  let dealItemCount = 0;

  // First pass: regular items determine qualifyingAmount
  for (const item of cartItems) {
    const live = productsById?.get(item.id);
    const isDeal = live ? isDealProduct(live) : Boolean(item.isDealItem);
    if (isDeal) continue;

    const unitPrice = live ? roundCurrency(live.price) : roundCurrency(item.price);
    if (unitPrice <= 0 || item.qty <= 0) continue;

    const mrp = live
      ? Math.max(roundCurrency(live.mrp), unitPrice)
      : Math.max(roundCurrency(item.mrp), unitPrice);

    itemsSubtotal = roundCurrency(itemsSubtotal + unitPrice * item.qty);
    totalMrp = roundCurrency(totalMrp + mrp * item.qty);
    regularItemCount += item.qty;
  }

  const qualifyingAmount = itemsSubtotal;

  // Second pass: deal items (checked against qualifyingAmount when live products exist)
  for (const item of cartItems) {
    const live = productsById?.get(item.id);
    const isDeal = live ? isDealProduct(live) : Boolean(item.isDealItem);
    if (!isDeal || item.qty <= 0) continue;

    if (live) {
      const eligibility = getDealEligibility(live, qualifyingAmount, nowMs);
      if (!eligibility.eligibleToAdd) continue;
      const safeQty = Math.min(item.qty, eligibility.maxAllowedQty);
      if (safeQty <= 0) continue;
      const unitPrice = eligibility.dealPrice;
      const mrp = Math.max(roundCurrency(live.mrp), unitPrice);
      dealItemsTotal = roundCurrency(dealItemsTotal + unitPrice * safeQty);
      totalMrp = roundCurrency(totalMrp + mrp * safeQty);
      dealItemCount += safeQty;
    } else {
      const unitPrice = Math.max(0, roundCurrency(item.price));
      const mrp = Math.max(roundCurrency(item.mrp), unitPrice);
      dealItemsTotal = roundCurrency(dealItemsTotal + unitPrice * item.qty);
      totalMrp = roundCurrency(totalMrp + mrp * item.qty);
      dealItemCount += item.qty;
    }
  }

  const subtotal = roundCurrency(itemsSubtotal + dealItemsTotal);
  const productSavings = Math.max(0, roundCurrency(totalMrp - subtotal));

  // Coupons apply ONLY to regular items subtotal (never deal items)
  const couponDiscount = computeCouponDiscount(coupon, itemsSubtotal, nowMs);

  const fee =
    storeSettings.deliveryFee ??
    storeSettings.deliveryCharge ??
    DEFAULT_STORE_SETTINGS.deliveryFee;
  const freeMin =
    storeSettings.freeDeliveryMin ??
    storeSettings.freeDeliveryMinOrder ??
    DEFAULT_STORE_SETTINGS.freeDeliveryMin;
  const minOrderValue = Math.max(0, roundCurrency(storeSettings.minOrderValue ?? 0));

  const hasAnyValidItems = regularItemCount > 0 || dealItemCount > 0;
  // Delivery fee depends ONLY on delivery mode and qualifyingAmount (regular items value),
  // NEVER on whether payable total happens to be ₹0 or ₹1.
  const deliveryFee =
    !hasAnyValidItems || fulfillmentType === 'Store Pickup'
      ? 0
      : qualifyingAmount >= freeMin
        ? 0
        : fee;

  const amountToFreeDelivery =
    fulfillmentType === 'Home Delivery'
      ? Math.max(0, roundCurrency(freeMin - qualifyingAmount))
      : 0;

  const grandTotal = roundCurrency(
    Math.max(0, itemsSubtotal - couponDiscount) + dealItemsTotal + deliveryFee
  );
  const totalSavings = roundCurrency(productSavings + couponDiscount);

  const hasOnlyDealItems = dealItemCount > 0 && regularItemCount === 0;
  const minOrderShortfall =
    fulfillmentType === 'Home Delivery' && minOrderValue > 0
      ? Math.max(0, roundCurrency(minOrderValue - qualifyingAmount))
      : 0;

  return {
    totalMrp,
    itemsSubtotal,
    dealItemsTotal,
    subtotal,
    qualifyingAmount,
    productSavings,
    couponDiscount,
    deliveryCharge: deliveryFee,
    deliveryFee,
    grandTotal,
    totalSavings,
    amountToFreeDelivery,
    regularItemCount,
    dealItemCount,
    hasOnlyDealItems,
    minOrderValue,
    minOrderShortfall,
  };
}

export interface OrderValidationError {
  code:
    | 'STORE_CLOSED'
    | 'EMPTY_CART'
    | 'DEAL_ONLY_ORDER'
    | 'MIN_ORDER_NOT_MET'
    | 'PRODUCT_UNAVAILABLE'
    | 'PRICE_NOT_SET'
    | 'OUT_OF_STOCK'
    | 'DEAL_INELIGIBLE'
    | 'DEAL_QTY_EXCEEDED'
    | 'PRICE_TAMPERED'
    | 'COUPON_INVALID'
    | 'COUPON_EXPIRED'
    | 'COUPON_USAGE_LIMIT'
    | 'COUPON_MIN_ORDER';
  productName?: string;
  minAmount?: number;
  shortfall?: number;
}

export type OrderValidationResult =
  | {
      ok: true;
      items: OrderItem[];
      pricing: OrderPricingSnapshot;
      couponCode: string;
    }
  | {
      ok: false;
      error: OrderValidationError;
    };

export function validateAndBuildOrderFromFreshDocs(params: {
  clientCart: CartItem[];
  clientGrandTotal?: number;
  freshProductsById: Map<string, Product>;
  freshStoreSettings: StoreSettings;
  freshCoupon: Coupon | null;
  appliedCouponCode?: string;
  fulfillmentType: FulfillmentType;
  nowMs?: number;
}): OrderValidationResult {
  const {
    clientCart,
    clientGrandTotal,
    freshProductsById,
    freshStoreSettings,
    freshCoupon,
    appliedCouponCode,
    fulfillmentType,
    nowMs = Date.now(),
  } = params;

  const storeStatus = getStoreOpenStatus(freshStoreSettings, new Date(nowMs));
  if (!storeStatus.canAcceptOrders) {
    return { ok: false, error: { code: 'STORE_CLOSED' } };
  }

  if (!clientCart || clientCart.length === 0) {
    return { ok: false, error: { code: 'EMPTY_CART' } };
  }

  // First pass: validate all regular items and compute authoritative qualifyingAmount
  let itemsSubtotal = 0;
  let regularCount = 0;

  const normalizedRegularMap = new Map<
    string,
    { product: Product; unitPrice: number; mrp: number; qty: number }
  >();

  for (const clientItem of clientCart) {
    const freshProduct = freshProductsById.get(clientItem.id);
    if (!freshProduct) {
      return {
        ok: false,
        error: { code: 'PRODUCT_UNAVAILABLE', productName: clientItem.name },
      };
    }

    if (isDealProduct(freshProduct)) continue;

    if (freshProduct.price <= 0) {
      return {
        ok: false,
        error: { code: 'PRICE_NOT_SET', productName: freshProduct.name },
      };
    }

    const qty = Math.floor(Number(clientItem.qty));
    if (!Number.isFinite(qty) || qty <= 0) {
      return {
        ok: false,
        error: { code: 'OUT_OF_STOCK', productName: freshProduct.name },
      };
    }

    if (freshProduct.stock < qty) {
      return {
        ok: false,
        error: { code: 'OUT_OF_STOCK', productName: freshProduct.name },
      };
    }

    // Reject client-side unit price tampering
    if (Math.abs(roundCurrency(clientItem.price) - freshProduct.price) > 0.01) {
      return {
        ok: false,
        error: { code: 'PRICE_TAMPERED', productName: freshProduct.name },
      };
    }

    const mrp = Math.max(freshProduct.mrp, freshProduct.price);
    itemsSubtotal = roundCurrency(itemsSubtotal + freshProduct.price * qty);
    regularCount += qty;
    normalizedRegularMap.set(clientItem.id, {
      product: freshProduct,
      unitPrice: freshProduct.price,
      mrp,
      qty,
    });
  }

  if (regularCount === 0 || itemsSubtotal <= 0) {
    return { ok: false, error: { code: 'DEAL_ONLY_ORDER' } };
  }

  const minOrderValue = Math.max(0, roundCurrency(freshStoreSettings.minOrderValue ?? 0));
  if (fulfillmentType === 'Home Delivery' && minOrderValue > 0 && itemsSubtotal < minOrderValue) {
    return {
      ok: false,
      error: {
        code: 'MIN_ORDER_NOT_MET',
        minAmount: minOrderValue,
        shortfall: roundCurrency(minOrderValue - itemsSubtotal),
      },
    };
  }

  // Second pass: validate deal items & build authoritative order items
  let dealItemsTotal = 0;
  const orderItems: OrderItem[] = [];

  for (const clientItem of clientCart) {
    const freshProduct = freshProductsById.get(clientItem.id);
    if (!freshProduct) {
      return {
        ok: false,
        error: { code: 'PRODUCT_UNAVAILABLE', productName: clientItem.name },
      };
    }

    if (!isDealProduct(freshProduct)) {
      const reg = normalizedRegularMap.get(clientItem.id)!;
      orderItems.push({
        id: freshProduct.id,
        name: freshProduct.name,
        variant: freshProduct.variant || '',
        price: reg.unitPrice,
        unitPrice: reg.unitPrice,
        mrp: reg.mrp,
        qty: reg.qty,
        barcode: freshProduct.barcode || '',
        isLoose: Boolean(freshProduct.isLoose),
        isDealItem: false,
        packStatus: 'pending',
      });
      continue;
    }

    const qty = Math.floor(Number(clientItem.qty));
    const eligibility = getDealEligibility(freshProduct, itemsSubtotal, nowMs);

    if (!eligibility.eligibleToAdd || qty <= 0) {
      return {
        ok: false,
        error: { code: 'DEAL_INELIGIBLE', productName: freshProduct.name },
      };
    }

    if (qty > eligibility.maxAllowedQty) {
      return {
        ok: false,
        error: { code: 'DEAL_QTY_EXCEEDED', productName: freshProduct.name },
      };
    }

    if (Math.abs(roundCurrency(clientItem.price) - eligibility.dealPrice) > 0.01) {
      return {
        ok: false,
        error: { code: 'PRICE_TAMPERED', productName: freshProduct.name },
      };
    }

    const mrp = Math.max(freshProduct.mrp, eligibility.dealPrice);
    dealItemsTotal = roundCurrency(dealItemsTotal + eligibility.dealPrice * qty);

    orderItems.push({
      id: freshProduct.id,
      name: freshProduct.name,
      variant: freshProduct.variant || '',
      price: eligibility.dealPrice,
      unitPrice: eligibility.dealPrice,
      mrp,
      qty,
      barcode: freshProduct.barcode || '',
      isLoose: Boolean(freshProduct.isLoose),
      isDealItem: true,
      packStatus: 'pending',
    });
  }

  // Validate coupon against regular items subtotal ONLY
  let discount = 0;
  let validCouponCode = '';
  if (appliedCouponCode) {
    const couponCheck = validateCoupon(freshCoupon, itemsSubtotal, nowMs);
    if (!couponCheck.ok) {
      if (couponCheck.reason === 'expired') {
        return { ok: false, error: { code: 'COUPON_EXPIRED' } };
      }
      if (couponCheck.reason === 'usage_limit') {
        return { ok: false, error: { code: 'COUPON_USAGE_LIMIT' } };
      }
      if (couponCheck.reason === 'min_order') {
        return {
          ok: false,
          error: {
            code: 'COUPON_MIN_ORDER',
            minAmount: couponCheck.minOrder,
          },
        };
      }
      return { ok: false, error: { code: 'COUPON_INVALID' } };
    }
    discount = couponCheck.discount;
    if (discount > 0 && freshCoupon) {
      validCouponCode = freshCoupon.code;
    }
  }

  const fee =
    freshStoreSettings.deliveryFee ??
    freshStoreSettings.deliveryCharge ??
    DEFAULT_STORE_SETTINGS.deliveryFee;
  const freeMin =
    freshStoreSettings.freeDeliveryMin ??
    freshStoreSettings.freeDeliveryMinOrder ??
    DEFAULT_STORE_SETTINGS.freeDeliveryMin;

  const deliveryFee =
    fulfillmentType === 'Store Pickup' ? 0 : itemsSubtotal >= freeMin ? 0 : fee;

  const total = roundCurrency(
    Math.max(0, itemsSubtotal - discount) + dealItemsTotal + deliveryFee
  );

  if (
    clientGrandTotal !== undefined &&
    Math.abs(roundCurrency(clientGrandTotal) - total) > 0.01
  ) {
    return {
      ok: false,
      error: { code: 'PRICE_TAMPERED' },
    };
  }

  return {
    ok: true,
    items: orderItems,
    pricing: {
      itemsSubtotal,
      dealItemsTotal,
      discount,
      deliveryFee,
      total,
    },
    couponCode: validCouponCode,
  };
}

export interface MappedOrderError {
  code: string;
  rawMessage: string;
  userMessage: string;
}

export function mapFirestoreOrderError(err: unknown, lang: Language): MappedOrderError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || 'unknown')
      : 'unknown';
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message || String(err))
        : String(err);

  const normalizedCode = code.toLowerCase();
  const normalizedMsg = rawMessage.toLowerCase();

  if (normalizedCode === 'permission-denied' || normalizedMsg.includes('permission-denied')) {
    return {
      code,
      rawMessage,
      userMessage:
        lang === 'bn'
          ? 'অর্ডার জমা দেওয়ার অনুমতি নেই (Firestore permission-denied)। অনুগ্রহ করে দোকানের সাথে যোগাযোগ করুন বা আবার লগইন করে চেষ্টা করুন।'
          : 'Order rejected by database security rules (permission-denied). Please sign in again or contact the store.',
    };
  }

  if (normalizedCode === 'unauthenticated' || normalizedCode.includes('auth/')) {
    return {
      code,
      rawMessage,
      userMessage:
        lang === 'bn'
          ? `আপনার সেশন মেয়াদ শেষ হয়েছে বা অনুমোদিত নয় (${code})। অনুগ্রহ করে আবার লগইন করুন।`
          : `Your login session is invalid or expired (${code}). Please sign in again and retry.`,
    };
  }

  if (
    normalizedCode === 'unavailable' ||
    normalizedCode === 'deadline-exceeded' ||
    normalizedMsg.includes('offline') ||
    normalizedMsg.includes('network')
  ) {
    return {
      code,
      rawMessage,
      userMessage:
        lang === 'bn'
          ? `নেটওয়ার্ক বা সার্ভারের সাথে সংযোগ করা যাচ্ছে না (${code})। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।`
          : `Cannot reach order server (${code}). Please check your internet connection and retry.`,
    };
  }

  if (normalizedCode === 'failed-precondition' || normalizedCode === 'invalid-argument') {
    return {
      code,
      rawMessage,
      userMessage:
        lang === 'bn'
          ? `সার্ভারে অর্ডার ডেটা বা ইনডেক্স সংক্রান্ত সমস্যা হয়েছে (${code})।`
          : `Server rejected the order data or database index (${code}).`,
    };
  }

  return {
    code,
    rawMessage,
    userMessage:
      lang === 'bn'
        ? `অর্ডার সম্পন্ন করা যায়নি (${code})। অনুগ্রহ করে আবার চেষ্টা করুন বা দোকানে যোগাযোগ করুন।`
        : `Could not place order (${code}). Please retry or contact the store.`,
  };
}

export function getDealDiagnosticReasonText(
  product: Product,
  qualifyingAmount: number,
  lang: Language,
  nowMs: number = Date.now()
): string {
  if (!isDealProduct(product)) {
    if (product.price <= 0) {
      return lang === 'bn'
        ? 'ত্রুটি: দাম ₹0 কিন্তু deal অবজেক্ট অনুপস্থিত বা নিষ্ক্রিয়'
        : 'Error: price <= 0 without valid enabled deal config';
    }
    if (product.deal && !product.deal.enabled) {
      return lang === 'bn'
        ? 'ডিল নিষ্ক্রিয় (deal.enabled = false)'
        : 'Deal disabled (deal.enabled = false)';
    }
    return lang === 'bn' ? 'নিষ্ক্রিয় ডিল' : 'Inactive deal';
  }

  const eligibility = getDealEligibility(product, qualifyingAmount, nowMs);
  if (eligibility.eligibleToAdd) {
    return lang === 'bn'
      ? `আনলকড (সর্বোচ্চ ${eligibility.maxAllowedQty}টি যোগ করা যাবে)`
      : `Unlocked (max ${eligibility.maxAllowedQty} per order)`;
  }
  switch (eligibility.reason) {
    case 'disabled':
      return lang === 'bn' ? 'নিষ্ক্রিয় (deal.enabled = false)' : 'Disabled (deal.enabled = false)';
    case 'not_started':
      return lang === 'bn' ? 'ডিল এখনও শুরু হয়নি (startsAt ভবিষ্যতে)' : 'Not started yet (startsAt in future)';
    case 'expired':
      return lang === 'bn' ? 'ডিলের মেয়াদ শেষ (endsAt অতীতে)' : 'Expired (endsAt in past)';
    case 'out_of_stock':
      return lang === 'bn' ? 'স্টক বা ডিল লিমিট শেষ (stock / stockLimit = 0)' : 'Out of stock / stockLimit = 0';
    case 'locked':
      return lang === 'bn'
        ? `কার্ট সীমা পূরণ হয়নি — আরও ₹${Math.ceil(eligibility.remainingToUnlock)} প্রয়োজন (ন্যূনতম ₹${eligibility.minCartValue})`
        : `Below threshold — need ₹${Math.ceil(eligibility.remainingToUnlock)} more (min ₹${eligibility.minCartValue})`;
    default:
      return lang === 'bn' ? 'অজানা কারণ' : 'Unknown reason';
  }
}
