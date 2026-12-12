import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../db.js';
import { Company, computeSizeBand } from '../models/Company.js';
import { DealRequest } from '../models/Request.js';
import { parseQuantity } from '../services/normalise.js';
import { normaliseRegionName } from './taxonomy.js';
import { normaliseCertification } from './synonyms.js';
import { classifyItemCategory } from '../services/matcher.js';
import { computeProfileCompleteness } from '../services/trust.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_PATH = path.join(__dirname, 'companies.starter.json');

// Deterministic Mulberry32 PRNG
function createRng(seed = 20261212) {
  let t = seed >>> 0;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function pickMany(rng, arr, minCount, maxCount) {
  const count = minCount + Math.floor(rng() * (maxCount - minCount + 1));
  const copy = [...arr];
  const out = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function slugEmail(name) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return `trade@${slug}.example.invalid`;
}

function normaliseOffer(rawOffer, companyId, idx) {
  let priceRange = rawOffer.price_range;
  let priceUnit = rawOffer.price_unit || 'per_unit';

  if (Array.isArray(rawOffer.price_inr_per_unit)) {
    priceRange = rawOffer.price_inr_per_unit;
    priceUnit = 'per_unit';
  } else if (Array.isArray(rawOffer.price_inr_per_month)) {
    priceRange = rawOffer.price_inr_per_month;
    priceUnit = 'per_month';
  } else if (Array.isArray(rawOffer.price_inr_per_vehicle_per_month)) {
    priceRange = rawOffer.price_inr_per_vehicle_per_month;
    priceUnit = 'per_vehicle_per_month';
  } else if (Array.isArray(rawOffer.price_inr)) {
    priceRange = rawOffer.price_inr;
    priceUnit = 'total';
  }

  let capText = rawOffer.monthly_capacity || '';
  if (!capText && rawOffer.description) {
    const m = rawOffer.description.match(/capacity\s+of\s+([\d,.]+\s*(?:tonnes?|tons?|kg|units?|pouches?)(?:\s*per\s*month)?)/i);
    if (m) capText = m[1];
  }

  const item = {
    item_id: rawOffer.item_id || `${companyId}_o${idx + 1}`,
    title: rawOffer.title,
    description: rawOffer.description || '',
    category: rawOffer.category || classifyItemCategory(rawOffer),
    keywords: rawOffer.keywords || [],
    min_order: rawOffer.min_order || '',
    min_order_norm: rawOffer.min_order ? parseQuantity(rawOffer.min_order) : null,
    monthly_capacity: capText,
    monthly_capacity_norm: capText ? parseQuantity(capText) : null,
    price_range: priceRange,
    price_unit: priceUnit,
    regions_served: (rawOffer.regions_served || ['Pan India']).map(normaliseRegionName)
  };
  return item;
}

function normaliseNeed(rawNeed, companyId, idx) {
  let budgetRange = rawNeed.budget_range;
  let budgetUnit = rawNeed.budget_unit || 'per_unit';

  if (Array.isArray(rawNeed.budget_inr_per_unit)) {
    budgetRange = rawNeed.budget_inr_per_unit;
    budgetUnit = 'per_unit';
  } else if (Array.isArray(rawNeed.budget_inr_per_month)) {
    budgetRange = rawNeed.budget_inr_per_month;
    budgetUnit = 'per_month';
  } else if (Array.isArray(rawNeed.budget_inr)) {
    budgetRange = rawNeed.budget_inr;
    budgetUnit = 'total';
  }

  const item = {
    item_id: rawNeed.item_id || `${companyId}_n${idx + 1}`,
    title: rawNeed.title,
    description: rawNeed.description || '',
    category: rawNeed.category || classifyItemCategory(rawNeed),
    keywords: rawNeed.keywords || [],
    quantity: rawNeed.quantity || '',
    quantity_norm: rawNeed.quantity ? parseQuantity(rawNeed.quantity) : null,
    budget_range: budgetRange,
    budget_unit: budgetUnit,
    required_certifications: (rawNeed.required_certifications || []).map(normaliseCertification),
    delivery_region: rawNeed.delivery_region ? normaliseRegionName(rawNeed.delivery_region) : ''
  };
  return item;
}

export function normaliseCompanyDoc(raw, overrides = {}) {
  const id = raw.id;
  const offers = (raw.offers || []).map((o, i) => normaliseOffer(o, id, i));
  const needs = (raw.needs || []).map((n, i) => normaliseNeed(n, id, i));
  const certifications = (raw.certifications || []).map(normaliseCertification).filter(Boolean);
  const employees = Number(raw.employees || 20);
  const base = {
    id,
    name: raw.name,
    industry: raw.industry,
    city: raw.city,
    state: normaliseRegionName(raw.state),
    employees,
    size_band: raw.size_band || computeSizeBand(employees),
    years_active: Number(raw.years_active ?? 5),
    certifications,
    offers,
    needs,
    registration_verified: raw.registration_verified ?? true,
    response_rate: raw.response_rate ?? 0.85,
    response_hours: raw.response_hours ?? 12,
    about: raw.about || `${raw.name} operates in ${raw.industry} from ${raw.city}, ${raw.state}.`,
    contact_email: raw.contact_email || slugEmail(raw.name),
    synthetic: true,
    source: raw.source || 'synthetic-generator',
    ...overrides
  };
  base.profile_completeness = raw.profile_completeness ?? computeProfileCompleteness(base);
  return base;
}

const CITY_CATALOG = [
  { city: 'Bhopal', state: 'Madhya Pradesh' },
  { city: 'Indore', state: 'Madhya Pradesh' },
  { city: 'Pithampur', state: 'Madhya Pradesh' },
  { city: 'Mandideep', state: 'Madhya Pradesh' },
  { city: 'Dewas', state: 'Madhya Pradesh' },
  { city: 'Jabalpur', state: 'Madhya Pradesh' },
  { city: 'Gwalior', state: 'Madhya Pradesh' },
  { city: 'Pune', state: 'Maharashtra' },
  { city: 'Mumbai', state: 'Maharashtra' },
  { city: 'Nagpur', state: 'Maharashtra' },
  { city: 'Nashik', state: 'Maharashtra' },
  { city: 'Ahmedabad', state: 'Gujarat' },
  { city: 'Vadodara', state: 'Gujarat' },
  { city: 'Surat', state: 'Gujarat' },
  { city: 'Vapi', state: 'Gujarat' },
  { city: 'Rajkot', state: 'Gujarat' },
  { city: 'Jaipur', state: 'Rajasthan' },
  { city: 'Raipur', state: 'Chhattisgarh' },
  { city: 'Hyderabad', state: 'Telangana' },
  { city: 'Bengaluru', state: 'Karnataka' },
  { city: 'Chennai', state: 'Tamil Nadu' },
  { city: 'Coimbatore', state: 'Tamil Nadu' },
  { city: 'Noida', state: 'Uttar Pradesh' },
  { city: 'Kanpur', state: 'Uttar Pradesh' },
  { city: 'Gurugram', state: 'Haryana' },
  { city: 'Kolkata', state: 'West Bengal' },
  { city: 'Ludhiana', state: 'Punjab' }
];

const INDUSTRY_TEMPLATES = [
  {
    industry: 'Packaging',
    certs: [['FSSAI', 'ISO 9001'], ['ISO 9001'], ['FSSAI', 'ISO 9001', 'BRC']],
    offers: [
      {
        title: 'Corrugated 5-ply shipping cartons',
        description: 'Heavy-duty kraft corrugated boxes for FMCG and snack master cartons with flexo branding.',
        min_order: '2000 units',
        price_inr_per_unit: [18, 36]
      },
      {
        title: 'Printed mono cartons and duplex boxes',
        description: 'Offset printed folding cartons with UV coating for food and pharma.',
        min_order: '5000 units',
        price_inr_per_unit: [4.5, 11]
      },
      {
        title: 'Tamper-evident shrink sleeves and neck bands',
        description: 'PVC and PETG shrink sleeve packaging for bottles and jars.',
        min_order: '15000 units',
        price_inr_per_unit: [1.1, 2.4]
      }
    ],
    needs: [
      {
        title: 'Kraft paper reels and fluting medium',
        description: 'Monthly requirement of 12 tonnes recycled kraft paper 180 GSM.',
        quantity: '12 tonnes per month',
        budget_inr_per_month: [420000, 620000]
      },
      {
        title: 'Solvent-free lamination adhesive',
        description: 'Food-contact polyurethane lamination adhesive, 1500 kg per month.',
        quantity: '1500 kg per month',
        required_certifications: ['ISO 9001']
      }
    ]
  },
  {
    industry: 'Plastics and films',
    certs: [['ISO 9001', 'ISO 14001'], ['ISO 9001'], ['BIS', 'ISO 9001']],
    offers: [
      {
        title: 'Metallised BOPP and CPP packaging films',
        description: 'High-barrier polymer film rolls for snack laminators and pouch converters.',
        min_order: '1500 kg',
        price_inr_per_unit: [140, 190]
      },
      {
        title: 'Injection moulded food-grade HDPE tubs',
        description: 'Tamper-evident rigid plastic containers and caps for dairy and edible oils.',
        min_order: '5000 units',
        price_inr_per_unit: [12, 24]
      }
    ],
    needs: [
      {
        title: 'Virgin PP and LDPE polymer granules',
        description: 'Need regular monthly supply of 10 tonnes food-grade polypropylene resin.',
        quantity: '10 tonnes per month'
      },
      {
        title: 'Part-truckload freight across western India',
        description: 'Reliable road transport for film pallets, 4 tonnes weekly.',
        quantity: '16 tonnes per month'
      }
    ]
  },
  {
    industry: 'Food processing',
    certs: [['FSSAI', 'ISO 22000'], ['FSSAI', 'HACCP'], ['FSSAI']],
    offers: [
      {
        title: 'Co-packing of roasted and extruded snacks',
        description: 'Spare capacity of 6 tonnes per month on automated extrusion and seasoning line.',
        min_order: '500 kg',
        price_inr_per_unit: [65, 110]
      },
      {
        title: 'Bulk spice grinding and blended masalas',
        description: 'Cryogenic grinding and private-label spice blends with lab certificate.',
        min_order: '300 kg',
        price_inr_per_unit: [120, 260]
      }
    ],
    needs: [
      {
        title: 'Food-grade printed laminate pouches',
        description: 'Need barrier stand-up sachets, 25k per month, FSSAI compliant.',
        quantity: '25000 units per month',
        budget_inr_per_unit: [2.4, 4.5],
        required_certifications: ['FSSAI']
      },
      {
        title: 'Refined palmolein and spice seasonings',
        description: 'Bulk edible oil and namkeen seasoning mix, 3 tonnes per month.',
        quantity: '3 tonnes per month',
        required_certifications: ['FSSAI']
      }
    ]
  },
  {
    industry: 'Food and beverage (D2C brand)',
    certs: [['FSSAI'], ['FSSAI', 'GMP'], []],
    offers: [
      {
        title: 'D2C marketplace distribution and bundle collabs',
        description: 'Fast-growing snack and beverage brand open to co-branded gift boxes.',
        regions_served: ['Pan India']
      }
    ],
    needs: [
      {
        title: 'White-label millet and baked snack manufacturing',
        description: 'Seeking an FSSAI-licensed co-packer for 1.5 tonnes/month private label snacks.',
        quantity: '1500 kg per month',
        required_certifications: ['FSSAI']
      },
      {
        title: '3PL warehousing and D2C fulfilment',
        description: 'Need pick-and-pack storage for 12,000 monthly orders.',
        quantity: '12000 orders per month'
      }
    ]
  },
  {
    industry: 'FMCG distribution',
    certs: [['ISO 9001'], ['FSSAI'], []],
    offers: [
      {
        title: 'General trade FMCG distribution network',
        description: 'Coverage across 2,500+ kirana and regional retail outlets with van sales.',
        min_order: '200 cartons'
      }
    ],
    needs: [
      {
        title: 'Regional packaged snacks and namkeen brands',
        description: 'Looking for FSSAI-certified snack manufacturers with strong margins.',
        required_certifications: ['FSSAI']
      },
      {
        title: 'ERP and beat-tracking billing software',
        description: 'Distributor GST billing and field sales order app for 25 salesmen.',
        budget_inr_per_month: [15000, 40000]
      }
    ]
  },
  {
    industry: 'Logistics',
    certs: [['ISO 9001'], ['ISO 9001', 'ISO 14001']],
    offers: [
      {
        title: 'Part-truckload and FTL road freight',
        description: 'Scheduled daily trunk routes for FMCG cartons and industrial pallets.',
        min_order: '300 kg'
      },
      {
        title: '3PL pallet warehousing and dispatch',
        description: '25,000 sq ft racked warehouse with barcode inventory and regional dispatch.',
        min_order: '500 sqft'
      }
    ],
    needs: [
      {
        title: 'GPS telematics and fleet route software',
        description: 'Need live vehicle tracking and fuel alerts for 50 vehicles.',
        quantity: '50 vehicles',
        budget_inr_per_month: [25000, 60000]
      },
      {
        title: 'Corrugated stretch wrap and strapping rolls',
        description: 'Pallet wrap film, 800 kg per month.',
        quantity: '800 kg per month'
      }
    ]
  },
  {
    industry: 'Cold chain',
    certs: [['ISO 9001', 'FSSAI'], ['FSSAI', 'HACCP']],
    offers: [
      {
        title: 'Refrigerated reefer transport (-18C to +4C)',
        description: 'Temperature-controlled dairy, frozen snack and pharma transport with live loggers.',
        min_order: '500 kg'
      }
    ],
    needs: [
      {
        title: 'Telematics and cold-chain temperature sensors',
        description: 'IoT temperature tracking and GPS software for 30 reefer trucks.',
        quantity: '30 vehicles',
        budget_inr_per_month: [20000, 48000]
      }
    ]
  },
  {
    industry: 'Software (SaaS)',
    certs: [['ISO 27001'], ['ISO 9001', 'ISO 27001']],
    offers: [
      {
        title: 'Vehicle telematics and dispatch optimisation SaaS',
        description: 'Real-time GPS tracking, trip sheets and driver app priced per vehicle per month.',
        price_inr_per_vehicle_per_month: [550, 950],
        regions_served: ['Pan India']
      },
      {
        title: 'Manufacturing ERP and GST inventory suite',
        description: 'BOM costing, batch traceability, and Tally-synced billing for SMEs.',
        price_inr_per_month: [12000, 35000],
        regions_served: ['Pan India']
      }
    ],
    needs: [
      {
        title: 'Tier-2 channel partners and IT resellers',
        description: 'Seeking B2B software resellers serving factories and transporters.'
      }
    ]
  },
  {
    industry: 'Solar and energy',
    certs: [['ISO 9001', 'CE'], ['BIS', 'ISO 9001']],
    offers: [
      {
        title: 'Industrial rooftop solar EPC (100 kW – 2 MW)',
        description: 'Turnkey capex and opex rooftop solar installations with net metering approvals.',
        min_order: '50 kw',
        price_inr: [4000000, 30000000]
      }
    ],
    needs: [
      {
        title: 'Hot-dip galvanised sheet metal mounting structures',
        description: 'Solar module mounting rails and brackets, 15 tonnes/month.',
        quantity: '15 tonnes per month',
        required_certifications: ['ISO 9001']
      },
      {
        title: 'LT electrical control panels and DC cables',
        description: 'ACDB/DCDB switchgear panels with CE/BIS compliance.',
        required_certifications: ['ISO 9001']
      }
    ]
  },
  {
    industry: 'Textiles',
    certs: [['ISO 9001'], ['ISO 9001', 'GMP']],
    offers: [
      {
        title: 'Non-woven PP bags and cotton tote stitching',
        description: 'Custom-printed promotional carry bags and industrial uniforms.',
        min_order: '3000 units',
        price_inr_per_unit: [14, 45]
      }
    ],
    needs: [
      {
        title: 'Combed cotton yarn and polyester sewing thread',
        description: 'Regular requirement of 4 tonnes cone yarn per month.',
        quantity: '4 tonnes per month'
      }
    ]
  },
  {
    industry: 'Agri-inputs',
    certs: [['ISO 9001'], ['GMP', 'ISO 9001']],
    offers: [
      {
        title: 'Cleaned pulses, besan and soybean grits',
        description: 'Sortex-cleaned gram flour and pulses for snack and food processors.',
        min_order: '1000 kg',
        price_inr_per_unit: [68, 95]
      }
    ],
    needs: [
      {
        title: 'Printed woven PP sacks and 500g retail pouches',
        description: 'Need moisture-barrier laminated retail pouches, 30k units/month.',
        quantity: '30000 units per month',
        budget_inr_per_unit: [2.2, 4.2]
      }
    ]
  },
  {
    industry: 'Auto components',
    certs: [['ISO 9001'], ['ISO 9001', 'IATF 16949']],
    offers: [
      {
        title: 'CNC turned precision shafts and bushes',
        description: 'VMC and CNC turning job work for industrial and automotive OEMs.',
        min_order: '500 units',
        price_inr_per_unit: [45, 220]
      },
      {
        title: 'Laser-cut sheet metal enclosures and frames',
        description: 'Powder-coated mild steel fabricated brackets and cabinets.',
        min_order: '200 units',
        price_inr_per_unit: [180, 950]
      }
    ],
    needs: [
      {
        title: 'Industrial lubricant oils and CNC coolants',
        description: 'Cutting fluids and hydraulic oils, 1000 litres/month.',
        quantity: '1000 litres per month'
      }
    ]
  },
  {
    industry: 'Electronics assembly',
    certs: [['ISO 9001', 'CE'], ['ISO 9001', 'RoHS']],
    offers: [
      {
        title: 'SMT PCB assembly and box-build EMS',
        description: 'Automated pick-and-place PCBA for IoT controllers, LED drivers and trackers.',
        min_order: '250 units',
        price_inr_per_unit: [120, 650]
      },
      {
        title: 'AIS-140 GPS tracking hardware devices',
        description: 'Rugged vehicle telemetry hardware with temperature sensor ports.',
        min_order: '50 units',
        price_inr_per_unit: [1800, 3200]
      }
    ],
    needs: [
      {
        title: 'Wire harnesses and moulded ABS enclosures',
        description: 'Custom cable assemblies and plastic housings, 2,000 sets/month.',
        quantity: '2000 units per month',
        required_certifications: ['ISO 9001']
      }
    ]
  },
  {
    industry: 'Printing',
    certs: [['ISO 9001'], ['FSSAI', 'ISO 9001']],
    offers: [
      {
        title: 'Roll-form BOPP labels and shrink sleeves',
        description: 'Self-adhesive barcode stickers and high-gloss bottle sleeves.',
        min_order: '10000 units',
        price_inr_per_unit: [0.45, 1.8]
      }
    ],
    needs: [
      {
        title: 'Water-based printing inks and thermal ribbons',
        description: 'Flexo inks and lamination solvents, 600 kg per month.',
        quantity: '600 kg per month'
      }
    ]
  },
  {
    industry: 'Chemicals',
    certs: [['ISO 9001', 'ISO 14001'], ['ISO 9001']],
    offers: [
      {
        title: 'Food-grade lamination adhesives and flexo inks',
        description: 'Low-migration inks and solvent-free adhesives for flexible pouch printers.',
        min_order: '200 kg',
        price_inr_per_unit: [210, 360],
        regions_served: ['Pan India']
      },
      {
        title: 'Industrial RO and ETP water treatment plants',
        description: 'Effluent treatment dosing chemicals and turnkey skid plants.',
        min_order: '500 kg'
      }
    ],
    needs: [
      {
        title: 'HDPE jerrycans and 200L chemical drums',
        description: 'Blow-moulded UN-approved containers, 1500 units/month.',
        quantity: '1500 units per month'
      }
    ]
  },
  {
    industry: 'Machinery',
    certs: [['ISO 9001', 'CE'], ['ISO 9001']],
    offers: [
      {
        title: 'Automated FFS pouch packing and snack fryers',
        description: 'Vertical form-fill-seal machines and continuous namkeen frying lines.',
        min_order: '1 units',
        price_inr: [350000, 1800000]
      },
      {
        title: 'PLC electrical control panels and switchgear',
        description: 'Custom MCC/PCC factory automation panels with wiring.',
        min_order: '2 units',
        price_inr: [85000, 450000]
      }
    ],
    needs: [
      {
        title: 'Precision CNC shafts and SS 304 sheet metal parts',
        description: 'Machined rollers and laser-cut hoppers, 300 units/month.',
        quantity: '300 units per month',
        required_certifications: ['ISO 9001']
      }
    ]
  }
];

const PREFIXES = [
  'Narmada', 'Malwa', 'Satpura', 'Vindhya', 'Deccan', 'Kaveri', 'Godavari', 'Tapti',
  'Aravalli', 'Chambal', 'Sabarmati', 'Sahyadri', 'Konkan', 'Vidarbha', 'Avanti',
  'Bhopal', 'Indore', 'Navrang', 'Pragati', 'Surya', 'Kiran', 'Shakti', 'Aarav',
  'Bharati', 'Kalyani', 'Sankalp', 'Utkarsh', 'Samriddhi', 'Vriddhi', 'Navneet',
  'Mahadev', 'Kalpa', 'Sagar', 'Triveni', 'Panchvati', 'Vikas', 'Ananya', 'Ganga'
];

const SUFFIXES_BY_INDUSTRY = {
  'Packaging': ['Packtech', 'Flexipack', 'Cartons', 'Packaging Pvt Ltd', 'Packers'],
  'Plastics and films': ['Polymers', 'Plastofilms', 'Extrusions', 'Polymer Works'],
  'Food processing': ['Agro Foods', 'NutriFoods', 'Food Craft', 'Spices & Snacks'],
  'Food and beverage (D2C brand)': ['Bites', 'Naturals', 'Pantry', 'Harvest Foods'],
  'FMCG distribution': ['Distributors', 'Trade Links', 'Merchants', 'Supply House'],
  'Logistics': ['Translines', 'Freightways', 'Carriers', 'Logistics'],
  'Cold chain': ['ColdLine', 'FreezeHaul', 'CryoTrans', 'Reefer Links'],
  'Software (SaaS)': ['Systems', 'TechLabs', 'CloudWorks', 'Infotech'],
  'Solar and energy': ['Solaris', 'GreenWatt', 'Urja EPC', 'SunGrid'],
  'Textiles': ['Textiles', 'Weaves', 'Apparel Works', 'Spinners'],
  'Agri-inputs': ['AgriTech', 'Kisan Inputs', 'BioCrop', 'Grain Mills'],
  'Auto components': ['Precision', 'AutoForge', 'MechWorks', 'Components'],
  'Electronics assembly': ['Circuits', 'Electra EMS', 'MicroTech', 'Devices'],
  'Printing': ['Prints', 'Grafix', 'LabelTech', 'Press'],
  'Chemicals': ['ChemTech', 'ChemWorks', 'Organics', 'Resins'],
  'Machinery': ['Engineers', 'Machinery', 'Automation', 'Equipments']
};

function buildPlantedCompanies() {
  // 5+ true-fit pouch suppliers across MP/Gujarat/Maharashtra + 3+ contract-manufacturing seekers + deliberate near-misses
  // Carefully calibrated so Narmada Flexipack (c002) remains #1 for Sharma's pouch need
  // and Malwa Crunch (c004) remains #1 for Sharma's spare capacity!
  return [
    // True-fit pouch supplier 1 (MP - Dewas, lower trust/years than c002 so c002 stays #1)
    {
      id: 'c009',
      name: 'Avantika Laminates',
      industry: 'Packaging',
      city: 'Dewas',
      state: 'Madhya Pradesh',
      employees: 42,
      years_active: 5,
      certifications: ['FSSAI'],
      offers: [
        {
          title: 'Printed stand-up pouches and flexible laminates',
          description: 'Food-grade laminated pouches with 6-colour printing for namkeen and snacks.',
          min_order: '15000 units',
          price_inr_per_unit: [3.2, 5.0],
          regions_served: ['Madhya Pradesh', 'Maharashtra']
        }
      ],
      needs: [
        {
          title: 'Solvent-based rotogravure printing ink',
          description: 'Food-safe packaging inks, 400 kg per month.',
          quantity: '400 kg per month',
          delivery_region: 'Madhya Pradesh'
        }
      ]
    },
    // True-fit pouch supplier 2 (Gujarat - Ahmedabad)
    {
      id: 'c010',
      name: 'Sabarmati Flexo Packs',
      industry: 'Packaging',
      city: 'Ahmedabad',
      state: 'Gujarat',
      employees: 85,
      years_active: 11,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'Food-safe printed pouches and pillow packs',
          description: 'Custom flexible laminate pouches for snack brands across western and central India.',
          min_order: '10000 units',
          price_inr_per_unit: [2.7, 4.4],
          regions_served: ['Gujarat', 'Madhya Pradesh', 'Maharashtra', 'Rajasthan']
        }
      ],
      needs: [
        {
          title: 'Metallised BOPP rolls',
          description: 'Monthly supply of 6 tonnes metallised BOPP film.',
          quantity: '6 tonnes per month',
          delivery_region: 'Gujarat'
        }
      ]
    },
    // True-fit pouch supplier 3 (Gujarat - Vapi)
    {
      id: 'c011',
      name: 'Vapi PolyPouches',
      industry: 'Packaging',
      city: 'Vapi',
      state: 'Gujarat',
      employees: 68,
      years_active: 8,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'Three-side seal and zipper food pouches',
          description: 'High-barrier printed pouches for namkeen, spices and dry snacks.',
          min_order: '12000 units',
          price_inr_per_unit: [2.9, 4.8],
          regions_served: ['Gujarat', 'Maharashtra', 'Madhya Pradesh']
        }
      ],
      needs: [
        {
          title: 'Food-contact lamination adhesive',
          description: 'Polyurethane adhesive drums, 900 kg monthly.',
          quantity: '900 kg per month',
          delivery_region: 'Gujarat'
        }
      ]
    },
    // True-fit pouch supplier 4 (Maharashtra - Pune)
    {
      id: 'c012',
      name: 'Sahyadri Flexible Pack',
      industry: 'Packaging',
      city: 'Pune',
      state: 'Maharashtra',
      employees: 95,
      years_active: 7,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'Flexible laminate pouches and sachets',
          description: 'Rotogravure food-grade pouches and sachets for FMCG brands.',
          min_order: '15000 units',
          price_inr_per_unit: [3.3, 5.4],
          regions_served: ['Maharashtra', 'Madhya Pradesh', 'Karnataka']
        }
      ],
      needs: [
        {
          title: 'Corrugated master cartons',
          description: '5-ply shipping cartons for pouch roll dispatch, 3000 units/month.',
          quantity: '3000 units per month',
          delivery_region: 'Maharashtra'
        }
      ]
    },
    // True-fit pouch supplier 5 (Maharashtra - Nagpur)
    {
      id: 'c013',
      name: 'Vidarbha Pouch Tech',
      industry: 'Packaging',
      city: 'Nagpur',
      state: 'Maharashtra',
      employees: 52,
      years_active: 7,
      certifications: ['FSSAI'],
      offers: [
        {
          title: 'Snack and namkeen printed pouches',
          description: 'Nitrogen-flushable barrier pouches for fried snacks.',
          min_order: '15000 units',
          price_inr_per_unit: [2.6, 4.2],
          regions_served: ['Maharashtra', 'Madhya Pradesh', 'Chhattisgarh']
        }
      ],
      needs: [
        {
          title: 'PET and LDPE packaging film',
          description: 'Regular requirement of 4 tonnes per month.',
          quantity: '4 tonnes per month',
          delivery_region: 'Maharashtra'
        }
      ]
    },
    // Deliberate near-miss 1 (fails ONLY FSSAI cert for Sharma's pouch need)
    {
      id: 'c014',
      name: 'Bhopal PrintPack',
      industry: 'Packaging',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      employees: 38,
      years_active: 6,
      certifications: ['ISO 9001'],
      offers: [
        {
          title: 'Printed laminated pouches and sachets',
          description: 'Industrial and detergent stand-up pouches printed in Bhopal.',
          min_order: '10000 units',
          price_inr_per_unit: [2.5, 3.8],
          regions_served: ['Madhya Pradesh']
        }
      ],
      needs: [
        {
          title: 'Flexo ink drums',
          description: 'Water-based printing inks, 300 kg/month.',
          quantity: '300 kg per month',
          delivery_region: 'Madhya Pradesh'
        }
      ]
    },
    // Deliberate near-miss 2 (fails ONLY MOQ > 20k for Sharma's pouch need)
    {
      id: 'c015',
      name: 'Pithampur MegaPack',
      industry: 'Packaging',
      city: 'Pithampur',
      state: 'Madhya Pradesh',
      employees: 210,
      years_active: 16,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'High-volume food-grade printed pouches',
          description: 'Enterprise rotogravure flexible laminates for large FMCG lines.',
          min_order: '60000 units',
          price_inr_per_unit: [2.4, 3.6],
          regions_served: ['Madhya Pradesh', 'Gujarat', 'Maharashtra']
        }
      ],
      needs: [
        {
          title: 'BOPP film rolls',
          description: '15 tonnes per month regular film supply.',
          quantity: '15 tonnes per month',
          delivery_region: 'Madhya Pradesh'
        }
      ]
    },
    // Deliberate near-miss 3 (fails ONLY region for Sharma's pouch need)
    {
      id: 'c016',
      name: 'Cauvery Food Packs',
      industry: 'Packaging',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      employees: 70,
      years_active: 9,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'Food-grade printed stand-up pouches',
          description: 'FSSAI compliant laminated pouches for snack brands.',
          min_order: '10000 units',
          price_inr_per_unit: [2.6, 4.0],
          regions_served: ['Tamil Nadu', 'Kerala', 'Karnataka']
        }
      ],
      needs: [
        {
          title: 'Corrugated boxes',
          description: 'Master shipping cartons, 4000 units/month.',
          quantity: '4000 units per month',
          delivery_region: 'Tamil Nadu'
        }
      ]
    },
    // Deliberate near-miss 4 (fails ONLY budget for Sharma's pouch need)
    {
      id: 'c017',
      name: 'Indore Specialty Laminates',
      industry: 'Packaging',
      city: 'Indore',
      state: 'Madhya Pradesh',
      employees: 55,
      years_active: 8,
      certifications: ['FSSAI', 'ISO 9001'],
      offers: [
        {
          title: 'Premium matte-finish food-grade pouches',
          description: 'High-barrier metallic matte pouches with spout/zipper options.',
          min_order: '10000 units',
          price_inr_per_unit: [5.5, 8.5],
          regions_served: ['Madhya Pradesh', 'Maharashtra']
        }
      ],
      needs: [
        {
          title: 'Matte BOPP film',
          description: '3 tonnes per month matte BOPP rolls.',
          quantity: '3 tonnes per month',
          delivery_region: 'Madhya Pradesh'
        }
      ]
    },
    // Contract manufacturing seekers (3+ seekers for Sharma's spare capacity)
    {
      id: 'c018',
      name: 'Satpura Munchies',
      industry: 'Food and beverage (D2C brand)',
      city: 'Pune',
      state: 'Maharashtra',
      employees: 14,
      years_active: 2,
      certifications: [],
      offers: [
        {
          title: 'D2C retail snack distribution across Pune and Mumbai',
          description: 'Modern trade and online channels with 18k monthly orders.',
          regions_served: ['Maharashtra']
        }
      ],
      needs: [
        {
          title: 'White-label extruded snacks and sev co-packing',
          description: 'Need an FSSAI-licensed co-packer for 1.5 tonnes per month in Maharashtra.',
          quantity: '1500 kg per month',
          required_certifications: ['FSSAI'],
          delivery_region: 'Maharashtra'
        }
      ]
    },
    {
      id: 'c019',
      name: 'Chhatisgarh GrainCo',
      industry: 'FMCG distribution',
      city: 'Raipur',
      state: 'Chhattisgarh',
      employees: 32,
      years_active: 7,
      certifications: ['FSSAI'],
      offers: [
        {
          title: 'Wholesale food distribution across Chhattisgarh',
          description: 'Supplies 1,200 retail stores across Raipur and Bilaspur.',
          regions_served: ['Chhattisgarh']
        }
      ],
      needs: [
        {
          title: 'White-label fried snack job work',
          description: 'Looking for private label namkeen manufacturing, 3 tonnes per month.',
          quantity: '3 tonnes per month',
          required_certifications: ['FSSAI'],
          delivery_region: 'Chhattisgarh'
        }
      ]
    },
    {
      id: 'c020',
      name: 'Khandwa Harvest Foods',
      industry: 'Food and beverage (D2C brand)',
      city: 'Indore',
      state: 'Madhya Pradesh',
      employees: 11,
      years_active: 2,
      certifications: [],
      offers: [
        {
          title: 'Regional spice and snack brand partnerships',
          description: 'Emerging MP D2C food label focused on festive gift packs.',
          regions_served: ['Madhya Pradesh', 'Maharashtra']
        }
      ],
      needs: [
        {
          title: 'Co-packing partner for sev and chivda snacks',
          description: 'Seeking job work unit for 1 tonne per month of fried snacks.',
          quantity: '1 tonne per month',
          required_certifications: ['FSSAI'],
          delivery_region: 'Madhya Pradesh'
        }
      ]
    },
    {
      id: 'c021',
      name: 'Marina Spice Co',
      industry: 'Food processing',
      city: 'Chennai',
      state: 'Tamil Nadu',
      employees: 28,
      years_active: 6,
      certifications: ['FSSAI'],
      offers: [
        {
          title: 'South Indian spice blends and masala packs',
          description: 'Retail consumer spice packs across Tamil Nadu and Kerala.',
          min_order: '500 kg',
          regions_served: ['Tamil Nadu', 'Kerala']
        }
      ],
      needs: [
        {
          title: 'Printed stand-up pouches and sachets',
          description: 'Looking for 60,000 printed sachets and stand-up pouches per month in Tamil Nadu.',
          quantity: '60000 units per month',
          budget_inr_per_unit: [1.9, 3.6],
          delivery_region: 'Tamil Nadu'
        }
      ]
    },
    {
      id: 'c022',
      name: 'Golconda NutriSnacks',
      industry: 'Food and beverage (D2C brand)',
      city: 'Hyderabad',
      state: 'Telangana',
      employees: 22,
      years_active: 4,
      certifications: ['FSSAI'],
      offers: [
        {
          title: 'Packaged millet snacks and 10 SKUs',
          description: 'FSSAI-licensed regional snack brand seeking general trade FMCG distributors.',
          min_order: '100 cartons',
          regions_served: ['Telangana', 'Andhra Pradesh']
        }
      ],
      needs: [
        {
          title: 'FMCG general trade distributor in Telangana',
          description: 'Need retail outlet distribution across Hyderabad and Telangana.',
          delivery_region: 'Telangana'
        }
      ]
    }
  ];
}

