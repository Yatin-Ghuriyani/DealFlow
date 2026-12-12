// Normalisation utilities for Indian MSME numbers, units, currencies, and per-vehicle rates.
// Ensures comparable canonical base units and never silently passes incomparable quantities.

const NUMBER_MULTIPLIERS = {
  k: 1_000,
  thousand: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  l: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
  cr: 10_000_000,
  m: 1_000_000,
  million: 1_000_000
};

const UNIT_ALIASES = {
  // Weight -> base: kg
  kg: { unit: 'kg', factor: 1, dimension: 'mass' },
  kgs: { unit: 'kg', factor: 1, dimension: 'mass' },
  kilogram: { unit: 'kg', factor: 1, dimension: 'mass' },
  kilograms: { unit: 'kg', factor: 1, dimension: 'mass' },
  tonne: { unit: 'kg', factor: 1000, dimension: 'mass', displayUnit: 'tonnes' },
  tonnes: { unit: 'kg', factor: 1000, dimension: 'mass', displayUnit: 'tonnes' },
  ton: { unit: 'kg', factor: 1000, dimension: 'mass', displayUnit: 'tonnes' },
  tons: { unit: 'kg', factor: 1000, dimension: 'mass', displayUnit: 'tonnes' },
  mt: { unit: 'kg', factor: 1000, dimension: 'mass', displayUnit: 'tonnes' },
  quintal: { unit: 'kg', factor: 100, dimension: 'mass' },
  quintals: { unit: 'kg', factor: 100, dimension: 'mass' },
  g: { unit: 'kg', factor: 0.001, dimension: 'mass' },
  gm: { unit: 'kg', factor: 0.001, dimension: 'mass' },
  gram: { unit: 'kg', factor: 0.001, dimension: 'mass' },
  grams: { unit: 'kg', factor: 0.001, dimension: 'mass' },

  // Count -> base: units
  unit: { unit: 'units', factor: 1, dimension: 'count' },
  units: { unit: 'units', factor: 1, dimension: 'count' },
  piece: { unit: 'units', factor: 1, dimension: 'count' },
  pieces: { unit: 'units', factor: 1, dimension: 'count' },
  pcs: { unit: 'units', factor: 1, dimension: 'count' },
  pc: { unit: 'units', factor: 1, dimension: 'count' },
  pouch: { unit: 'units', factor: 1, dimension: 'count' },
  pouches: { unit: 'units', factor: 1, dimension: 'count' },
  box: { unit: 'units', factor: 1, dimension: 'count' },
  boxes: { unit: 'units', factor: 1, dimension: 'count' },
  carton: { unit: 'units', factor: 1, dimension: 'count' },
  cartons: { unit: 'units', factor: 1, dimension: 'count' },
  sku: { unit: 'units', factor: 1, dimension: 'count' },
  skus: { unit: 'units', factor: 1, dimension: 'count' },
  nos: { unit: 'units', factor: 1, dimension: 'count' },
  no: { unit: 'units', factor: 1, dimension: 'count' },
  orders: { unit: 'units', factor: 1, dimension: 'count' },
  order: { unit: 'units', factor: 1, dimension: 'count' },
  vehicles: { unit: 'vehicles', factor: 1, dimension: 'fleet' },
  vehicle: { unit: 'vehicles', factor: 1, dimension: 'fleet' },
  trucks: { unit: 'vehicles', factor: 1, dimension: 'fleet' },
  truck: { unit: 'vehicles', factor: 1, dimension: 'fleet' },

  // Power -> base: kw
  kw: { unit: 'kw', factor: 1, dimension: 'power' },
  mw: { unit: 'kw', factor: 1000, dimension: 'power' },

  // Volume -> base: litres
  litre: { unit: 'litres', factor: 1, dimension: 'volume' },
  litres: { unit: 'litres', factor: 1, dimension: 'volume' },
  liter: { unit: 'litres', factor: 1, dimension: 'volume' },
  liters: { unit: 'litres', factor: 1, dimension: 'volume' },
  l: { unit: 'litres', factor: 1, dimension: 'volume' },
  kl: { unit: 'litres', factor: 1000, dimension: 'volume' },

  // Length / Area
  metre: { unit: 'metres', factor: 1, dimension: 'length' },
  metres: { unit: 'metres', factor: 1, dimension: 'length' },
  meter: { unit: 'metres', factor: 1, dimension: 'length' },
  meters: { unit: 'metres', factor: 1, dimension: 'length' },
  sqft: { unit: 'sqft', factor: 1, dimension: 'area' }
};

