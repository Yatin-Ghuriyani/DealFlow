import { z } from 'zod';
import { config } from '../config.js';
import {
  TAXONOMY,
  INDIAN_STATES,
  STATE_ALIASES,
  CITY_TO_STATE,
  normaliseRegionName
} from '../data/taxonomy.js';
import { CERT_ALIASES, normaliseCertification } from '../data/synonyms.js';
import {
  parseQuantity,
  parseMoneyRange,
  formatQuantityDisplay
} from './normalise.js';

const LlmExtractionSchema = z.object({
  company_name: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  industry: z.string().optional(),
  certifications: z.array(z.string()).optional(),
  needs: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        quantity: z.string().optional(),
        budget_text: z.string().optional(),
        required_certifications: z.array(z.string()).optional(),
        delivery_region: z.string().optional()
      })
    )
    .optional(),
  offers: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        monthly_capacity: z.string().optional(),
        min_order: z.string().optional(),
        price_text: z.string().optional(),
        regions_served: z.array(z.string()).optional()
      })
    )
    .optional()
});

const NEED_CUES = [
  'needs', 'need', 'looking for', 'require', 'requires', 'required',
  'seeking', 'want to buy', 'wants to buy', 'procure', 'sourcing', 'looking to buy'
];

const OFFER_CUES = [
  'spare capacity', 'spare production capacity', 'wants to sell', 'want to sell',
  'sell as', 'to offer', 'offer', 'offers', 'offering', 'can supply', 'we supply',
  'we make', 'we manufacture', 'manufacturer of', 'we produce', 'we provide',
  'available capacity', 'we distribute', 'daily routes', 'priced per', 'we run'
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toTitleCase(str) {
  return str.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function detectCategory(text) {
  const lower = (text || '').toLowerCase();
  let best = { id: 'general_b2b', label: 'General B2B', industry: 'Manufacturing', hits: 0 };
  for (const cat of TAXONOMY) {
    let hits = 0;
    for (const term of cat.terms) {
      if (lower.includes(term.toLowerCase())) {
        hits += term.includes(' ') ? 2 : 1;
      }
    }
    if (hits > best.hits) {
      best = { id: cat.id, label: cat.label, industry: cat.industry, hits };
    }
  }
  return best;
}

function findLocationInText(text) {
  const lower = text.toLowerCase();
  let cityMatch = null;
  let stateMatch = null;

  const cities = Object.keys(CITY_TO_STATE).sort((a, b) => b.length - a.length);
  for (const city of cities) {
    const re = new RegExp(`\\b${escapeRegex(city)}\\b`, 'i');
    const m = text.match(re);
    if (m) {
      cityMatch = {
        value: toTitleCase(city),
        state: CITY_TO_STATE[city],
        start: m.index,
        end: m.index + m[0].length,
        raw: m[0]
      };
      break;
    }
  }

  const stateNames = [...INDIAN_STATES].sort((a, b) => b.length - a.length);
  for (const st of stateNames) {
    const re = new RegExp(`\\b${escapeRegex(st)}\\b`, 'i');
    const m = text.match(re);
    if (m) {
      stateMatch = {
        value: st,
        start: m.index,
        end: m.index + m[0].length,
        raw: m[0]
      };
      break;
    }
  }

  if (!stateMatch) {
    const aliases = Object.keys(STATE_ALIASES).sort((a, b) => b.length - a.length);
    for (const alias of aliases) {
      if (alias === 'pan india' || alias === 'all india' || alias === 'nationwide' || alias === 'across india') continue;
      // Avoid matching short 2-letter acronyms unless uppercase in original text
      const isShort = alias.replace(/\./g, '').length <= 2;
      const re = isShort
        ? new RegExp(`\\b${escapeRegex(alias.toUpperCase())}\\b`)
        : new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
      const m = text.match(re);
      if (m) {
        stateMatch = {
          value: STATE_ALIASES[alias],
          start: m.index,
          end: m.index + m[0].length,
          raw: m[0]
        };
        break;
      }
    }
  }

  if (!stateMatch && cityMatch) {
    stateMatch = {
      value: cityMatch.state,
      start: cityMatch.start,
      end: cityMatch.end,
      raw: cityMatch.raw,
      inferredFromCity: true
    };
  }

  return { city: cityMatch, state: stateMatch, rawLower: lower };
}

function findRegionsInClause(clauseText, baseOffset) {
  const results = [];
  const seen = new Set();

  if (/\b(?:pan india|all india|nationwide|across india)\b/i.test(clauseText)) {
    const m = clauseText.match(/\b(?:pan india|all india|nationwide|across india)\b/i);
    results.push({
      value: 'Pan India',
      start: baseOffset + m.index,
      end: baseOffset + m.index + m[0].length,
      raw: m[0]
    });
    return results;
  }

  const stateNames = [...INDIAN_STATES].sort((a, b) => b.length - a.length);
  for (const st of stateNames) {
    const re = new RegExp(`\\b${escapeRegex(st)}\\b`, 'i');
    const m = clauseText.match(re);
    if (m && !seen.has(st)) {
      seen.add(st);
      results.push({
        value: st,
        start: baseOffset + m.index,
        end: baseOffset + m.index + m[0].length,
        raw: m[0]
      });
    }
  }

  const aliases = Object.keys(STATE_ALIASES).sort((a, b) => b.length - a.length);
  for (const alias of aliases) {
    const canonical = STATE_ALIASES[alias];
    if (canonical === 'Pan India' || seen.has(canonical)) continue;
    const isShort = alias.replace(/\./g, '').length <= 2;
    const re = isShort
      ? new RegExp(`\\b${escapeRegex(alias.toUpperCase())}\\b`)
      : new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
    const m = clauseText.match(re);
    if (m) {
      seen.add(canonical);
      results.push({
        value: canonical,
        start: baseOffset + m.index,
        end: baseOffset + m.index + m[0].length,
        raw: m[0]
      });
    }
  }

  // Also check cities if no explicit state was matched in clause
  if (results.length === 0) {
    const cities = Object.keys(CITY_TO_STATE).sort((a, b) => b.length - a.length);
    for (const city of cities) {
      const re = new RegExp(`\\b${escapeRegex(city)}\\b`, 'i');
      const m = clauseText.match(re);
      if (m) {
        const st = CITY_TO_STATE[city];
        if (!seen.has(st)) {
          seen.add(st);
          results.push({
            value: st,
            start: baseOffset + m.index,
            end: baseOffset + m.index + m[0].length,
            raw: m[0]
          });
        }
      }
    }
  }

  return results;
}

function findCertificationsInText(text, baseOffset = 0) {
  const hits = [];
  const seen = new Set();
  const keys = Object.keys(CERT_ALIASES).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    // Skip generic food-safe/food-grade unless explicitly cert or FSSAI context — wait: "FSSAI-compliant" or "food-safe"
    // Actually in Sharma paragraph: "FSSAI-compliant material" explicitly contains "FSSAI"!
    if (key === 'food-safe' || key === 'food-grade' || key === 'food contact') continue;
    const re = new RegExp(`\\b${escapeRegex(key)}\\b`, 'i');
    const m = text.match(re);
    if (m) {
      const norm = normaliseCertification(key);
      if (!seen.has(norm)) {
        seen.add(norm);
        hits.push({
          value: norm,
          start: baseOffset + m.index,
          end: baseOffset + m.index + m[0].length,
          raw: m[0]
        });
      }
    }
  }
  return hits;
}

function splitClausesWithOffsets(text) {
  // Split on sentence boundaries ('. ' followed by uppercase or end, ';', newlines, or ' also ')
  const clauses = [];
  const boundaries = [];
  const sepRe = /(?:[;\n]+|\.\s+(?=[A-Z0-9])|\.\s*$)/g;
  let last = 0;
  let m;
  while ((m = sepRe.exec(text)) !== null) {
    if (m.index > last) {
      boundaries.push({ start: last, end: m.index });
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    boundaries.push({ start: last, end: text.length });
  }

  // Further split single long sentences if they contain both a need and an offer separated by ", and we also " / "; we also "
  for (const b of boundaries) {
    const chunk = text.slice(b.start, b.end);
    const subMatch = chunk.match(/\b(?:and\s+we\s+also|we\s+also\s+(?:have|offer|need)|it\s+also\s+(?:has|needs))\b/i);
    if (subMatch && subMatch.index > 15) {
      clauses.push({
        text: chunk.slice(0, subMatch.index).trim(),
        start: b.start,
        end: b.start + subMatch.index
      });
      clauses.push({
        text: chunk.slice(subMatch.index).trim(),
        start: b.start + subMatch.index,
        end: b.end
      });
    } else {
      const trimmed = chunk.trim();
      if (trimmed) {
        const leadSpaces = chunk.length - chunk.trimStart().length;
        clauses.push({
          text: trimmed,
          start: b.start + leadSpaces,
          end: b.start + leadSpaces + trimmed.length
        });
      }
    }
  }
  return clauses;
}

function classifyClause(clauseText) {
  const lower = clauseText.toLowerCase();
  let offerScore = 0;
  let needScore = 0;

  for (const cue of OFFER_CUES) {
    if (lower.includes(cue)) {
      offerScore += cue.includes(' ') ? 2 : 1;
    }
  }
  for (const cue of NEED_CUES) {
    if (lower.includes(cue)) {
      needScore += cue.includes(' ') ? 2 : 1;
    }
  }

  // Disambiguate "wants to sell as contract manufacturing" -> OFFER
  if (/wants?\s+to\s+sell|spare\s+(?:production\s+)?capacity|contract\s+manufacturing\s+of/i.test(lower) && !/need\s+(?:a\s+|an\s+)?contract\s+manufactur/i.test(lower)) {
    offerScore += 3;
  }
  if (/need\s+(?:a\s+|an\s+)?(?:supplier|vendor|partner|manufacturer|unit|software|distributor)|looking\s+for/i.test(lower)) {
    needScore += 3;
  }

  if (offerScore === 0 && needScore === 0) return 'context';
  return offerScore > needScore ? 'offer' : 'need';
}

function extractQuantityMatch(clauseText, baseOffset) {
  // Prefer explicit quantity with units/period, excluding budget/Rs amounts
  const cleaned = clauseText.replace(/(?:budget|price|cost|rate)\s*(?:of|:|is)?\s*(?:₹|rs\.?|inr)?\s*[\d,.\-–to\s]+(?:per\s+[a-z/]+)?/gi, ' ');
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|lac|crore|crores)?\s*(units?|pieces?|pcs|pouches?|pouch|boxes?|cartons?|kg|kgs|tonnes?|tons?|mt|vehicles?|trucks?|kw|mw|litres?|liters?|skus?)\b(?:\s*(?:per|\/|a)\s*(month|mo|week|day|year))?/i;
  const m = cleaned.match(re);
  if (!m) return null;

  const origIdx = clauseText.toLowerCase().indexOf(m[0].toLowerCase());
  const parsed = parseQuantity(m[0]);
  if (!parsed) return null;

  return {
    parsed,
    raw: m[0],
    start: origIdx >= 0 ? baseOffset + origIdx : baseOffset,
    end: origIdx >= 0 ? baseOffset + origIdx + m[0].length : baseOffset + m[0].length
  };
}

function extractMinOrderMatch(clauseText, baseOffset) {
  const re = /(?:min(?:imum)?\s*order(?:\s*qty|\s*quantity)?|moq)\s*(?:of|is|:)?\s*(\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|lakh)?\s*(?:units?|pieces?|pcs|pouches?|kg|kgs|tonnes?|tons?|mt|boxes?|cartons?))/i;
  const m = clauseText.match(re);
  if (!m) return null;
  const parsed = parseQuantity(m[1]);
  if (!parsed) return null;
  return {
    parsed,
    raw: m[0],
    start: baseOffset + m.index,
    end: baseOffset + m.index + m[0].length
  };
}

