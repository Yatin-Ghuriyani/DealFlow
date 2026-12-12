// Canonical synonym clusters for Indian MSME procurement & supply matching.
// Each cluster maps varied phrasing (e.g. "food-safe pouches" vs "flexible laminate")
// to canonical concepts used during semantic expansion.

export const SYNONYM_CLUSTERS = [
  ['pouches', 'pouch', 'flexible laminate', 'laminate', 'laminates', 'sachet', 'sachets', 'stand-up pouch', 'standup pouch', 'zipper pouch', 'food-grade pouch', 'food-safe pouch', 'printed pouch', 'snack pouch', 'namkeen pouch', 'rotogravure'],
  ['bopp', 'bopp film', 'pet film', 'bopet', 'polymer film', 'packaging film', 'lamination film', 'polyfilm', 'cpp film', 'metallised film'],
  ['contract manufacturing', 'contract manufacturer', 'job work', 'co-packing', 'copacking', 'white label', 'private label', 'third party manufacturing', 'spare capacity', 'production capacity', 'tolling'],
  ['namkeen', 'fried snacks', 'snack line', 'sev', 'bhujia', 'mixture', 'extruded snacks', 'chips', 'savoury snacks'],
  ['fleet tracking', 'gps tracking', 'telematics', 'route planning', 'route optimisation', 'route optimization', 'vehicle tracking', 'driver app', 'tms'],
  ['part-truckload', 'ptl', 'road freight', 'cargo', 'parcel logistics', 'transporter', 'trucking', 'line haul'],
  ['full truckload', 'ftl', 'container truck', 'dedicated fleet', 'bulk haulage'],
  ['cold chain', 'refrigerated', 'reefer', 'temperature controlled', 'cold storage', 'chiller', 'frozen'],
  ['corrugated box', 'corrugated carton', 'master carton', 'cardboard box', '3-ply', '5-ply', '7-ply', 'shipping carton'],
  ['distributor', 'distribution', 'general trade', 'retail outlets', 'super stockist', 'channel partner', 'cfa'],
  ['rooftop solar', 'solar installation', 'solar epc', 'solar plant', 'photovoltaic', 'solar panel'],
  ['cnc machining', 'vmc', 'turned parts', 'precision components', 'machined parts'],
  ['sheet metal', 'laser cutting', 'press shop', 'stamping', 'metal fabrication'],
  ['pcb assembly', 'pcba', 'smt', 'electronics assembly', 'ems', 'circuit board'],
  ['injection moulding', 'blow moulding', 'rigid packaging', 'hdpe jar', 'pet bottle', 'plastic crate'],
  ['reseller', 'channel sales', 'system integrator', 'it partner', 'implementation partner'],
  ['food-safe', 'food-grade', 'food contact', 'fssai compliant', 'fssai-licensed', 'hygienic'],
  ['pan india', 'all india', 'nationwide', 'across india']
];

export const CERT_ALIASES = {
  'fssai': 'FSSAI',
  'fssai licence': 'FSSAI',
  'fssai license': 'FSSAI',
  'fssai compliant': 'FSSAI',
  'fssai-licensed': 'FSSAI',
  'fssai certified': 'FSSAI',
  'food-safe': 'FSSAI',
  'food-grade': 'FSSAI',
  'food contact': 'FSSAI',
  'iso 9001': 'ISO 9001',
  'iso9001': 'ISO 9001',
  'iso-9001': 'ISO 9001',
  'iso 9001:2015': 'ISO 9001',
  'iso 14001': 'ISO 14001',
  'iso14001': 'ISO 14001',
  'iso 27001': 'ISO 27001',
  'iso27001': 'ISO 27001',
  'iso 22000': 'ISO 22000',
  'iso22000': 'ISO 22000',
  'bis': 'BIS',
  'isi': 'BIS',
  'haccp': 'HACCP',
  'gmp': 'GMP',
  'who-gmp': 'GMP',
  'ce': 'CE',
  'nabl': 'NABL',
  'iatf 16949': 'IATF 16949',
  'rohs': 'RoHS'
};

const TERM_TO_CANONICAL = new Map();
for (const cluster of SYNONYM_CLUSTERS) {
  const canonical = cluster[0].replace(/[^a-z0-9]+/g, '_');
  for (const term of cluster) {
    TERM_TO_CANONICAL.set(term.toLowerCase(), canonical);
  }
}

export function getCanonicalSynonymTokens(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  const hits = new Set();
  for (const [phrase, canonical] of TERM_TO_CANONICAL.entries()) {
    if (phrase.includes(' ')) {
      if (lower.includes(phrase)) hits.add(`syn_${canonical}`);
    } else {
      const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(lower)) hits.add(`syn_${canonical}`);
    }
  }
  return [...hits];
}

export function normaliseCertification(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const key = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (CERT_ALIASES[key]) return CERT_ALIASES[key];
  const upper = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  if (/^ISO(\d+)$/.test(upper)) {
    return upper.replace(/^ISO(\d+)$/, 'ISO $1');
  }
  return raw.trim();
}
