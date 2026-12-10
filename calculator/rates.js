// Average UK mortgage rates from the Bank of England's quoted household interest
// rates (monthly, Moneyfacts data weighted by the Bank). rates.json is a static
// snapshot made by update_rates.py; there's no live feed. Payments use calc.js so
// they match the app to the penny.
import { monthlyPayment } from './calc.js';

/** Products in the snapshot, in display order. */
export const PRODUCTS = [
  { key: 'fix2_60', fix: 2, ltv: 60, code: 'IUMZICQ' },
  { key: 'fix2_75', fix: 2, ltv: 75, code: 'IUMBV34' },
  { key: 'fix2_85', fix: 2, ltv: 85, code: 'IUMZICR' },
  { key: 'fix2_90', fix: 2, ltv: 90, code: 'IUMB482' },
  { key: 'fix2_95', fix: 2, ltv: 95, code: 'IUM2WTL' },
  { key: 'fix5_60', fix: 5, ltv: 60, code: 'IUMZO27' },
  { key: 'fix5_75', fix: 5, ltv: 75, code: 'IUMBV42' },
  { key: 'fix5_90', fix: 5, ltv: 90, code: 'IUMZO28' },
  { key: 'fix5_95', fix: 5, ltv: 95, code: 'IUM5WTL' },
  { key: 'svr', fix: null, ltv: null, code: 'IUMTLMV' },
];

/** The benchmark product closest to a deal: same fix length, nearest LTV band at or above. */
export function benchmarkFor(fixYears, ltv) {
  const fix = fixYears >= 4 ? 5 : 2;
  const bands = PRODUCTS.filter((p) => p.fix === fix).map((p) => p.ltv);
  const band = bands.find((b) => ltv <= b + 1e-9) ?? bands.at(-1);
  return PRODUCTS.find((p) => p.fix === fix && p.ltv === band);
}

/**
 * Your rate against the average: monthly payment at each over the remaining term,
 * and the difference over the deal.
 * c: { balance, years, yourRate, averageRate, dealYears }
 */
export function compareRate(c) {
  const n = Math.round(c.years * 12);
  const yours = monthlyPayment(c.balance, c.yourRate / 100 / 12, n);
  const average = monthlyPayment(c.balance, c.averageRate / 100 / 12, n);
  const perMonth = yours - average;
  const dealMonths = Math.min(Math.round((c.dealYears || 0) * 12), n);
  return {
    yours,
    average,
    perMonth,
    overDeal: perMonth * dealMonths,
    rateGap: c.yourRate - c.averageRate,
    verdict: Math.abs(c.yourRate - c.averageRate) < 0.1 ? 'about average' : c.yourRate < c.averageRate ? 'below average' : 'above average',
  };
}

/** Change in percentage points between the latest month and `monthsBack` months before it. */
export function change(series, monthsBack) {
  const i = series.length - 1 - monthsBack;
  if (i < 0 || series[i] == null || series.at(-1) == null) return null;
  return Math.round((series.at(-1) - series[i]) * 100) / 100;
}
