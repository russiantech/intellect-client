/**
 * Locale- and currency-aware money formatting (Intl). Whole amounts show no decimals.
 * `setActiveCurrency` lets a page (e.g. a course) set the currency its nested price
 * components display by default; it is reset when the page unmounts.
 */
let active = 'NGN';
export const setActiveCurrency = (c?: string | null) => { active = (c || 'NGN').toUpperCase(); };

export function money(amount: number | string | null | undefined, currency?: string | null): string {
  const n = Number(amount || 0);
  const cur = (currency || active || 'NGN').toUpperCase();
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${cur} ${n.toLocaleString()}`;
  }
}

/** Best-guess billing currency for a visitor from their locale / timezone. */
export function guessCurrency(available: string[]): string {
  const ng = /-NG$/i.test(navigator.language || '') || Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Lagos';
  if (ng && available.includes('NGN')) return 'NGN';
  return available.includes('USD') && !ng ? 'USD' : available[0] || 'NGN';
}
