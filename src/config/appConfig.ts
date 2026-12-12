import type { Category, StoreSettings } from '../types';

export interface AppBuildInfo {
  version: string;
  timestamp: string;
  mode: string;
  baseUrl: string;
}

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

export interface FirebaseConfigStatus {
  ok: boolean;
  config: FirebaseEnvConfig | null;
  projectId: string;
  authDomain: string;
  databaseId: string;
  missingKeys: string[];
  presentKeys: string[];
  errorMessage: string | null;
}

function readEnvString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function getViteEnv(): Record<string, unknown> {
  try {
    return (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};
  } catch {
    return {};
  }
}

export const APP_BUILD_INFO: AppBuildInfo = (() => {
  const env = getViteEnv();
  const definedVersion =
    typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : '';
  const definedTime =
    typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : '';

  return {
    version: definedVersion || readEnvString(env.VITE_BUILD_VERSION) || 'dev-local',
    timestamp: definedTime || 'local-runtime',
    mode: readEnvString(env.MODE) || 'development',
    baseUrl: readEnvString(env.BASE_URL) || './',
  };
})();

const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export function getFirebaseConfigStatus(): FirebaseConfigStatus {
  const env = getViteEnv();

  const rawMap: Record<(typeof REQUIRED_FIREBASE_ENV_KEYS)[number], string> = {
    VITE_FIREBASE_API_KEY: readEnvString(env.VITE_FIREBASE_API_KEY),
    VITE_FIREBASE_AUTH_DOMAIN: readEnvString(env.VITE_FIREBASE_AUTH_DOMAIN),
    VITE_FIREBASE_PROJECT_ID: readEnvString(env.VITE_FIREBASE_PROJECT_ID),
    VITE_FIREBASE_STORAGE_BUCKET: readEnvString(env.VITE_FIREBASE_STORAGE_BUCKET),
    VITE_FIREBASE_MESSAGING_SENDER_ID: readEnvString(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
    VITE_FIREBASE_APP_ID: readEnvString(env.VITE_FIREBASE_APP_ID),
  };

  const databaseId = readEnvString(env.VITE_FIREBASE_DATABASE_ID);
  const missingKeys: string[] = [];
  const presentKeys: string[] = [];

  for (const key of REQUIRED_FIREBASE_ENV_KEYS) {
    if (!rawMap[key] || rawMap[key].startsWith('YOUR_')) {
      missingKeys.push(key);
    } else {
      presentKeys.push(key);
    }
  }

  if (missingKeys.length > 0) {
    const errorMessage = `Missing required Firebase build configuration: ${missingKeys.join(', ')}`;
    return {
      ok: false,
      config: null,
      projectId: rawMap.VITE_FIREBASE_PROJECT_ID || '',
      authDomain: rawMap.VITE_FIREBASE_AUTH_DOMAIN || '',
      databaseId: databaseId || '(default)',
      missingKeys,
      presentKeys,
      errorMessage,
    };
  }

  return {
    ok: true,
    config: {
      apiKey: rawMap.VITE_FIREBASE_API_KEY,
      authDomain: rawMap.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: rawMap.VITE_FIREBASE_PROJECT_ID,
      storageBucket: rawMap.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: rawMap.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: rawMap.VITE_FIREBASE_APP_ID,
      databaseId: databaseId || undefined,
    },
    projectId: rawMap.VITE_FIREBASE_PROJECT_ID,
    authDomain: rawMap.VITE_FIREBASE_AUTH_DOMAIN,
    databaseId: databaseId || '(default)',
    missingKeys: [],
    presentKeys,
    errorMessage: null,
  };
}

export const FIREBASE_CONFIG_STATUS = getFirebaseConfigStatus();

/**
 * Single source of truth for store fallback defaults (used only when
 * Firestore settings/store is loading or explicitly flagged missing/error).
 * Any missing/error state is surfaced visibly in UI and Diagnostics.
 */
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'MangalMart (মঙ্গলমার্ট)',
  storeAddress: 'ধূপগুড়ি বাজার রোড, মূল মার্কেট কমপ্লেক্স, ধূপগুড়ি',
  storeMapsUrl: 'https://maps.google.com/?q=Dhupguri+Bazar',
  deliveryAreas: [
    'কাজিরহাট মোড়',
    'পারকুমলাই',
    'দিনকাটু মোড়',
    'ধূপগুড়ি বাজার',
    'স্টেশন পাড়া',
  ],
  allowedPinCodes: [],
  freeDeliveryMinOrder: 499,
  freeDeliveryMin: 499,
  deliveryCharge: 25,
  deliveryFee: 25,
  minOrderValue: 0,
  sameDayCutoffHour: 18,
  isClosed: false,
  openingHours: '',
  openHour: 7,
  closeHour: 21,
  allowNextDayWhenClosed: true,
  storePhone: '',
  storeWhatsApp: '',
  fssaiNumber: '',
  gstNumber: '',
  businessRegNo: '',
  aboutText: '',
  upiId: '',
  appsScriptUrl: '',
};

export const BASE_CATEGORY_DEFINITIONS: Omit<Category, 'image'>[] = [
  { id: 'cat-rice-dal', name: 'চাল ও ডাল', nameEn: 'Rice & Dal' },
  { id: 'cat-oil-spices', name: 'তেল ও মসলা', nameEn: 'Oil & Spices' },
  { id: 'cat-atta-flour', name: 'আটা ও ময়দা', nameEn: 'Atta & Flour' },
  { id: 'cat-tea-coffee', name: 'চা ও কফি', nameEn: 'Tea & Coffee' },
  { id: 'cat-biscuits-snacks', name: 'বিস্কুট ও স্ন্যাকস', nameEn: 'Biscuits & Snacks' },
  { id: 'cat-soap-detergent', name: 'সাবান ও ডিটারজেন্ট', nameEn: 'Soap & Detergent' },
  { id: 'cat-personal-care', name: 'পার্সোনাল কেয়ার', nameEn: 'Personal Care' },
  { id: 'cat-drinks-juice', name: 'পানীয় ও জুস', nameEn: 'Drinks & Juice' },
];