export function parseHumanNumber(str) {
  if (typeof str === 'number' && Number.isFinite(str)) return str;
  if (!str || typeof str !== 'string') return null;

  const cleaned = str
    .replace(/₹|rs\.?|inr/gi, '')
    .replace(/,/g, '')
    .trim()
    .toLowerCase();

  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*([a-z]+)?$/);
  if (!match) return null;

  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;

  const suffix = match[2];
  if (!suffix) return base;

  const mult = NUMBER_MULTIPLIERS[suffix];
  return mult ? base * mult : base;
}

export function parseQuantity(input) {
  if (!input) return null;
  if (typeof input === 'object' && input.value != null) {
    const unitInfo = UNIT_ALIASES[(input.unit || '').toLowerCase()] || {
      unit: (input.unit || 'units').toLowerCase(),
      factor: 1,
      dimension: 'other'
    };
    const rawVal = Number(input.value);
    if (!Number.isFinite(rawVal)) return null;
    return {
      raw: input.raw || `${rawVal} ${input.unit || ''}`.trim(),
      value: rawVal,
      unit: (input.unit || unitInfo.unit).toLowerCase(),
      base_value: rawVal * unitInfo.factor,
      base_unit: unitInfo.unit,
      dimension: unitInfo.dimension,
      period: input.period || null
    };
  }

  const text = String(input).trim();
  if (!text) return null;

  // Match e.g. "20k units per month", "2 tonnes/month", "500 kg", "80 vehicles", "500 kW"
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|lac|lacs|crore|crores|cr|million)?\s*([a-zA-Z]+)?(?:\s*(?:per|\/|a)\s*(month|mo|week|day|year|annum))?/i;
  const m = text.match(re);
  if (!m) return null;

  const num = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;

  const multKey = m[2] ? m[2].toLowerCase() : '';
  const multiplier = multKey && NUMBER_MULTIPLIERS[multKey] ? NUMBER_MULTIPLIERS[multKey] : 1;
  const scaled = num * multiplier;

  let rawUnit = (m[3] || '').toLowerCase();
  if (!rawUnit && /pouch|pouches/i.test(text)) rawUnit = 'pouches';
  if (!rawUnit && /vehicle/i.test(text)) rawUnit = 'vehicles';

  let period = m[4] ? m[4].toLowerCase() : null;
  if (period === 'mo') period = 'month';
  if (!period && /monthly|per month|\/month|\/mo/i.test(text)) period = 'month';

  const unitInfo = UNIT_ALIASES[rawUnit] || {
    unit: rawUnit || 'units',
    factor: 1,
    dimension: rawUnit ? 'other' : 'count'
  };

  return {
    raw: text,
    value: scaled,
    unit: rawUnit || unitInfo.unit,
    base_value: scaled * unitInfo.factor,
    base_unit: unitInfo.unit,
    dimension: unitInfo.dimension,
    period
  };
}

export function extractVehicleCount(text) {
  if (!text) return null;
  const m = String(text).match(/(\d[\d,]*)\s*(?:vehicles|vehicle|trucks|truck|fleets)\b/i);
  if (!m) return null;
  const count = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(count) && count > 0 ? count : null;
}

