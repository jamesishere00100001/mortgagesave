// node --test seo.test.mjs
// Checks the newer guide pages against the shared maths: the early repayment
// charge, the Bank of England rate benchmark, and every stamp-duty-on-<price>
// page's printed figures against property.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { earlyRepaymentCharge, allowance } from './tools.js';
import { benchmarkFor, compareRate, change, PRODUCTS } from './rates.js';
import { monthlyPayment } from './calc.js';
import { stampDuty, BUYER } from './property.js';

const here = new URL('.', import.meta.url);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('ERC: part repayment is charged only above the allowance', () => {
  const r = earlyRepaymentCharge({ balance: 200_000, repay: 30_000, ercPercent: 3, allowancePercent: 10, overpaidSoFar: 0 });
  assert.equal(r.fullRepayment, false);
  assert.equal(r.allowanceLeft, 20_000);
  assert.equal(r.chargeable, 10_000);
  assert.equal(r.charge, 300);
  // Same answer as the allowance tracker's charge on the excess.
  assert.equal(r.charge, allowance({ balance: 200_000, allowancePercent: 10, overpaidSoFar: 30_000, ercPercent: 3 }).ercOnOver);
});

test('ERC: overpayments earlier in the year use up the allowance', () => {
  const r = earlyRepaymentCharge({ balance: 200_000, repay: 10_000, ercPercent: 2, allowancePercent: 10, overpaidSoFar: 15_000 });
  assert.equal(r.allowanceLeft, 5_000);
  assert.equal(r.chargeable, 5_000);
  assert.equal(r.charge, 100);
});

test('ERC: already over the allowance, all of the new repayment is charged', () => {
  const r = earlyRepaymentCharge({ balance: 100_000, repay: 5_000, ercPercent: 4, allowancePercent: 10, overpaidSoFar: 12_000 });
  assert.equal(r.chargeable, 5_000);
  assert.equal(r.charge, 200);
});

test('ERC: within the allowance there is no charge', () => {
  const r = earlyRepaymentCharge({ balance: 200_000, repay: 15_000, ercPercent: 5, allowancePercent: 10, overpaidSoFar: 0 });
  assert.equal(r.charge, 0);
  assert.equal(r.repayWithoutCharge, 15_000);
});

test('ERC: repaying in full is charged on the whole balance, like compareEarlyExit', () => {
  const r = earlyRepaymentCharge({ balance: 200_000, repay: 200_000, ercPercent: 3, allowancePercent: 10, overpaidSoFar: 0 });
  assert.equal(r.fullRepayment, true);
  assert.equal(r.charge, 6_000);
});

test('rates: benchmark picks the fix length and the LTV band at or above', () => {
  assert.equal(benchmarkFor(2, 72).key, 'fix2_75');
  assert.equal(benchmarkFor(5, 60).key, 'fix5_60');
  assert.equal(benchmarkFor(5, 85).key, 'fix5_90'); // no 5-year 85% series
  assert.equal(benchmarkFor(3, 95).key, 'fix2_95');
  assert.equal(benchmarkFor(5, 99).key, 'fix5_95');
});

test('rates: comparison uses the app payment maths', () => {
  const r = compareRate({ balance: 200_000, years: 25, yourRate: 5.5, averageRate: 5.17, dealYears: 5 });
  assert.equal(r.yours, monthlyPayment(200_000, 5.5 / 100 / 12, 300));
  assert.equal(r.average, monthlyPayment(200_000, 5.17 / 100 / 12, 300));
  near(r.overDeal, (r.yours - r.average) * 60, 1e-9, 'over deal');
  assert.equal(r.verdict, 'above average');
  assert.equal(compareRate({ balance: 1e5, years: 20, yourRate: 5.2, averageRate: 5.17, dealYears: 2 }).verdict, 'about average');
});

test('rates: change in points', () => {
  assert.equal(change([4, 4.5, 5.25], 1), 0.75);
  assert.equal(change([4, 4.5, 5.25], 5), null);
});

test('rates.json matches the Bank of England CSV and has every product', () => {
  const json = JSON.parse(readFileSync(new URL('rates.json', here)));
  const csv = readFileSync(new URL('data/boe-quoted-rates.csv', here), 'utf8').trim().split('\n');
  const head = csv[0].split(',');
  const last = csv.at(-1).split(',');
  assert.equal(json.months.length, csv.length - 1);
  for (const p of PRODUCTS) {
    const s = json.series[p.key];
    assert.ok(s, p.key);
    assert.equal(s.at(-1), Number(last[head.indexOf(p.code)]), p.key);
  }
  const page = readFileSync(new URL('average-mortgage-rates/index.html', here), 'utf8');
  assert.ok(page.includes(`${json.series.fix2_75.at(-1).toFixed(2)}%`), 'page shows the latest 2-year 75% rate');
  assert.ok(page.includes('Open Government Licence v3.0'), 'page credits the licence');
});

test('every stamp-duty-on-<price> page prints the same figures as property.js', () => {
  const dirs = readdirSync(here).filter((d) => /^stamp-duty-on-\d+$/.test(d));
  assert.ok(dirs.length >= 20, `found ${dirs.length} pages`);
  for (const d of dirs) {
    const html = readFileSync(new URL(`${d}/index.html`, here), 'utf8');
    const m = html.match(/data-sdlt="(\d+)" data-mover="(\d+)" data-ftb="(\d+)" data-additional="(\d+)"/);
    assert.ok(m, d);
    const price = Number(m[1]);
    assert.equal(d, `stamp-duty-on-${price}`);
    assert.equal(Number(m[2]), stampDuty(price, BUYER.homeMover).total, `${d} mover`);
    assert.equal(Number(m[3]), stampDuty(price, BUYER.firstTimeBuyer).total, `${d} first-time buyer`);
    assert.equal(Number(m[4]), stampDuty(price, BUYER.additionalProperty).total, `${d} additional`);
    assert.ok(html.includes(`price: ${price},`), `${d} calculator starts at the page price`);
  }
});