function extractMoneyMatch(clauseText, baseOffset) {
  const re = /(?:budget|price|pricing|rate|cost|quoted|around|approx)?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|crore|crores|cr)?\s*(?:-|to|–|—)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|crore|crores|cr)?\s*(?:per\s*(?:vehicle\s*(?:per\s*|\/)?month|unit|piece|pc|pouch|kg|tonne|ton|month)|\/\s*(?:vehicle\s*\/\s*month|unit|piece|pc|pouch|kg|tonne|month|mo))?/i;
  const m = clauseText.match(re);
  if (m) {
    const parsed = parseMoneyRange(m[0]);
    if (parsed) {
      return {
        parsed,
        raw: m[0].trim(),
        start: baseOffset + m.index,
        end: baseOffset + m.index + m[0].length
      };
    }
  }
  const singleRe = /(?:budget|price|under|up to|upto)\s*(?:of|is|:)?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|crore|crores|cr)?(?:\s*(?:per\s*(?:unit|piece|month)|\/\s*(?:unit|month|mo)))?/i;
  const sm = clauseText.match(singleRe);
  if (sm) {
    const parsed = parseMoneyRange(sm[0]);
    if (parsed) {
      return {
        parsed,
        raw: sm[0].trim(),
        start: baseOffset + sm.index,
        end: baseOffset + sm.index + sm[0].length
      };
    }
  }
  return null;
}

