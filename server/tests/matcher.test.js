import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateAllCompanies } from '../data/seed.js';
import { buildCorpusIdf, evaluateNeedOfferPair, matchCompany } from '../services/matcher.js';

const companies = generateAllCompanies();
const byId = new Map(companies.map((c) => [c.id, c]));
const idf = buildCorpusIdf(companies);

describe('matcher core logic (section 6.6)', () => {
  it('Sharma pouch need: Narmada Flexipack (c002) ranks #1, Coastal Pack (c003) excluded with 3 reasons, PolyFilm (c008) not a pouch match', () => {
    const sharma = byId.get('c001');
    const res = matchCompany(sharma, companies, {
      direction: 'need',
      itemId: sharma.needs[0].item_id,
      idf
    });

    assert.ok(res.matches.length >= 5, 'Should find at least 5 true-fit pouch suppliers');
    assert.equal(res.matches[0].company_id, 'c002', 'Narmada Flexipack must rank #1');

    const coastal = res.excluded.find((e) => e.company_id === 'c003');
    assert.ok(coastal, 'Coastal Pack must be in excluded list');
    assert.equal(coastal.excluded_reasons.length, 3, 'Coastal Pack must have exactly 3 exclusion reasons');
    const joined = coastal.excluded_reasons.join(' | ').toLowerCase();
    assert.match(joined, /fssai/);
    assert.match(joined, /50,000/);
    assert.match(joined, /madhya pradesh/);

    const polyInMatches = res.matches.find((m) => m.company_id === 'c008');
    assert.equal(polyInMatches, undefined, 'PolyFilm must NOT match Sharma pouch need');
  });

  it('Sharma spare capacity: Malwa Crunch (c004) is top buyer and shows "2 of your 8 tonnes"', () => {
    const sharma = byId.get('c001');
    const res = matchCompany(sharma, companies, {
      direction: 'offer',
      itemId: sharma.offers[0].item_id,
      idf
    });

    assert.ok(res.matches.length >= 3);
    const top = res.matches[0];
    assert.equal(top.company_id, 'c004');
    assert.match(top.capacity_share_note, /2 tonnes of your 8 tonnes/i);
  });

  it('Malwa Crunch offer to Deccan Distributors (c007) is EXCLUDED because Deccan requires FSSAI', () => {
    const malwa = byId.get('c004');
    const deccan = byId.get('c007');
    const pair = evaluateNeedOfferPair(deccan.needs[0], malwa.offers[0], deccan, malwa, idf);
    assert.equal(pair.eligible, false);
    assert.ok(pair.excluded_reasons.some((r) => /fssai/i.test(r)));
  });

  it('Narmada BOPP need: PolyFilm (c008) matches', () => {
    const narmada = byId.get('c002');
    const res = matchCompany(narmada, companies, {
      direction: 'need',
      itemId: narmada.needs[0].item_id,
      idf
    });
    const poly = res.matches.find((m) => m.company_id === 'c008');
    assert.ok(poly, 'PolyFilm must match Narmada BOPP need');
    assert.ok(poly.checks.every((c) => c.status !== 'fail'));
  });

  it('Vindhya fleet software need: RouteGrid (c006) matches via per-vehicle calculation with 0 reciprocity', () => {
    const vindhya = byId.get('c005');
    const res = matchCompany(vindhya, companies, {
      direction: 'need',
      itemId: vindhya.needs[0].item_id,
      idf
    });
    const routeGrid = res.matches.find((m) => m.company_id === 'c006');
    assert.ok(routeGrid, 'RouteGrid must match Vindhya fleet need');
    assert.equal(routeGrid.two_way_match, false);
    const rec = routeGrid.breakdown.find((b) => b.key === 'reciprocal_fit');
    assert.equal(rec.score, 0);
    const budgetCheck = routeGrid.checks.find((c) => c.gate === 'budget');
    assert.equal(budgetCheck.status, 'pass');
    assert.match(budgetCheck.detail, /80 vehicles/);
  });

  it('Constraint accuracy is 100% across all generated company need/offer queries', () => {
    let checked = 0;
    let passed = 0;
    for (const c of companies) {
      for (const n of c.needs || []) {
        const res = matchCompany(c, companies, { direction: 'need', itemId: n.item_id, idf });
        for (const m of res.matches) {
          checked++;
          const failed = m.checks.some((chk) => chk.status === 'fail');
          if (!failed && m.eligible) passed++;
        }
      }
    }
    assert.ok(checked > 50, 'Should evaluate at least 50 eligible matches');
    assert.equal(passed, checked, 'Every returned match must pass 100% of hard constraints');
  });
});
