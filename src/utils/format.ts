import type { Language } from '../types';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export function toLocalizedDigits(value: string | number, lang: Language): string {
  const str = String(value);
  if (lang !== 'bn') return str;
  return str.replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

export function formatNumber(value: number, lang: Language): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return toLocalizedDigits(safe, lang);
}

export function formatRupee(amount: number, lang: Language = 'bn'): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `₹${toLocalizedDigits(formatted, lang)}`;
}

export function formatPercent(pct: number, lang: Language = 'bn'): string {
  const safe = Math.max(0, Math.round(Number(pct) || 0));
  return `${toLocalizedDigits(safe, lang)}%`;
}

export function formatUnit(rawUnit: string | undefined, lang: Language): string {
  if (!rawUnit) return '';
  const trimmed = rawUnit.trim();
  if (!trimmed) return '';
  if (lang !== 'bn') return trimmed;

  const translated = trimmed
    .replace(/(\d+(?:\.\d+)?)\s*(kgs?|kilograms?)\b/gi, '$1 কেজি')
    .replace(/(\d+(?:\.\d+)?)\s*(gms?|grams?|g)\b/gi, '$1 গ্রাম')
    .replace(/(\d+(?:\.\d+)?)\s*(ml|millilitres?|milliliters?)\b/gi, '$1 মিলি')
    .replace(/(\d+(?:\.\d+)?)\s*(ltrs?|litres?|liters?|l)\b/gi, '$1 লিটার')
    .replace(/(\d+(?:\.\d+)?)\s*(pcs?|pieces?)\b/gi, '$1 পিস')
    .replace(/(\d+(?:\.\d+)?)\s*(pkts?|packs?|packets?)\b/gi, '$1 প্যাকেট')
    .replace(/\b(kgs?|kilograms?)\b/gi, 'কেজি')
    .replace(/\b(gms?|grams?)\b/gi, 'গ্রাম')
    .replace(/\b(ml|millilitres?|milliliters?)\b/gi, 'মিলি')
    .replace(/\b(ltrs?|litres?|liters?)\b/gi, 'লিটার')
    .replace(/\b(pcs?|pieces?)\b/gi, 'পিস')
    .replace(/\b(pkts?|packs?|packets?)\b/gi, 'প্যাকেট');

  return toLocalizedDigits(translated, 'bn');
}

export function formatTimeOfDay(
  hour24: number,
  minute: number = 0,
  lang: Language = 'bn'
): string {
  const safeHour = ((Math.floor(Number(hour24)) % 24) + 24) % 24;
  const safeMin = Math.max(0, Math.min(59, Math.floor(Number(minute) || 0)));
  const hour12 = safeHour % 12 === 0 ? 12 : safeHour % 12;

  if (lang === 'en') {
    const period = safeHour >= 12 ? 'PM' : 'AM';
    const minStr = safeMin > 0 ? `:${String(safeMin).padStart(2, '0')}` : '';
    return `${hour12}${minStr} ${period}`;
  }

  let periodBn = 'সকাল';
  if (safeHour >= 12 && safeHour < 16) periodBn = 'দুপুর';
  else if (safeHour >= 16 && safeHour < 18) periodBn = 'বিকেল';
  else if (safeHour >= 18 && safeHour < 20) periodBn = 'সন্ধ্যা';
  else if (safeHour >= 20 || safeHour < 5) periodBn = 'রাত';

  const minPart = safeMin > 0 ? `:${toLocalizedDigits(String(safeMin).padStart(2, '0'), 'bn')}` : '';
  return `${periodBn} ${toLocalizedDigits(hour12, 'bn')}${minPart}টা`;
}

export function formatOrderTimestamp(
  ts: { seconds?: number; toDate?: () => Date } | null | undefined,
  lang: Language
): string {
  if (!ts) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  const date =
    typeof ts.toDate === 'function'
      ? ts.toDate()
      : typeof ts.seconds === 'number'
        ? new Date(ts.seconds * 1000)
        : null;
  if (!date) return '';
  const formatted = date.toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return toLocalizedDigits(formatted, lang);
}