function extractConciseTitle(clauseText, kind, cat) {
  let clean = clauseText
    .replace(/^(?:we\s+also\s+have|it\s+also\s+has|we\s+need|needs?|looking\s+for|seeking|require|we\s+offer|offers?|have|we\s+make)\s+/i, '')
    .replace(/^(?:a\s+supplier\s+of|supplier\s+of|to\s+sell\s+as|as)\s+/i, '')
    .trim();

  // Specific high-clarity MSME patterns
  if (/printed.*pouch|food[-\s]*(?:grade|safe).*pouch/i.test(clauseText)) {
    return 'Printed food-grade pouches';
  }
  if (/contract\s+manufactur.*namkeen|namkeen.*contract\s+manufactur|spare\s+(?:production\s+)?capacity.*namkeen|contract\s+manufactur.*snack/i.test(clauseText)) {
    return kind === 'offer' ? 'Contract manufacturing of namkeen and snacks' : 'Contract manufacturer for namkeen and snacks';
  }
  if (/bopp\s+film/i.test(clauseText)) {
    return kind === 'offer' ? 'BOPP and PET films' : 'BOPP film supplier';
  }
  if (/fleet\s+tracking|gps\s+tracking/i.test(clauseText)) {
    return kind === 'offer' ? 'Fleet tracking and route optimisation platform' : 'Fleet tracking software';
  }

  const head = clean.split(/[:.;,]/)[0].trim();
  if (head.length >= 6 && head.length <= 68) {
    return head.charAt(0).toUpperCase() + head.slice(1);
  }
  return cat.label;
}