export function parseMoneyRange(text) {
  if (!text) return null;
  const str = String(text).trim();

  // Detect unit type
  let unit = 'total';
  if (/per\s*vehicle\s*(?:per\s*|\/)?month|\/\s*vehicle\s*\/\s*month/i.test(str)) {
    unit = 'per_vehicle_per_month';
  } else if (/per\s*(?:unit|piece|pc|pouch|kg|tonne|ton|litre|box|carton)/i.test(str) || /\/\s*(?:unit|piece|pc|pouch|kg|tonne|ton)/i.test(str)) {
    if (/per\s*kg|\/\s*kg/i.test(str)) unit = 'per_kg';
    else if (/per\s*(?:tonne|ton|mt)|\/\s*(?:tonne|ton|mt)/i.test(str)) unit = 'per_tonne';
    else unit = 'per_unit';
  } else if (/per\s*month|\/\s*month|\/\s*mo|monthly/i.test(str)) {
    unit = 'per_month';
  }

  // Range: e.g. "Rs 2.5-4 per piece", "INR 40,000 to 90,000 per month", "2-2.6 crore", "15-25 lakh"
  const rangeRe = /(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|lacs|crore|crores|cr|m|million)?\s*(?:-|to|–|—)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|lacs|crore|crores|cr|m|million)?/i;
  const rm = str.match(rangeRe);
  if (rm) {
    const trailingMult = rm[4] ? NUMBER_MULTIPLIERS[rm[4].toLowerCase()] || 1 : 1;
    const leadingMult = rm[2] ? NUMBER_MULTIPLIERS[rm[2].toLowerCase()] || 1 : trailingMult;
    const min = Number(rm[1].replace(/,/g, '')) * leadingMult;
    const max = Number(rm[3].replace(/,/g, '')) * trailingMult;
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return {
        range: [Math.min(min, max), Math.max(min, max)],
        unit,
        raw: str
      };
    }
  }

  // Single number: "budget 50k", "under Rs 4 lakh", "up to 90,000/month"
  const singleRe = /(?:₹|rs\.?|inr|budget|under|upto|up to|max|around|approx)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|lacs|crore|crores|cr|m|million)?/i;
  const sm = str.match(singleRe);
  if (sm) {
    const mult = sm[2] ? NUMBER_MULTIPLIERS[sm[2].toLowerCase()] || 1 : 1;
    const val = Number(sm[1].replace(/,/g, '')) * mult;
    if (Number.isFinite(val) && val > 0) {
      const isCeiling = /under|upto|up to|max|below/i.test(str);
      return {
        range: isCeiling ? [0, val] : [val * 0.85, val * 1.15],
        unit,
        raw: str
      };
    }
  }

  return null;
}

export function formatINR(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const num = Number(value);
  const hasDecimal = Math.abs(num % 1) > 0.001 && num < 1000;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimal ? 1 : 0,
    maximumFractionDigits: hasDecimal ? 2 : 0
  });
}

export function formatQuantityDisplay(qty) {
  if (!qty) return 'Not specified';
  if (qty.base_unit === 'kg' && qty.base_value >= 1000) {
    const tonnes = +(qty.base_value / 1000).toFixed(2);
    return `${tonnes.toLocaleString('en-IN')} tonnes${qty.period ? `/${qty.period}` : ''}`;
  }
  const val = qty.value != null ? qty.value : qty.base_value;
  const unit = qty.unit || qty.base_unit || 'units';
  return `${Number(val).toLocaleString('en-IN')} ${unit}${qty.period ? `/${qty.period}` : ''}`;
}

export function compareMinOrderToNeed(offerMinOrder, needQty) {
  if (!offerMinOrder) {
    return {
      status: 'pass',
      verifiable: true,
      detail: 'No minimum order restriction listed: pass'
    };
  }
  if (!needQty) {
    return {
      status: 'unverified',
      verifiable: false,
      detail: `Minimum order ${formatQuantityDisplay(offerMinOrder)} vs your quantity not specified — could not verify`
    };
  }

  if (offerMinOrder.dimension !== needQty.dimension || offerMinOrder.base_unit !== needQty.base_unit) {
    return {
      status: 'unverified',
      verifiable: false,
      detail: `Could not verify quantity (${formatQuantityDisplay(offerMinOrder)} vs ${formatQuantityDisplay(needQty)} — incomparable units)`
    };
  }

  const minBase = offerMinOrder.base_value;
  const needBase = needQty.base_value;
  const minText = formatQuantityDisplay(offerMinOrder);
  const needText = formatQuantityDisplay(needQty);

  if (minBase <= needBase) {
    return {
      status: 'pass',
      verifiable: true,
      detail: `Minimum order ${minText} <= your ${needText}: pass`
    };
  }
  return {
    status: 'fail',
    verifiable: true,
    detail: `Minimum order ${minText} > your ${needText}: fail`
  };
}

