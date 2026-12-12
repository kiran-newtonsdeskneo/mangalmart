import type { Timestamp } from 'firebase/firestore';

export type Language = 'bn' | 'en';

export type FulfillmentType = 'Home Delivery' | 'Store Pickup';

export type PolicyType = 'about' | 'privacy' | 'terms' | 'refund';

export type PageRoute =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'profile'
  | 'more'
  | 'policy';

export type FirestoreDateLike =
  | Timestamp
  | Date
  | { seconds: number; nanoseconds?: number; toDate?: () => Date }
  | string
  | number
  | null
  | undefined;

export interface ProductDeal {
  enabled: boolean;
  type: 'unlock_item';
  dealPrice: number;
  minCartValue: number;
  maxQtyPerOrder: number;
  startsAt?: FirestoreDateLike;
  endsAt?: FirestoreDateLike;
  stockLimit?: number;
}

export interface Product {
  id: string;
  name: string;
  nameBn?: string;
  nameEn?: string;
  brand?: string;
  keywords?: string | string[];
  category: string;
  variant: string;
  price: number;
  mrp: number;
  stock: number;
  barcode: string;
  isLoose: boolean;
  image: string;
  description: string;
  featured: boolean;
  deal?: ProductDeal;
}

export interface Category {
  id: string;
  name: string;
  nameEn?: string;
  image?: string;
}

export interface Coupon {
  code: string;
  title?: string;
  description?: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder?: number;
  maxDiscount?: number;
  active: boolean;
  expiresAt?: FirestoreDateLike;
  usageLimit?: number;
  usedCount?: number;
}

export interface StoreSettings {
  storeName: string;
  storeAddress: string;
  storeMapsUrl: string;
  deliveryAreas: string[];
  allowedPinCodes?: string[];
  freeDeliveryMinOrder: number;
  freeDeliveryMin: number;
  deliveryCharge: number;
  deliveryFee: number;
  minOrderValue: number;
  sameDayCutoffHour: number;
  isClosed?: boolean;
  openingHours?: string;
  openHour?: number;
  closeHour?: number;
  allowNextDayWhenClosed?: boolean;
  storePhone?: string;
  storeWhatsApp?: string;
  fssaiNumber?: string;
  gstNumber?: string;
  businessRegNo?: string;
  aboutText?: string;
  upiId?: string;
  appsScriptUrl?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  area: string;
  pinCode?: string;
  addressLine: string;
  landmark?: string;
  phone?: string;
  isDefault: boolean;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  addresses?: SavedAddress[];
  role: 'customer';
  language: Language;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface CartItem {
  id: string;
  name: string;
  nameBn?: string;
  nameEn?: string;
  category: string;
  variant: string;
  price: number;
  mrp: number;
  image: string;
  barcode: string;
  isLoose: boolean;
  qty: number;
  stock?: number;
  isDealItem?: boolean;
}

export interface OrderItem {
  id: string;
  name: string;
  variant: string;
  price: number;
  unitPrice?: number;
  mrp: number;
  qty: number;
  barcode: string;
  isLoose: boolean;
  isDealItem?: boolean;
  packStatus: 'pending' | 'packed' | 'out_of_stock' | string;
}

export interface OrderPricingSnapshot {
  itemsSubtotal: number;
  dealItemsTotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
}

export type OrderStatus =
  | 'Pending'
  | 'Packing'
  | 'Out for Delivery'
  | 'Ready for Pickup'
  | 'Delivered'
  | 'Cancelled'
  | string;

export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded' | string;

export interface Order {
  id: string;
  orderId: string;
  userId: string;
  customerName: string;
  phone: string;
  customerEmail: string;
  fulfillmentType: FulfillmentType;
  deliveryMode?: FulfillmentType;
  area: string;
  pinCode?: string;
  address: string;
  paymentMethod: string;
  paymentStatus?: PaymentStatus;
  items: OrderItem[];
  pricing?: OrderPricingSnapshot;
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  couponCode: string;
  totalAmount: number;
  status: OrderStatus;
  cancelReason?: string;
  cancelledBy?: 'customer' | 'store' | string;
  deliveryPin: string;
  assignedDeliveryUid: string;
  assignedDeliveryName: string;
  createdAt?: Timestamp | { seconds: number; nanoseconds?: number; toDate?: () => Date } | null;
  updatedAt?: Timestamp | { seconds: number; nanoseconds?: number; toDate?: () => Date } | null;
}

export interface ToastMessage {
  id: number;
  text: string;
  type?: 'success' | 'error' | 'info';
}