function extractCompanyName(text) {
  const m1 = text.match(/^(?:we\s+are|this\s+is|company\s*:?\s*)?\s*([A-Z][A-Za-z0-9&\s]{2,40}?)(?:\s*,\s*(?:a|an|based|in|from)\b|\s+in\s+[A-Z]|\s+needs\b|\s+offers\b)/);
  if (m1) {
    const candidate = m1[1].trim();
    if (!/^(We|Our|They|The|Looking|Need|Need a|I am)$/i.test(candidate)) {
      return {
        value: candidate,
        start: m1.index + m1[0].indexOf(candidate),
        end: m1.index + m1[0].indexOf(candidate) + candidate.length
      };
    }
  }
  return null;
}

export function parseIntakeRules(text) {
  const rawText = String(text || '').trim();
  if (!rawText) {
    return {
      parsed_by: 'rules',
      company_name: { value: '', confidence: 0, span: null },
      city: { value: '', confidence: 0, span: null },
      state: { value: '', confidence: 0, span: null },
      industry: { value: '', confidence: 0, span: null },
      certifications: [],
      needs: [],
      offers: [],
      spans: []
    };
  }

  const spans = [];
  const nameHit = extractCompanyName(rawText);
  if (nameHit) {
    spans.push({
      field: 'company_name',
      label: 'Company',
      kind: 'company',
      value: nameHit.value,
      start: nameHit.start,
      end: nameHit.end,
      confidence: 0.85
    });
  }

  const loc = findLocationInText(rawText);
  if (loc.city) {
    spans.push({
      field: 'city',
      label: 'City',
      kind: 'location',
      value: loc.city.value,
      start: loc.city.start,
      end: loc.city.end,
      confidence: 0.95
    });
  }
  if (loc.state && !loc.state.inferredFromCity) {
    spans.push({
      field: 'state',
      label: 'State',
      kind: 'location',
      value: loc.state.value,
      start: loc.state.start,
      end: loc.state.end,
      confidence: 0.95
    });
  }

  const globalCat = detectCategory(rawText);
  const clauses = splitClausesWithOffsets(rawText);

  const needs = [];
  const offers = [];
  const heldCerts = new Set();

  for (const clause of clauses) {
    const kind = classifyClause(clause.text);
    const certs = findCertificationsInText(clause.text, clause.start);
    const regions = findRegionsInClause(clause.text, clause.start);
    const qtyHit = extractQuantityMatch(clause.text, clause.start);
    const moqHit = extractMinOrderMatch(clause.text, clause.start);
    const moneyHit = extractMoneyMatch(clause.text, clause.start);
    const cat = detectCategory(clause.text);

    if (kind === 'context') {
      for (const c of certs) {
        heldCerts.add(c.value);
        spans.push({
          field: 'certifications',
          label: 'Certification',
          kind: 'cert',
          value: c.value,
          start: c.start,
          end: c.end,
          confidence: 0.9
        });
      }
      continue;
    }

    if (kind === 'need') {
      const title = extractConciseTitle(clause.text, 'need', cat);
      const deliveryRegion = regions[0]?.value || loc.state?.value || '';

      if (qtyHit) {
        spans.push({
          field: 'need.quantity',
          label: 'Quantity',
          kind: 'need',
          value: formatQuantityDisplay(qtyHit.parsed),
          start: qtyHit.start,
          end: qtyHit.end,
          confidence: 0.92
        });
      }
      if (moneyHit) {
        spans.push({
          field: 'need.budget',
          label: 'Budget',
          kind: 'need',
          value: moneyHit.raw,
          start: moneyHit.start,
          end: moneyHit.end,
          confidence: 0.9
        });
      }
      for (const c of certs) {
        spans.push({
          field: 'need.certification',
          label: 'Required cert',
          kind: 'cert',
          value: c.value,
          start: c.start,
          end: c.end,
          confidence: 0.92
        });
      }
      for (const r of regions) {
        spans.push({
          field: 'need.region',
          label: 'Delivery region',
          kind: 'location',
          value: r.value,
          start: r.start,
          end: r.end,
          confidence: 0.9
        });
      }

      needs.push({
        item_id: `n_draft_${needs.length + 1}`,
        title,
        description: clause.text,
        category: cat.id,
        keywords: cat.id !== 'general_b2b' ? [cat.label] : [],
        quantity: qtyHit ? formatQuantityDisplay(qtyHit.parsed) : '',
        quantity_norm: qtyHit ? qtyHit.parsed : null,
        budget_range: moneyHit ? moneyHit.parsed.range : undefined,
        budget_unit: moneyHit ? moneyHit.parsed.unit : 'per_unit',
        required_certifications: certs.map((c) => c.value),
        delivery_region: deliveryRegion,
        confidence: {
          title: 0.85,
          quantity: qtyHit ? 0.92 : 0.25,
          budget: moneyHit ? 0.9 : 0.35,
          certifications: certs.length ? 0.92 : 0.5,
          delivery_region: deliveryRegion ? 0.9 : 0.3
        }
      });
    } else {
      const title = extractConciseTitle(clause.text, 'offer', cat);
      const regionsServed = regions.length
        ? regions.map((r) => r.value)
        : loc.state?.value
          ? [loc.state.value]
          : ['Pan India'];

      // Certifications mentioned in an offer clause usually represent what the supplier holds
      for (const c of certs) {
        heldCerts.add(c.value);
        spans.push({
          field: 'certifications',
          label: 'Certification',
          kind: 'cert',
          value: c.value,
          start: c.start,
          end: c.end,
          confidence: 0.9
        });
      }
      if (qtyHit) {
        spans.push({
          field: 'offer.capacity',
          label: 'Capacity',
          kind: 'offer',
          value: formatQuantityDisplay(qtyHit.parsed),
          start: qtyHit.start,
          end: qtyHit.end,
          confidence: 0.9
        });
      }
      if (moqHit) {
        spans.push({
          field: 'offer.min_order',
          label: 'Min order',
          kind: 'offer',
          value: formatQuantityDisplay(moqHit.parsed),
          start: moqHit.start,
          end: moqHit.end,
          confidence: 0.92
        });
      }
      if (moneyHit) {
        spans.push({
          field: 'offer.price',
          label: 'Price range',
          kind: 'offer',
          value: moneyHit.raw,
          start: moneyHit.start,
          end: moneyHit.end,
          confidence: 0.88
        });
      }
      for (const r of regions) {
        spans.push({
          field: 'offer.regions',
          label: 'Region served',
          kind: 'location',
          value: r.value,
          start: r.start,
          end: r.end,
          confidence: 0.9
        });
      }

      offers.push({
        item_id: `o_draft_${offers.length + 1}`,
        title,
        description: clause.text,
        category: cat.id,
        keywords: cat.id !== 'general_b2b' ? [cat.label] : [],
        monthly_capacity: qtyHit ? formatQuantityDisplay(qtyHit.parsed) : '',
        monthly_capacity_norm: qtyHit ? qtyHit.parsed : null,
        min_order: moqHit ? formatQuantityDisplay(moqHit.parsed) : '',
        min_order_norm: moqHit ? moqHit.parsed : null,
        price_range: moneyHit ? moneyHit.parsed.range : undefined,
        price_unit: moneyHit ? moneyHit.parsed.unit : 'per_unit',
        regions_served: regionsServed,
        confidence: {
          title: 0.85,
          monthly_capacity: qtyHit ? 0.9 : 0.35,
          min_order: moqHit ? 0.92 : 0.4,
          regions_served: regions.length ? 0.9 : 0.5
        }
      });
    }
  }

  // Deduplicate overlapping spans (keep earliest / highest confidence)
  const sortedSpans = [...spans].sort((a, b) => a.start - b.start || b.confidence - a.confidence);
  const nonOverlapping = [];
  for (const s of sortedSpans) {
    if (s.start < 0 || s.end <= s.start) continue;
    const prev = nonOverlapping[nonOverlapping.length - 1];
    if (!prev || s.start >= prev.end) {
      nonOverlapping.push(s);
    }
  }

  return {
    parsed_by: 'rules',
    company_name: {
      value: nameHit ? nameHit.value : '',
      confidence: nameHit ? 0.85 : 0.2,
      span: nameHit ? { start: nameHit.start, end: nameHit.end } : null
    },
    city: {
      value: loc.city ? loc.city.value : '',
      confidence: loc.city ? 0.95 : 0.15,
      span: loc.city ? { start: loc.city.start, end: loc.city.end } : null
    },
    state: {
      value: loc.state ? loc.state.value : '',
      confidence: loc.state ? (loc.state.inferredFromCity ? 0.85 : 0.95) : 0.15,
      span: loc.state ? { start: loc.state.start, end: loc.state.end } : null
    },
    industry: {
      value: globalCat.hits > 0 ? globalCat.industry : 'Food processing',
      confidence: globalCat.hits > 0 ? 0.82 : 0.4,
      span: null
    },
    certifications: [...heldCerts],
    needs,
    offers,
    spans: nonOverlapping
  };
}

