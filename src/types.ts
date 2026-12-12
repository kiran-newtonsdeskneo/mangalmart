import type { Timestamp } from 'firebase/firestore';

export type Language = 'bn' | 'en';

export type FulfillmentType = 'Home Delivery' | 'Store Pickup';

export type PageRoute =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'cart'
  | 'checkout'
  | 'orders';

export interface Product {
  id: string;
  name: string;
  nameEn?: string;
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
}

export interface Category {
  id: string;
  name: string;
  nameEn?: string;
  image?: string;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder?: number;
  maxDiscount?: number;
  active: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeAddress: string;
  storeMapsUrl: string;
  deliveryAreas: string[];
  freeDeliveryMinOrder: number;
  deliveryCharge: number;
  sameDayCutoffHour: number;
  appsScriptUrl?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'customer';
  language: Language;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface CartItem {
  id: string;
  name: string;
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
}

export interface OrderItem {
  id: string;
  name: string;
  variant: string;
  price: number;
  mrp: number;
  qty: number;
  barcode: string;
  isLoose: boolean;
  packStatus: 'pending' | 'packed' | 'out_of_stock' | string;
}

export type OrderStatus =
  | 'Pending'
  | 'Packing'
  | 'Out for Delivery'
  | 'Ready for Pickup'
  | 'Delivered'
  | 'Cancelled'
  | string;

export interface Order {
  id: string;
  orderId: string;
  userId: string;
  customerName: string;
  phone: string;
  customerEmail: string;
  fulfillmentType: FulfillmentType;
  area: string;
  address: string;
  paymentMethod: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  couponCode: string;
  totalAmount: number;
  status: OrderStatus;
  deliveryPin: string;
  assignedDeliveryUid: string;
  assignedDeliveryName: string;
  createdAt?: Timestamp | { seconds: number; nanoseconds: number } | null;
  updatedAt?: Timestamp | { seconds: number; nanoseconds: number } | null;
}

export interface ToastMessage {
  id: number;
  text: string;
  type?: 'success' | 'error' | 'info';
}
