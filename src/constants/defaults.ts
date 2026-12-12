import {
  BASE_CATEGORY_DEFINITIONS,
  DEFAULT_STORE_SETTINGS,
} from '../config/appConfig';
import type { Category } from '../types';
import heroBannerImg from '../assets/images/hero_grocery_essentials_1797014829403.jpg';
import catRiceDalImg from '../assets/images/cat_rice_dal_1797014828242.jpg';
import catOilSpicesImg from '../assets/images/cat_oil_spices_1797014829590.jpg';
import catTeaSnacksImg from '../assets/images/cat_tea_snacks_1797014828775.jpg';
import catHouseholdImg from '../assets/images/cat_household_care_1797014829823.jpg';

export { DEFAULT_STORE_SETTINGS };

export const HERO_BANNER_IMAGE = heroBannerImg;

export const CATEGORY_IMAGES = {
  riceDal: catRiceDalImg,
  oilSpices: catOilSpicesImg,
  teaSnacks: catTeaSnacksImg,
  household: catHouseholdImg,
};

const CATEGORY_IMAGE_BY_ID: Record<string, string> = {
  'cat-rice-dal': CATEGORY_IMAGES.riceDal,
  'cat-oil-spices': CATEGORY_IMAGES.oilSpices,
  'cat-tea-coffee': CATEGORY_IMAGES.teaSnacks,
  'cat-soap-detergent': CATEGORY_IMAGES.household,
};

export const DEFAULT_CATEGORIES: Category[] = BASE_CATEGORY_DEFINITIONS.map((cat) => ({
  ...cat,
  image: CATEGORY_IMAGE_BY_ID[cat.id],
}));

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