async function callOptionalLlm(rawText) {
  if (!config.llmApiKey) return null;

  const systemPrompt =
    'Extract structured B2B MSME intake JSON from Indian business text. Return ONLY JSON matching: {company_name?, city?, state?, industry?, certifications?: string[], needs?: [{title, description?, quantity?, budget_text?, required_certifications?, delivery_region?}], offers?: [{title, description?, monthly_capacity?, min_order?, price_text?, regions_served?}]}.';

  try {
    if (config.llmProvider === 'anthropic') {
      const model = config.llmModel || 'claude-3-5-haiku-latest';
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': config.llmApiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model,
          max_tokens: 700,
          system: systemPrompt,
          messages: [{ role: 'user', content: rawText }]
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const content = data?.content?.[0]?.text || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      return LlmExtractionSchema.parse(JSON.parse(jsonMatch[0]));
    }

    const model = config.llmModel || 'gpt-4o-mini';
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.llmApiKey}`
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: rawText }
        ]
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content || '';
    return LlmExtractionSchema.parse(JSON.parse(content));
  } catch {
    // Silent fallback to rules on any LLM or network failure
    return null;
  }
}

export async function parseIntake(text, options = {}) {
  const ruleResult = parseIntakeRules(text);
  if (options.useLlm === false || !config.llmApiKey) {
    return ruleResult;
  }

  const llm = await callOptionalLlm(text);
  if (!llm) return ruleResult;

  // Merge LLM only for missing or low-confidence fields
  if (!ruleResult.company_name.value && llm.company_name) {
    ruleResult.company_name = { value: llm.company_name, confidence: 0.78, span: null };
  }
  if (!ruleResult.city.value && llm.city) {
    ruleResult.city = { value: llm.city, confidence: 0.78, span: null };
  }
  if (!ruleResult.state.value && llm.state) {
    ruleResult.state = { value: normaliseRegionName(llm.state), confidence: 0.78, span: null };
  }
  if (ruleResult.industry.confidence < 0.6 && llm.industry) {
    ruleResult.industry = { value: llm.industry, confidence: 0.75, span: null };
  }
  if (ruleResult.needs.length === 0 && Array.isArray(llm.needs) && llm.needs.length) {
    ruleResult.needs = llm.needs.map((n, idx) => {
      const q = n.quantity ? parseQuantity(n.quantity) : null;
      const m = n.budget_text ? parseMoneyRange(n.budget_text) : null;
      const cat = detectCategory(`${n.title} ${n.description || ''}`);
      return {
        item_id: `n_draft_${idx + 1}`,
        title: n.title,
        description: n.description || n.title,
        category: cat.id,
        keywords: [cat.label],
        quantity: q ? formatQuantityDisplay(q) : n.quantity || '',
        quantity_norm: q,
        budget_range: m ? m.range : undefined,
        budget_unit: m ? m.unit : 'per_unit',
        required_certifications: (n.required_certifications || []).map(normaliseCertification).filter(Boolean),
        delivery_region: normaliseRegionName(n.delivery_region || ruleResult.state.value || ''),
        confidence: { title: 0.78, quantity: q ? 0.78 : 0.3, budget: m ? 0.78 : 0.3, certifications: 0.75, delivery_region: 0.75 }
      };
    });
  }
  if (ruleResult.offers.length === 0 && Array.isArray(llm.offers) && llm.offers.length) {
    ruleResult.offers = llm.offers.map((o, idx) => {
      const cap = o.monthly_capacity ? parseQuantity(o.monthly_capacity) : null;
      const moq = o.min_order ? parseQuantity(o.min_order) : null;
      const m = o.price_text ? parseMoneyRange(o.price_text) : null;
      const cat = detectCategory(`${o.title} ${o.description || ''}`);
      return {
        item_id: `o_draft_${idx + 1}`,
        title: o.title,
        description: o.description || o.title,
        category: cat.id,
        keywords: [cat.label],
        monthly_capacity: cap ? formatQuantityDisplay(cap) : o.monthly_capacity || '',
        monthly_capacity_norm: cap,
        min_order: moq ? formatQuantityDisplay(moq) : o.min_order || '',
        min_order_norm: moq,
        price_range: m ? m.range : undefined,
        price_unit: m ? m.unit : 'per_unit',
        regions_served: (o.regions_served || []).map(normaliseRegionName).filter(Boolean),
        confidence: { title: 0.78, monthly_capacity: cap ? 0.78 : 0.3, min_order: moq ? 0.78 : 0.3, regions_served: 0.75 }
      };
    });
  }

  ruleResult.parsed_by = 'rules + LLM';
  return ruleResult;
}
