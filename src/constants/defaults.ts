import type { Category, StoreSettings } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_grocery_essentials_1797014829403.jpg';

export const CATEGORY_IMAGES = {
  riceDal: '/src/assets/images/cat_rice_dal_1797014828242.jpg',
  oilSpices: '/src/assets/images/cat_oil_spices_1797014829590.jpg',
  teaSnacks: '/src/assets/images/cat_tea_snacks_1797014828775.jpg',
  household: '/src/assets/images/cat_household_care_1797014829823.jpg',
};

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
  freeDeliveryMinOrder: 499,
  deliveryCharge: 25,
  sameDayCutoffHour: 18,
  appsScriptUrl: '',
};

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-rice-dal',
    name: 'চাল ও ডাল',
    nameEn: 'Rice & Dal',
    image: CATEGORY_IMAGES.riceDal,
  },
  {
    id: 'cat-oil-spices',
    name: 'তেল ও মসলা',
    nameEn: 'Oil & Spices',
    image: CATEGORY_IMAGES.oilSpices,
  },
  {
    id: 'cat-atta-flour',
    name: 'আটা ও ময়দা',
    nameEn: 'Atta & Flour',
  },
  {
    id: 'cat-tea-coffee',
    name: 'চা ও কফি',
    nameEn: 'Tea & Coffee',
    image: CATEGORY_IMAGES.teaSnacks,
  },
  {
    id: 'cat-biscuits-snacks',
    name: 'বিস্কুট ও স্ন্যাকস',
    nameEn: 'Biscuits & Snacks',
  },
  {
    id: 'cat-soap-detergent',
    name: 'সাবান ও ডিটারজেন্ট',
    nameEn: 'Soap & Detergent',
    image: CATEGORY_IMAGES.household,
  },
  {
    id: 'cat-personal-care',
    name: 'পার্সোনাল কেয়ার',
    nameEn: 'Personal Care',
  },
  {
    id: 'cat-drinks-juice',
    name: 'পানীয় ও জুস',
    nameEn: 'Drinks & Juice',
  },
];

export function getCategoryVisualMeta(categoryName: string): {
  image?: string;
  accentBg: string;
  accentText: string;
  symbol: string;
} {
  const normalized = categoryName.toLowerCase();

  if (normalized.includes('চাল') || normalized.includes('ডাল') || normalized.includes('rice') || normalized.includes('dal')) {
    return {
      image: CATEGORY_IMAGES.riceDal,
      accentBg: 'bg-amber-50',
      accentText: 'text-amber-800',
      symbol: 'grain',
    };
  }
  if (normalized.includes('তেল') || normalized.includes('মসলা') || normalized.includes('oil') || normalized.includes('spice')) {
    return {
      image: CATEGORY_IMAGES.oilSpices,
      accentBg: 'bg-orange-50',
      accentText: 'text-orange-800',
      symbol: 'oil',
    };
  }
  if (normalized.includes('আটা') || normalized.includes('ময়দা') || normalized.includes('atta') || normalized.includes('flour')) {
    return {
      accentBg: 'bg-yellow-50',
      accentText: 'text-yellow-800',
      symbol: 'wheat',
    };
  }
  if (normalized.includes('চা') || normalized.includes('কফি') || normalized.includes('tea') || normalized.includes('coffee')) {
    return {
      image: CATEGORY_IMAGES.teaSnacks,
      accentBg: 'bg-emerald-50',
      accentText: 'text-emerald-800',
      symbol: 'coffee',
    };
  }
  if (normalized.includes('বিস্কুট') || normalized.includes('স্ন্যাকস') || normalized.includes('biscuit') || normalized.includes('snack')) {
    return {
      accentBg: 'bg-rose-50',
      accentText: 'text-rose-800',
      symbol: 'cookie',
    };
  }
  if (normalized.includes('সাবান') || normalized.includes('ডিটারজেন্ট') || normalized.includes('soap') || normalized.includes('detergent')) {
    return {
      image: CATEGORY_IMAGES.household,
      accentBg: 'bg-sky-50',
      accentText: 'text-sky-800',
      symbol: 'sparkles',
    };
  }
  if (normalized.includes('পার্সোনাল') || normalized.includes('personal') || normalized.includes('care')) {
    return {
      accentBg: 'bg-teal-50',
      accentText: 'text-teal-800',
      symbol: 'heart',
    };
  }
  if (normalized.includes('পানীয়') || normalized.includes('জুস') || normalized.includes('drink') || normalized.includes('juice') || normalized.includes('beverage')) {
    return {
      accentBg: 'bg-cyan-50',
      accentText: 'text-cyan-800',
      symbol: 'cup',
    };
  }

  return {
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-700',
    symbol: 'package',
  };
}