export function comparePriceToBudget({ priceRange, priceUnit, budgetRange, budgetUnit, needText, needQty }) {
  if (!priceRange || priceRange.length < 2) {
    return {
      status: 'pass',
      verifiable: true,
      overlapRatio: 0.7,
      detail: 'Price not listed by supplier (passes budget gate; confirm quote directly)'
    };
  }
  if (!budgetRange || budgetRange.length < 2) {
    return {
      status: 'pass',
      verifiable: true,
      overlapRatio: 0.7,
      detail: `Supplier price ${formatINR(priceRange[0])}–${formatINR(priceRange[1])} (${priceUnit.replace(/_/g, ' ')}); no budget ceiling set`
    };
  }

  let effectivePrice = [...priceRange];
  let effectiveUnit = priceUnit || 'per_unit';
  let conversionNote = '';

  // Handle per-vehicle-per-month vs total monthly budget
  if (effectiveUnit === 'per_vehicle_per_month' && budgetUnit === 'per_month') {
    const vehicles = extractVehicleCount(needText) || (needQty?.base_unit === 'vehicles' ? needQty.base_value : null);
    if (!vehicles) {
      return {
        status: 'unverified',
        verifiable: false,
        overlapRatio: 0.5,
        detail: `Could not verify budget: offer priced ${formatINR(priceRange[0])}–${formatINR(priceRange[1])}/vehicle/month vs monthly budget ${formatINR(budgetRange[0])}–${formatINR(budgetRange[1])} (vehicle count missing)`
      };
    }
    effectivePrice = [priceRange[0] * vehicles, priceRange[1] * vehicles];
    effectiveUnit = 'per_month';
    conversionNote = `${formatINR(priceRange[0])}–${formatINR(priceRange[1])}/vehicle x ${vehicles} vehicles = `;
  } else if (effectiveUnit === 'per_unit' && budgetUnit === 'per_month' && needQty?.base_unit === 'units') {
    const qty = needQty.base_value;
    effectivePrice = [priceRange[0] * qty, priceRange[1] * qty];
    effectiveUnit = 'per_month';
    conversionNote = `${formatINR(priceRange[0])}–${formatINR(priceRange[1])}/unit x ${qty.toLocaleString('en-IN')} units = `;
  } else if (effectiveUnit === 'per_kg' && budgetUnit === 'per_tonne') {
    effectivePrice = [priceRange[0] * 1000, priceRange[1] * 1000];
    effectiveUnit = 'per_tonne';
  } else if (effectiveUnit === 'per_tonne' && budgetUnit === 'per_kg') {
    effectivePrice = [priceRange[0] / 1000, priceRange[1] / 1000];
    effectiveUnit = 'per_kg';
  } else if (effectiveUnit !== budgetUnit && !(effectiveUnit === 'total' && budgetUnit === 'total')) {
    return {
      status: 'unverified',
      verifiable: false,
      overlapRatio: 0.5,
      detail: `Could not verify budget (${effectiveUnit.replace(/_/g, ' ')} vs ${budgetUnit.replace(/_/g, ' ')})`
    };
  }

  const overlapMin = Math.max(effectivePrice[0], budgetRange[0]);
  const overlapMax = Math.min(effectivePrice[1], budgetRange[1]);

  const priceLabel = `${conversionNote}${formatINR(effectivePrice[0])}–${formatINR(effectivePrice[1])}`;
  const budgetLabel = `${formatINR(budgetRange[0])}–${formatINR(budgetRange[1])} (${budgetUnit.replace(/_/g, ' ')})`;

  if (overlapMin <= overlapMax) {
    const budgetSpan = Math.max(1, budgetRange[1] - budgetRange[0]);
    const overlapSpan = Math.max(0.1, overlapMax - overlapMin);
    const ratio = Math.min(1, Math.max(0.5, overlapSpan / budgetSpan + 0.35));
    return {
      status: 'pass',
      verifiable: true,
      overlapRatio: ratio,
      detail: `Price ${priceLabel} overlaps budget ${budgetLabel}: pass`
    };
  }

  return {
    status: 'fail',
    verifiable: true,
    overlapRatio: 0,
    detail: `Price ${priceLabel} outside budget ${budgetLabel}: fail`
  };
}
