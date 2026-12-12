import {
  TAXONOMY,
  NEIGHBOURING_STATES,
  REGION_GROUPS,
  normaliseRegionName
} from '../data/taxonomy.js';
import { getCanonicalSynonymTokens, normaliseCertification } from '../data/synonyms.js';
import {
  parseQuantity,
  compareMinOrderToNeed,
  comparePriceToBudget,
  formatQuantityDisplay
} from './normalise.js';
import { computeTrustScore } from './trust.js';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'in', 'on', 'to', 'with', 'per', 'by',
  'is', 'are', 'we', 'our', 'need', 'needs', 'want', 'looking', 'require', 'requires',
  'across', 'all', 'under', 'month', 'monthly', 'units', 'unit', 'kg', 'tonnes', 'tonne',
  'regular', 'supply', 'company', 'new', 'at', 'least', 'add', 'range', 'only', 'using',
  'into', 'from', 'across', 'material', 'compliant', 'licensed', 'make', 'made'
]);

const TAXONOMY_MAP = new Map(TAXONOMY.map((t) => [t.id, t]));

let customEmbeddingProvider = null;

export function setEmbeddingProvider(fn) {
  customEmbeddingProvider = typeof fn === 'function' ? fn : null;
}

export function classifyItemCategory(item) {
  if (item?.category && TAXONOMY_MAP.has(item.category)) {
    return item.category;
  }
  const text = `${item?.title || ''} ${item?.description || ''} ${(item?.keywords || []).join(' ')}`.toLowerCase();
  let bestId = 'general_b2b';
  let bestScore = 0;

  for (const cat of TAXONOMY) {
    let score = 0;
    for (const term of cat.terms) {
      const t = term.toLowerCase();
      if (t.includes(' ')) {
        if (text.includes(t)) score += 3;
      } else {
        const re = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (re.test(text)) score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = cat.id;
    }
  }
  return bestId;
}

function tokenise(text) {
  const raw = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const stemmed = raw.map((w) => {
    if (w.endsWith('ches') || w.endsWith('shes')) return w.slice(0, -2);
    if (w.endsWith('s') && w.length > 4 && !w.endsWith('ss') && !w.endsWith('cs')) return w.slice(0, -1);
    return w;
  });
  return stemmed;
}

let cachedIdf = null;
let cachedIdfKey = '';

export function invalidateMatcherCache() {
  cachedIdf = null;
  cachedIdfKey = '';
}

export function buildCorpusIdf(companies) {
  const key = `${companies.length}:${companies[0]?.id || ''}:${companies[companies.length - 1]?.updated_at || ''}`;
  if (cachedIdf && cachedIdfKey === key) {
    return cachedIdf;
  }
  const docs = [];
  for (const c of companies) {
    for (const o of c.offers || []) {
      docs.push(new Set(tokenise(`${o.title} ${o.description} ${(o.keywords || []).join(' ')}`)));
    }
    for (const n of c.needs || []) {
      docs.push(new Set(tokenise(`${n.title} ${n.description} ${(n.keywords || []).join(' ')}`)));
    }
  }
  const df = new Map();
  for (const d of docs) {
    for (const tok of d) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
  }
  const nDocs = Math.max(1, docs.length);
  const idf = new Map();
  for (const [tok, count] of df.entries()) {
    idf.set(tok, Math.log((nDocs + 1) / (count + 1)) + 1);
  }
  cachedIdf = idf;
  cachedIdfKey = key;
  return idf;
}

function tfidfCosine(tokensA, tokensB, idf) {
  if (!tokensA.length || !tokensB.length) return { score: 0, sharedTerms: [] };
  const tfA = new Map();
  const tfB = new Map();
  for (const t of tokensA) tfA.set(t, (tfA.get(t) || 0) + 1);
  for (const t of tokensB) tfB.set(t, (tfB.get(t) || 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  const contributions = [];

  for (const [t, cA] of tfA.entries()) {
    const wA = cA * (idf?.get(t) || 1.5);
    normA += wA * wA;
    if (tfB.has(t)) {
      const wB = tfB.get(t) * (idf?.get(t) || 1.5);
      dot += wA * wB;
      contributions.push({ term: t, weight: wA * wB });
    }
  }
  for (const [t, cB] of tfB.entries()) {
    const wB = cB * (idf?.get(t) || 1.5);
    normB += wB * wB;
  }

  if (normA === 0 || normB === 0) return { score: 0, sharedTerms: [] };
  contributions.sort((a, b) => b.weight - a.weight);
  return {
    score: dot / (Math.sqrt(normA) * Math.sqrt(normB)),
    sharedTerms: contributions.slice(0, 5).map((c) => c.term)
  };
}

export function computeSemanticSimilarity(need, offer, idf) {
  const needText = `${need?.title || ''} ${need?.description || ''} ${(need?.keywords || []).join(' ')}`;
  const offerText = `${offer?.title || ''} ${offer?.description || ''} ${(offer?.keywords || []).join(' ')}`;

  const catNeed = classifyItemCategory(need);
  const catOffer = classifyItemCategory(offer);

  let catScore = 0;
  let catRelation = 'unrelated';
  if (catNeed !== 'general_b2b' && catNeed === catOffer) {
    catScore = 0.45;
    catRelation = 'exact_category';
  } else if (catNeed !== 'general_b2b' && catOffer !== 'general_b2b') {
    const metaA = TAXONOMY_MAP.get(catNeed);
    const metaB = TAXONOMY_MAP.get(catOffer);
    if (metaA?.related?.includes(catOffer) || metaB?.related?.includes(catNeed)) {
      catScore = 0.14;
      catRelation = 'related_category';
    }
  }

  const synA = new Set(getCanonicalSynonymTokens(needText));
  const synB = new Set(getCanonicalSynonymTokens(offerText));
  const sharedSyn = [...synA].filter((s) => synB.has(s));
  const unionSynSize = new Set([...synA, ...synB]).size;
  const synOverlap = unionSynSize > 0 ? sharedSyn.length / Math.min(Math.max(1, synA.size), Math.max(1, synB.size)) : 0;
  const synScore = Math.min(0.35, synOverlap * 0.35);

  const tokensA = tokenise(needText);
  const tokensB = tokenise(offerText);
  const tfidf = tfidfCosine(tokensA, tokensB, idf);
  const tfidfScore = Math.min(0.20, tfidf.score * 0.35);

  let total = Math.min(1, +(catScore + synScore + tfidfScore).toFixed(3));
  if (customEmbeddingProvider) {
    try {
      const emb = Number(customEmbeddingProvider(needText, offerText));
      if (Number.isFinite(emb)) {
        total = Math.min(1, Math.max(0, +(total * 0.65 + emb * 0.35).toFixed(3)));
      }
    } catch {
      // ignore pluggable embedding failure
    }
  }

  const terms = [
    ...sharedSyn.map((s) => s.replace(/^syn_/, '').replace(/_/g, ' ')),
    ...tfidf.sharedTerms
  ];
  const uniqueTerms = [...new Set(terms)].slice(0, 6);

  return {
    score: total,
    category_need: catNeed,
    category_offer: catOffer,
    category_relation: catRelation,
    terms: uniqueTerms
  };
}

function expandServedRegions(regions) {
  const expanded = new Set();
  for (const r of regions || []) {
    const norm = normaliseRegionName(r);
    if (!norm) continue;
    expanded.add(norm.toLowerCase());
    const grp = REGION_GROUPS[norm.toLowerCase()];
    if (grp) {
      for (const st of grp) expanded.add(st.toLowerCase());
    }
  }
  return expanded;
}

function checkRegionGate(needRegion, sellerRegions) {
  const target = normaliseRegionName(needRegion || '');
  if (!target) {
    return {
      gate: 'region',
      label: 'Delivery region',
      status: 'pass',
      detail: 'No delivery region restriction specified: pass'
    };
  }
  const servedList = Array.isArray(sellerRegions) && sellerRegions.length ? sellerRegions : [];
  const expanded = expandServedRegions(servedList);

  if (expanded.has('pan india')) {
    return {
      gate: 'region',
      label: 'Delivery region',
      status: 'pass',
      detail: `Serves Pan India (covers ${target}): pass`
    };
  }
  if (expanded.has(target.toLowerCase())) {
    return {
      gate: 'region',
      label: 'Delivery region',
      status: 'pass',
      detail: `Serves ${target} (${servedList.join(', ')}): pass`
    };
  }
  return {
    gate: 'region',
    label: 'Delivery region',
    status: 'fail',
    detail: `Does not serve ${target} (serves ${servedList.join(', ') || 'unspecified'}): fail`
  };
}

function checkCertificationsGate(requiredCerts, sellerCerts) {
  const req = (requiredCerts || []).map(normaliseCertification).filter(Boolean);
  if (!req.length) {
    return {
      gate: 'certifications',
      label: 'Certifications',
      status: 'pass',
      detail: 'No mandatory certification required: pass'
    };
  }
  const held = new Set((sellerCerts || []).map(normaliseCertification).filter(Boolean));
  const missing = req.filter((c) => !held.has(c));

  if (missing.length === 0) {
    return {
      gate: 'certifications',
      label: 'Certifications',
      status: 'pass',
      detail: `Holds required ${req.join(', ')}: pass`
    };
  }
  return {
    gate: 'certifications',
    label: 'Certifications',
    status: 'fail',
    detail: `Missing required ${missing.join(', ')} (holds: ${held.size ? [...held].join(', ') : 'none'}): fail`
  };
}

function computeProximity(companyA, companyB) {
  if (!companyA || !companyB) return { score: 0, detail: 'Location unavailable (0/10)' };
  const cityA = (companyA.city || '').trim().toLowerCase();
  const cityB = (companyB.city || '').trim().toLowerCase();
  const stateA = normaliseRegionName(companyA.state || '');
  const stateB = normaliseRegionName(companyB.state || '');

  if (cityA && cityB && cityA === cityB && stateA === stateB) {
    return { score: 10, detail: `Same city (${companyB.city}, ${stateB}): 10/10` };
  }
  if (stateA && stateB && stateA === stateB) {
    return { score: 7, detail: `Same state (${companyB.city} & ${companyA.city}, ${stateB}): 7/10` };
  }
  const neighbours = NEIGHBOURING_STATES[stateA] || [];
  if (neighbours.includes(stateB)) {
    return { score: 4, detail: `Neighbouring state (${stateB} next to ${stateA}): 4/10` };
  }
  return { score: 0, detail: `Different region (${companyB.city}, ${stateB}): 0/10` };
}

export function evaluateNeedOfferPair(need, offer, buyerCompany, sellerCompany, idf) {
  const sem = computeSemanticSimilarity(need, offer, idf);

  const regionCheck = checkRegionGate(need?.delivery_region, offer?.regions_served);
  const certCheck = checkCertificationsGate(need?.required_certifications, sellerCompany?.certifications);

  const minOrderNorm = offer?.min_order_norm || (offer?.min_order ? parseQuantity(offer.min_order) : null);
  const needQtyNorm = need?.quantity_norm || (need?.quantity ? parseQuantity(need.quantity) : null);
  const moqRes = compareMinOrderToNeed(minOrderNorm, needQtyNorm);
  const moqCheck = {
    gate: 'min_order',
    label: 'Minimum order & quantity',
    status: moqRes.status,
    detail: moqRes.detail
  };

  const budgetCheckRes = comparePriceToBudget({
    priceRange: offer?.price_range,
    priceUnit: offer?.price_unit || 'per_unit',
    budgetRange: need?.budget_range,
    budgetUnit: need?.budget_unit || 'per_unit',
    needText: `${need?.title || ''} ${need?.description || ''} ${need?.quantity || ''}`,
    needQty: needQtyNorm
  });
  const budgetCheck = {
    gate: 'budget',
    label: 'Budget & price overlap',
    status: budgetCheckRes.status,
    detail: budgetCheckRes.detail
  };

  const semPass = sem.score >= 0.30;
  const semanticCheck = {
    gate: 'semantic',
    label: 'Relevance threshold',
    status: semPass ? 'pass' : 'fail',
    detail: semPass
      ? `Relevance ${Math.round(sem.score * 100)}% >= 30% threshold${sem.terms.length ? ` (terms: ${sem.terms.join(', ')})` : ''}: pass`
      : `Relevance ${Math.round(sem.score * 100)}% < 30% threshold (not relevant to "${need?.title || 'need'}"): fail`
  };

  const checks = [regionCheck, certCheck, moqCheck, budgetCheck, semanticCheck];
  const excludedReasons = checks.filter((c) => c.status === 'fail').map((c) => c.detail);
  const eligible = excludedReasons.length === 0;

  return {
    eligible,
    excluded_reasons: excludedReasons,
    checks,
    semantic: sem,
    moqRes,
    budgetCheckRes,
    needQtyNorm,
    minOrderNorm
  };
}

function buildCapacityShareNote(offer, needQtyNorm) {
  const capNorm = offer?.monthly_capacity_norm || (offer?.monthly_capacity ? parseQuantity(offer.monthly_capacity) : null)
    || (offer?.description ? parseQuantity(offer.description.match(/capacity\s+of\s+[^.,;]+/i)?.[0]?.replace(/capacity\s+of\s+/i, '') || '') : null);

  if (capNorm && needQtyNorm && capNorm.base_unit === needQtyNorm.base_unit) {
    const needDisplay = formatQuantityDisplay(needQtyNorm).replace('/month', '');
    const capDisplay = formatQuantityDisplay(capNorm).replace('/month', '');
    return `${needDisplay} of your ${capDisplay}`;
  }
  return '';
}

export function matchCompany(sourceCompany, allCompanies, options = {}) {
  const direction = options.direction === 'offer' ? 'offer' : 'need';
  const itemId = options.itemId || '';
  const filters = options.filters || {};
  const idf = options.idf || buildCorpusIdf(allCompanies);

  const items = direction === 'need' ? sourceCompany.needs || [] : sourceCompany.offers || [];
  const activeItem = items.find((i) => i.item_id === itemId) || items[0] || null;

  if (!activeItem) {
    return {
      direction,
      active_item: null,
      matches: [],
      excluded: [],
      counts: { eligible: 0, excluded: 0, two_way: 0 }
    };
  }

  // Server-side filters before scoring
  const candidates = allCompanies.filter((other) => {
    if (other.id === sourceCompany.id) return false;
    if (filters.state && other.state.toLowerCase() !== filters.state.toLowerCase()) return false;
    if (filters.city && other.city.toLowerCase() !== filters.city.toLowerCase()) return false;
    if (filters.industry && other.industry.toLowerCase() !== filters.industry.toLowerCase()) return false;
    if (filters.size_band && other.size_band !== filters.size_band) return false;
    if (filters.verified_only === true || filters.verified_only === 'true') {
      if (!other.registration_verified) return false;
    }
    if (Array.isArray(filters.certifications) && filters.certifications.length > 0) {
      const held = new Set((other.certifications || []).map(normaliseCertification));
      for (const reqC of filters.certifications) {
        if (!held.has(normaliseCertification(reqC))) return false;
      }
    }
    if (filters.min_trust != null && Number(filters.min_trust) > 0) {
      const t = computeTrustScore(other);
      if (t.total < Number(filters.min_trust)) return false;
    }
    return true;
  });

  const matches = [];
  const excluded = [];

  for (const partner of candidates) {
    const partnerTrust = computeTrustScore(partner);
    const partnerItems = direction === 'need' ? partner.offers || [] : partner.needs || [];
    if (!partnerItems.length) continue;

    // Evaluate every candidate item on partner and pick best eligible (or closest near-miss if all excluded)
    let bestEligible = null;
    let bestExcluded = null;

    for (const pItem of partnerItems) {
      const pair =
        direction === 'need'
          ? evaluateNeedOfferPair(activeItem, pItem, sourceCompany, partner, idf)
          : evaluateNeedOfferPair(pItem, activeItem, partner, sourceCompany, idf);

      if (!pair.eligible) {
        // Near-miss ranking: prefer highest semantic score and fewest failed gates
        const penalty = pair.excluded_reasons.length;
        const candExcl = {
          company: partner,
          partner_item: pItem,
          trust: partnerTrust,
          pair,
          rankScore: pair.semantic.score * 100 - penalty * 12
        };
        if (!bestExcluded || candExcl.rankScore > bestExcluded.rankScore) {
          bestExcluded = candExcl;
        }
        continue;
      }

      // Optional budget filter on matches (when user filters by max budget)
      if (filters.max_budget != null && Number(filters.max_budget) > 0 && pItem.price_range?.length) {
        if (pItem.price_range[0] > Number(filters.max_budget)) continue;
      }

      // Compute 5-component score (0-100)
      const semanticFit = Math.round(pair.semantic.score * 40);

      let moqHeadroom = 7;
      if (pair.moqRes.status === 'pass' && pair.minOrderNorm && pair.needQtyNorm && pair.minOrderNorm.base_unit === pair.needQtyNorm.base_unit) {
        const ratio = pair.minOrderNorm.base_value / Math.max(1, pair.needQtyNorm.base_value);
        moqHeadroom = ratio <= 0.5 ? 10 : ratio <= 0.85 ? 8 : 7;
      } else if (pair.moqRes.status === 'unverified') {
        moqHeadroom = 5;
      }
      const priceOverlapPts = Math.round((pair.budgetCheckRes.overlapRatio || 0.7) * 10);
      const commercialFit = Math.min(20, moqHeadroom + priceOverlapPts);

      const trustPts = Math.round((partnerTrust.total / 100) * 15);
      const prox = computeProximity(sourceCompany, partner);

      // Check Reciprocal Fit (15 pts): does partner have a need satisfied by sourceCompany's offers (or vice versa)?
      let reciprocalFit = 0;
      let reciprocalDetail = 'No reverse complementary match found.';
      let reciprocalPairInfo = null;

      if (direction === 'need') {
        for (const pNeed of partner.needs || []) {
          for (const sOffer of sourceCompany.offers || []) {
            const rev = evaluateNeedOfferPair(pNeed, sOffer, partner, sourceCompany, idf);
            if (rev.eligible) {
              reciprocalFit = 15;
              reciprocalDetail = `${partner.name} needs "${pNeed.title}" which matches your offer "${sOffer.title}" (all hard gates pass).`;
              reciprocalPairInfo = { partner_need: pNeed.title, your_offer: sOffer.title };
              break;
            }
          }
          if (reciprocalFit > 0) break;
        }
      } else {
        for (const pOffer of partner.offers || []) {
          for (const sNeed of sourceCompany.needs || []) {
            const rev = evaluateNeedOfferPair(sNeed, pOffer, sourceCompany, partner, idf);
            if (rev.eligible) {
              reciprocalFit = 15;
              reciprocalDetail = `You also need "${sNeed.title}" which ${partner.name} offers as "${pOffer.title}" (all hard gates pass).`;
              reciprocalPairInfo = { your_need: sNeed.title, partner_offer: pOffer.title };
              break;
            }
          }
          if (reciprocalFit > 0) break;
        }
      }

      const totalScore = Math.min(100, semanticFit + commercialFit + trustPts + reciprocalFit + prox.score);
      const capacityShareNote =
        direction === 'offer' ? buildCapacityShareNote(activeItem, pair.needQtyNorm) : '';

      const breakdown = [
        {
          key: 'semantic_fit',
          label: 'Semantic fit',
          score: semanticFit,
          max: 40,
          reason: `${Math.round(pair.semantic.score * 100)}% relevance via ${pair.semantic.category_relation.replace('_', ' ')}${pair.semantic.terms.length ? ` (${pair.semantic.terms.join(', ')})` : ''}.`
        },
        {
          key: 'commercial_fit',
          label: 'Commercial fit',
          score: commercialFit,
          max: 20,
          reason: `${capacityShareNote ? `${capacityShareNote}. ` : ''}${pair.moqCheck?.detail || pair.checks[2].detail}; ${pair.checks[3].detail}.`
        },
        {
          key: 'trust',
          label: 'Trust score',
          score: trustPts,
          max: 15,
          reason: `${partner.name} trust ${partnerTrust.total}/100 (${partner.years_active} yrs active, ${partner.certifications?.length || 0} certifications).`
        },
        {
          key: 'reciprocal_fit',
          label: 'Reciprocal fit',
          score: reciprocalFit,
          max: 15,
          reason: reciprocalDetail
        },
        {
          key: 'proximity',
          label: 'Proximity',
          score: prox.score,
          max: 10,
          reason: prox.detail
        }
      ];

      const cand = {
        company_id: partner.id,
        company_name: partner.name,
        industry: partner.industry,
        city: partner.city,
        state: partner.state,
        size_band: partner.size_band,
        employees: partner.employees,
        years_active: partner.years_active,
        certifications: partner.certifications || [],
        registration_verified: Boolean(partner.registration_verified),
        direction,
        source_item: {
          item_id: activeItem.item_id,
          title: activeItem.title
        },
        matched_item: {
          item_id: pItem.item_id,
          title: pItem.title,
          description: pItem.description,
          min_order: pItem.min_order || '',
          quantity: pItem.quantity || '',
          price_range: pItem.price_range || null,
          price_unit: pItem.price_unit || null,
          budget_range: pItem.budget_range || null,
          budget_unit: pItem.budget_unit || null,
          regions_served: pItem.regions_served || [],
          delivery_region: pItem.delivery_region || '',
          required_certifications: pItem.required_certifications || []
        },
        eligible: true,
        score: totalScore,
        two_way_match: reciprocalFit > 0,
        reciprocal_detail: reciprocalFit > 0 ? reciprocalDetail : '',
        reciprocal_info: reciprocalPairInfo,
        capacity_share_note: capacityShareNote,
        breakdown,
        checks: pair.checks,
        semantic_terms: pair.semantic.terms,
        semantic_score: pair.semantic.score,
        trust: partnerTrust
      };

      if (!bestEligible || cand.score > bestEligible.score) {
        bestEligible = cand;
      }
    }

    if (bestEligible) {
      matches.push(bestEligible);
    } else if (bestExcluded) {
      excluded.push({
        company_id: partner.id,
        company_name: partner.name,
        industry: partner.industry,
        city: partner.city,
        state: partner.state,
        certifications: partner.certifications || [],
        matched_item: {
          item_id: bestExcluded.partner_item.item_id,
          title: bestExcluded.partner_item.title,
          description: bestExcluded.partner_item.description || '',
          min_order: bestExcluded.partner_item.min_order || '',
          quantity: bestExcluded.partner_item.quantity || '',
          price_range: bestExcluded.partner_item.price_range || null,
          price_unit: bestExcluded.partner_item.price_unit || null,
          budget_range: bestExcluded.partner_item.budget_range || null,
          budget_unit: bestExcluded.partner_item.budget_unit || null
        },
        eligible: false,
        excluded_reasons: bestExcluded.pair.excluded_reasons,
        checks: bestExcluded.pair.checks,
        semantic_score: bestExcluded.pair.semantic.score,
        semantic_terms: bestExcluded.pair.semantic.terms,
        trust: bestExcluded.trust
      });
    }
  }

  // Sort eligible: score desc, trust desc, name asc
  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.trust.total !== a.trust.total) return b.trust.total - a.trust.total;
    return a.company_name.localeCompare(b.company_name);
  });

  // Sort excluded: fewest failed gates (near-misses first), then semantic score desc
  excluded.sort((a, b) => {
    if (a.excluded_reasons.length !== b.excluded_reasons.length) {
      return a.excluded_reasons.length - b.excluded_reasons.length;
    }
    return b.semantic_score - a.semantic_score;
  });

  const twoWayCount = matches.filter((m) => m.two_way_match).length;

  return {
    direction,
    active_item: activeItem,
    matches,
    excluded,
    counts: {
      eligible: matches.length,
      excluded: excluded.length,
      two_way: twoWayCount
    }
  };
}