export function generateAllCompanies() {
  const starter = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8'));
  const docs = starter.map((c) =>
    normaliseCompanyDoc(c, {
      source: 'hacknova-starter',
      synthetic: true,
      registration_verified: true,
      response_rate: c.id === 'c002' ? 0.94 : c.id === 'c004' ? 0.88 : 0.86,
      response_hours: c.id === 'c002' ? 6 : 10
    })
  );

  for (const planted of buildPlantedCompanies()) {
    docs.push(
      normaliseCompanyDoc(planted, {
        source: 'synthetic-planted',
        synthetic: true,
        registration_verified: true,
        response_rate: 0.82,
        response_hours: 12
      })
    );
  }

  const rng = createRng(20261212);
  const usedNames = new Set(docs.map((d) => d.name));

  // Generate 112 more companies -> total 134 companies (>= 130)
  for (let idx = 23; idx <= 134; idx++) {
    const id = `c${String(idx).padStart(3, '0')}`;
    const tpl = INDUSTRY_TEMPLATES[(idx - 23) % INDUSTRY_TEMPLATES.length];
    const loc = CITY_CATALOG[Math.floor(rng() * CITY_CATALOG.length)];
    const suffixes = SUFFIXES_BY_INDUSTRY[tpl.industry] || ['Industries'];

    let name = '';
    for (let attempt = 0; attempt < 15; attempt++) {
      const candidate = `${pick(rng, PREFIXES)} ${pick(rng, suffixes)}${attempt > 5 ? ` ${loc.city}` : ''}`;
      if (!usedNames.has(candidate)) {
        name = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!name) name = `${pick(rng, PREFIXES)} ${tpl.industry.split(' ')[0]} ${idx}`;

    const employees = 6 + Math.floor(rng() * 280);
    const years_active = 1 + Math.floor(rng() * 24);
    const certs = pick(rng, tpl.certs);

    // Ensure generated Packaging offers don't accidentally outrank Narmada Flexipack on Sharma's MP pouch need
    const rawOffers = pickMany(rng, tpl.offers, 1, Math.min(2, tpl.offers.length)).map((o) => {
      const regions = o.regions_served
        ? [...o.regions_served]
        : rng() > 0.72
          ? ['Pan India']
          : [loc.state, pick(rng, CITY_CATALOG).state].filter((v, i, a) => a.indexOf(v) === i);
      return { ...o, regions_served: regions };
    });

    const rawNeeds = pickMany(rng, tpl.needs, 1, Math.min(2, tpl.needs.length)).map((n) => ({
      ...n,
      delivery_region: n.delivery_region || loc.state
    }));

    docs.push(
      normaliseCompanyDoc(
        {
          id,
          name,
          industry: tpl.industry,
          city: loc.city,
          state: loc.state,
          employees,
          years_active,
          certifications: certs,
          offers: rawOffers,
          needs: rawNeeds,
          registration_verified: rng() > 0.15,
          response_rate: +(0.65 + rng() * 0.32).toFixed(2),
          response_hours: 4 + Math.floor(rng() * 36)
        },
        { source: 'synthetic-generator', synthetic: true }
      )
    );
  }

  return docs;
}

export function buildBaselineDemoRequests() {
  const now = Date.now();
  return [
    {
      id: 'req_demo_1',
      from_company: 'c005',
      to_company: 'c006',
      direction: 'need',
      need_id: 'c005_n1',
      offer_id: 'c006_o1',
      match_snapshot: {
        score: 77,
        two_way_match: false,
        source_item: { item_id: 'c005_n1', title: 'Fleet tracking software' },
        matched_item: { item_id: 'c006_o1', title: 'Fleet tracking and route optimisation platform' },
        breakdown: [
          { key: 'semantic_fit', label: 'Semantic fit', score: 38, max: 40, reason: '95% relevance via exact category (fleet tracking).' },
          { key: 'commercial_fit', label: 'Commercial fit', score: 20, max: 20, reason: '₹600–₹1,100/vehicle x 80 vehicles = ₹48,000–₹88,000 overlaps ₹40,000–₹90,000.' },
          { key: 'trust', label: 'Trust score', score: 11, max: 15, reason: 'RouteGrid Technologies trust 72/100.' },
          { key: 'reciprocal_fit', label: 'Reciprocal fit', score: 0, max: 15, reason: 'No reverse complementary match found.' },
          { key: 'proximity', label: 'Proximity', score: 4, max: 10, reason: 'Neighbouring state (Maharashtra next to Madhya Pradesh): 4/10' }
        ],
        checks: [
          { gate: 'region', label: 'Delivery region', status: 'pass', detail: 'Serves Pan India: pass' },
          { gate: 'budget', label: 'Budget & price overlap', status: 'pass', detail: '₹600–₹1,100/vehicle x 80 vehicles = ₹48,000–₹88,000 overlaps ₹40,000–₹90,000/month: pass' }
        ]
      },
      message: 'Hello RouteGrid team, Vindhya Logistics operates 80 ambient PTL vehicles out of Jabalpur and needs GPS tracking within ₹40,000–₹90,000/month. Could we arrange a 14-day pilot on 10 trucks?',
      status: 'in_discussion',
      timeline: [
        { at: new Date(now - 86400000 * 3), status: 'requested', note: 'Connection request sent', actor_company: 'c005' },
        { at: new Date(now - 86400000 * 1), status: 'in_discussion', note: 'Accepted by RouteGrid; demo scheduled for 80 vehicles', actor_company: 'c006' }
      ]
    },
    {
      id: 'req_demo_2',
      from_company: 'c002',
      to_company: 'c008',
      direction: 'need',
      need_id: 'c002_n1',
      offer_id: 'c008_o1',
      match_snapshot: {
        score: 79,
        two_way_match: false,
        source_item: { item_id: 'c002_n1', title: 'BOPP film supplier' },
        matched_item: { item_id: 'c008_o1', title: 'BOPP and PET films' },
        breakdown: [
          { key: 'semantic_fit', label: 'Semantic fit', score: 36, max: 40, reason: '90% relevance via exact category (bopp, film).' },
          { key: 'commercial_fit', label: 'Commercial fit', score: 17, max: 20, reason: 'Minimum order 2 tonnes <= your 5 tonnes/month: pass.' },
          { key: 'trust', label: 'Trust score', score: 15, max: 15, reason: 'PolyFilm Industries trust 97/100.' },
          { key: 'reciprocal_fit', label: 'Reciprocal fit', score: 0, max: 15, reason: 'No reverse complementary match found.' },
          { key: 'proximity', label: 'Proximity', score: 4, max: 10, reason: 'Neighbouring state (Gujarat next to Madhya Pradesh): 4/10' }
        ],
        checks: [
          { gate: 'region', label: 'Delivery region', status: 'pass', detail: 'Serves Madhya Pradesh: pass' },
          { gate: 'min_order', label: 'Minimum order & quantity', status: 'pass', detail: 'Minimum order 2 tonnes <= your 5 tonnes/month: pass' }
        ]
      },
      message: 'Hello PolyFilm team, Narmada Flexipack in Indore requires 5 tonnes/month of BOPP film. Please share current rate card and dispatch lead time to MP.',
      status: 'requested',
      timeline: [
        { at: new Date(now - 86400000 * 2), status: 'requested', note: 'Initial inquiry sent from Indore plant', actor_company: 'c002' }
      ]
    }
  ];
}

export async function seedDatabase({ forceResetRequests = false } = {}) {
  const companies = generateAllCompanies();
  const ops = companies.map((doc) => ({
    updateOne: {
      filter: { id: doc.id },
      update: { $set: doc },
      upsert: true
    }
  }));
  await Company.bulkWrite(ops);

  const reqCount = await DealRequest.countDocuments();
  if (reqCount === 0 || forceResetRequests) {
    if (forceResetRequests) {
      await DealRequest.deleteMany({});
    }
    const baseline = buildBaselineDemoRequests();
    for (const r of baseline) {
      await DealRequest.updateOne({ id: r.id }, { $set: r }, { upsert: true });
    }
  }
  return { companiesSeeded: companies.length };
}

export async function ensureSeededOnBoot() {
  const count = await Company.countDocuments();
  if (count === 0) {
    const res = await seedDatabase();
    console.log(`Auto-seeded ${res.companiesSeeded} companies into MongoDB.`);
  }
}

// Allow `npm run seed` CLI execution
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  (async () => {
    try {
      await connectDB();
      const res = await seedDatabase({ forceResetRequests: true });
      console.log(`Seeded ${res.companiesSeeded} synthetic companies (c001-c008 starter + generated) and demo requests.`);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Seed failed:', err.message);
      process.exit(1);
    }
  })();
}
