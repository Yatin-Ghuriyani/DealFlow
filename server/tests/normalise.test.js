import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseHumanNumber,
  parseQuantity,
  parseMoneyRange,
  compareMinOrderToNeed,
  comparePriceToBudget,
  formatINR
} from '../services/normalise.js';

describe('normalise service', () => {
  it('parses human numbers and Indian suffixes', () => {
    assert.equal(parseHumanNumber('20k'), 20000);
    assert.equal(parseHumanNumber('20,000'), 20000);
    assert.equal(parseHumanNumber('1.5 lakh'), 150000);
    assert.equal(parseHumanNumber('2.6 crore'), 26000000);
  });

  it('normalises kg and tonnes to base kg', () => {
    const qTonnes = parseQuantity('2 tonnes per month');
    assert.equal(qTonnes.base_unit, 'kg');
    assert.equal(qTonnes.base_value, 2000);
    assert.equal(qTonnes.period, 'month');

    const qKg = parseQuantity('500 kg');
    assert.equal(qKg.base_unit, 'kg');
    assert.equal(qKg.base_value, 500);

    const cmpPass = compareMinOrderToNeed(qKg, qTonnes);
    assert.equal(cmpPass.status, 'pass');
  });

  it('parses Indian money formats and ranges', () => {
    const m1 = parseMoneyRange('Rs 2.5-4 per piece');
    assert.deepEqual(m1.range, [2.5, 4]);
    assert.equal(m1.unit, 'per_unit');

    const m2 = parseMoneyRange('INR 40,000 to 90,000 per month');
    assert.deepEqual(m2.range, [40000, 90000]);
    assert.equal(m2.unit, 'per_month');

    const m3 = parseMoneyRange('2-2.6 crore');
    assert.deepEqual(m3.range, [20000000, 26000000]);
    assert.equal(formatINR(48000), '₹48,000');
  });

  it('converts per-vehicle pricing against monthly fleet budget', () => {
    const res = comparePriceToBudget({
      priceRange: [600, 1100],
      priceUnit: 'per_vehicle_per_month',
      budgetRange: [40000, 90000],
      budgetUnit: 'per_month',
      needText: 'GPS tracking and route planning for 80 vehicles.'
    });
    assert.equal(res.status, 'pass');
    assert.match(res.detail, /80 vehicles/);
    assert.match(res.detail, /48,000/);
    assert.match(res.detail, /88,000/);
  });

  it('marks incomparable units as unverified instead of silent pass', () => {
    const moqUnits = parseQuantity('10000 units');
    const needTonnes = parseQuantity('5 tonnes per month');
    const cmp = compareMinOrderToNeed(moqUnits, needTonnes);
    assert.equal(cmp.status, 'unverified');
    assert.equal(cmp.verifiable, false);
    assert.match(cmp.detail.toLowerCase(), /could not verify/);
  });
});
