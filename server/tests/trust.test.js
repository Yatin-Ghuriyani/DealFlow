import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeTrustScore } from '../services/trust.js';

describe('trust service', () => {
  it('stays within 0-100 bounds and is deterministic', () => {
    const company = {
      name: 'Narmada Flexipack',
      industry: 'Packaging',
      city: 'Indore',
      state: 'Madhya Pradesh',
      employees: 120,
      years_active: 14,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [{ title: 'Pouches' }],
      needs: [{ title: 'BOPP' }],
      registration_verified: true,
      response_rate: 0.94,
      response_hours: 6
    };
    const t1 = computeTrustScore(company);
    const t2 = computeTrustScore(company);
    assert.deepEqual(t1, t2);
    assert.ok(t1.total >= 0 && t1.total <= 100);
    assert.equal(t1.breakdown.length, 5);
    assert.match(t1.disclaimer, /not a credit check/i);
  });

  it('handles sparse/new micro companies cleanly', () => {
    const t = computeTrustScore({ years_active: 0, certifications: [], registration_verified: false, response_rate: 0 });
    assert.ok(t.total >= 0 && t.total <= 100);
    assert.ok(t.dots >= 1 && t.dots <= 5);
  });
});
