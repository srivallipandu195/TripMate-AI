import type { CurrencyCode } from '../types/travel.ts';

export const CURRENCIES: Array<{ code: CurrencyCode; name: string; symbol: string }> = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
];

export const FALLBACK_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 84.5,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  SGD: 1.34,
  JPY: 153.2,
  AUD: 1.54,
  CAD: 1.4,
};

export function convertFromUsd(
  amountUsd: number,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>,
): number {
  const rate = rates[currency] ?? FALLBACK_USD_RATES[currency] ?? 1;
  return amountUsd * rate;
}

export function formatMoney(
  amountUsd: number,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>,
): string {
  const converted = convertFromUsd(amountUsd, currency, rates);
  const meta = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[1];
  const digits = currency === 'JPY' || currency === 'INR' ? 0 : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(converted);
  } catch {
    return `${meta.symbol}${Math.round(converted).toLocaleString('en-US')}`;
  }
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  return CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';
}
