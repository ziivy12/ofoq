import type { CurrencyCode, Language } from '../types/travel';

export const CURRENCY_RATES: Record<
  CurrencyCode,
  { rateFromSar: number; symbolAr: string; symbolEn: string; nameAr: string; nameEn: string; decimals: number }
> = {
  OMR: { rateFromSar: 0.10267, symbolAr: 'ر.ع', symbolEn: 'OMR', nameAr: 'ريال عماني', nameEn: 'Omani Rial', decimals: 0 },
  SAR: { rateFromSar: 1, symbolAr: 'ر.س', symbolEn: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', decimals: 0 },
  AED: { rateFromSar: 0.98, symbolAr: 'د.إ', symbolEn: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', decimals: 0 },
  KWD: { rateFromSar: 0.082, symbolAr: 'د.ك', symbolEn: 'KWD', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar', decimals: 0 },
  USD: { rateFromSar: 0.2666, symbolAr: '$', symbolEn: '$', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', decimals: 0 },
  EUR: { rateFromSar: 0.246, symbolAr: '€', symbolEn: '€', nameAr: 'يورو أوروبي', nameEn: 'Euro', decimals: 0 },
};

export function convertFromSar(amountSar: number, currency: CurrencyCode): number {
  const raw = amountSar * CURRENCY_RATES[currency].rateFromSar;
  if (currency === 'OMR' && raw < 30) {
    return Math.round(raw * 2) / 2;
  }
  return Math.round(raw);
}

export function formatMoney(
  amountSar: number,
  currency: CurrencyCode,
  lang: Language
): string {
  const val = convertFromSar(amountSar, currency);
  const formatted = Number.isInteger(val)
    ? val.toLocaleString('en-US')
    : val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const meta = CURRENCY_RATES[currency];
  if (currency === 'USD' || currency === 'EUR') {
    return `${meta.symbolEn}${formatted}`;
  }
  return lang === 'ar' ? `${formatted} ${meta.symbolAr}` : `${meta.symbolEn} ${formatted}`;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

export function formatDuration(minutes: number, lang: Language): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === 'ar') {
    if (m === 0) return `${h} س`;
    return `${h} س ${m} د`;
  }
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
