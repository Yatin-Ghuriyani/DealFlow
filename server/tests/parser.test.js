import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntakeRules } from '../services/parser.js';

describe('intake parser (rule-based)', () => {
  it('extracts Sharma Foods need, offer, location, certifications, budget, and spans', () => {
    const paragraph =
      'Sharma Foods, a snack maker in Bhopal, Madhya Pradesh, needs printed food-grade pouches: 20,000 units per month, delivery in Madhya Pradesh, FSSAI-compliant material, budget Rs 2.5-4 per unit. We also have spare production capacity of 8 tonnes per month to offer as contract manufacturing of namkeen.';

    const draft = parseIntakeRules(paragraph);
    assert.equal(draft.parsed_by, 'rules');
    assert.equal(draft.city.value, 'Bhopal');
    assert.equal(draft.state.value, 'Madhya Pradesh');

    assert.equal(draft.needs.length, 1);
    const need = draft.needs[0];
    assert.match(need.title.toLowerCase(), /pouch/);
    assert.equal(need.quantity_norm?.base_value, 20000);
    assert.equal(need.quantity_norm?.period, 'month');
    assert.equal(need.delivery_region, 'Madhya Pradesh');
    assert.ok(need.required_certifications.includes('FSSAI'));
    assert.deepEqual(need.budget_range, [2.5, 4]);
    assert.equal(need.budget_unit, 'per_unit');

    assert.equal(draft.offers.length, 1);
    const offer = draft.offers[0];
    assert.match(offer.title.toLowerCase(), /contract manufacturing|namkeen/);
    assert.equal(offer.monthly_capacity_norm?.base_value, 8000);
    assert.equal(offer.monthly_capacity_norm?.period, 'month');

    assert.ok(draft.spans.length >= 4);
  });

  it('recognises city-to-state inference and ISO9001 aliases', () => {
    const text = 'Based in Indore, looking for 5 tonnes per month of BOPP film, ISO9001 required.';
    const draft = parseIntakeRules(text);
    assert.equal(draft.city.value, 'Indore');
    assert.equal(draft.state.value, 'Madhya Pradesh');
    assert.equal(draft.needs.length, 1);
    assert.ok(draft.needs[0].required_certifications.includes('ISO 9001'));
  });
});
