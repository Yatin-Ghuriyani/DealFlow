import mongoose from 'mongoose';

const QuantitySchema = new mongoose.Schema(
  {
    raw: String,
    value: Number,
    unit: String,
    base_value: Number,
    base_unit: String,
    dimension: String,
    period: String
  },
  { _id: false }
);

const OfferSchema = new mongoose.Schema(
  {
    item_id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, default: '' },
    keywords: { type: [String], default: [] },
    min_order: { type: String, default: '' },
    min_order_norm: { type: QuantitySchema, default: null },
    monthly_capacity: { type: String, default: '' },
    monthly_capacity_norm: { type: QuantitySchema, default: null },
    price_range: { type: [Number], default: undefined },
    price_unit: {
      type: String,
      enum: ['per_unit', 'per_month', 'per_vehicle_per_month', 'per_kg', 'per_tonne', 'total', null],
      default: 'per_unit'
    },
    regions_served: { type: [String], default: ['Pan India'] }
  },
  { _id: false }
);

const NeedSchema = new mongoose.Schema(
  {
    item_id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, default: '' },
    keywords: { type: [String], default: [] },
    quantity: { type: String, default: '' },
    quantity_norm: { type: QuantitySchema, default: null },
    budget_range: { type: [Number], default: undefined },
    budget_unit: {
      type: String,
      enum: ['per_unit', 'per_month', 'per_vehicle_per_month', 'per_kg', 'per_tonne', 'total', null],
      default: 'per_unit'
    },
    required_certifications: { type: [String], default: [] },
    delivery_region: { type: String, default: '' }
  },
  { _id: false }
);

const CompanySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    industry: { type: String, required: true, index: true },
    city: { type: String, required: true },
    state: { type: String, required: true, index: true },
    employees: { type: Number, default: 10 },
    size_band: {
      type: String,
      enum: ['micro', 'small', 'medium', 'large'],
      default: 'small',
      index: true
    },
    years_active: { type: Number, default: 1 },
    certifications: { type: [String], default: [], index: true },
    offers: { type: [OfferSchema], default: [] },
    needs: { type: [NeedSchema], default: [] },
    profile_completeness: { type: Number, default: 80 },
    registration_verified: { type: Boolean, default: true },
    response_rate: { type: Number, default: 0.85 },
    response_hours: { type: Number, default: 14 },
    about: { type: String, default: '' },
    contact_email: { type: String, default: '' },
    synthetic: { type: Boolean, default: true },
    source: { type: String, default: 'synthetic-generator' }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

CompanySchema.index({
  name: 'text',
  about: 'text',
  'offers.title': 'text',
  'offers.description': 'text',
  'needs.title': 'text',
  'needs.description': 'text'
});

export function computeSizeBand(employees) {
  const n = Number(employees || 10);
  if (n <= 10) return 'micro';
  if (n <= 50) return 'small';
  if (n <= 250) return 'medium';
  return 'large';
}

export const Company = mongoose.models.Company || mongoose.model('Company', CompanySchema);
