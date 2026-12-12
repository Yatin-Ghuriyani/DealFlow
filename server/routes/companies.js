import { Router } from 'express';
import { z } from 'zod';
import { Company, computeSizeBand } from '../models/Company.js';
import { normaliseCompanyDoc } from '../data/seed.js';
import { computeTrustScore } from '../services/trust.js';
import { parseIntakeRules } from '../services/parser.js';

const router = Router();

const OfferInputSchema = z.object({
  item_id: z.string().optional(),
  title: z.string().min(2),
  description: z.string().optional().default(''),
  category: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  min_order: z.string().optional().default(''),
  monthly_capacity: z.string().optional().default(''),
  price_range: z.array(z.number()).length(2).optional(),
  price_unit: z.enum(['per_unit', 'per_month', 'per_vehicle_per_month', 'per_kg', 'per_tonne', 'total']).optional(),
  regions_served: z.array(z.string()).optional()
});

const NeedInputSchema = z.object({
  item_id: z.string().optional(),
  title: z.string().min(2),
  description: z.string().optional().default(''),
  category: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  quantity: z.string().optional().default(''),
  budget_range: z.array(z.number()).length(2).optional(),
  budget_unit: z.enum(['per_unit', 'per_month', 'per_vehicle_per_month', 'per_kg', 'per_tonne', 'total']).optional(),
  required_certifications: z.array(z.string()).optional(),
  delivery_region: z.string().optional().default('')
});

const CompanyCreateSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, 'Company name is required'),
  industry: z.string().min(2).optional().default('Food processing'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2).optional().default('Madhya Pradesh'),
  employees: z.number().int().min(1).max(50000).optional().default(25),
  years_active: z.number().min(0).max(150).optional().default(5),
  certifications: z.array(z.string()).optional().default([]),
  offers: z.array(OfferInputSchema).optional().default([]),
  needs: z.array(NeedInputSchema).optional().default([]),
  about: z.string().optional(),
  registration_verified: z.boolean().optional()
});

const CompanyUpdateSchema = CompanyCreateSchema.partial();

router.get('/', async (req, res, next) => {
  try {
    const {
      q = '',
      state = '',
      city = '',
      industry = '',
      size_band = '',
      certifications = '',
      min_trust = '',
      verified_only = '',
      page = '1',
      limit = '20'
    } = req.query;

    const filter = {};
    if (state) filter.state = new RegExp(`^${String(state).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (city) filter.city = new RegExp(`^${String(city).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (industry) filter.industry = new RegExp(`^${String(industry).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (size_band) filter.size_band = String(size_band);
    if (verified_only === 'true') filter.registration_verified = true;

    const certList = String(certifications || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (certList.length > 0) {
      filter.certifications = { $all: certList };
    }

    let docs = await Company.find(filter).sort({ id: 1 }).lean();

    if (q && String(q).trim()) {
      const qStr = String(q).trim();
      const parsedQuery = parseIntakeRules(qStr);
      const qLower = qStr.toLowerCase();
      const qTokens = qLower.split(/\s+/).filter((w) => w.length >= 2);
      const parsedTerms = [
        ...(parsedQuery.needs || []).map((n) => n.title.toLowerCase()),
        ...(parsedQuery.offers || []).map((o) => o.title.toLowerCase())
      ];

      docs = docs
        .map((doc) => {
          const blob = [
            doc.name,
            doc.industry,
            doc.city,
            doc.state,
            doc.about,
            ...(doc.certifications || []),
            ...(doc.offers || []).map((o) => `${o.title} ${o.description}`),
            ...(doc.needs || []).map((n) => `${n.title} ${n.description}`)
          ]
            .join(' ')
            .toLowerCase();

          let score = 0;
          if (blob.includes(qLower)) score += 10;
          for (const t of qTokens) {
            if (blob.includes(t)) score += 2;
          }
          for (const pt of parsedTerms) {
            for (const w of pt.split(/\s+/)) {
              if (w.length > 2 && blob.includes(w)) score += 1;
            }
          }
          if (parsedQuery.state?.value && doc.state.toLowerCase() === parsedQuery.state.value.toLowerCase()) {
            score += 2;
          }
          return { doc, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.doc);
    }

    const minTrustNum = Number(min_trust || 0);
    const enriched = docs
      .map((d) => ({ ...d, trust: computeTrustScore(d) }))
      .filter((d) => (minTrustNum > 0 ? d.trust.total >= minTrustNum : true));

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 20));
    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const start = (pageNum - 1) * limitNum;
    const items = enriched.slice(start, start + limitNum);

    res.json({
      items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        total_pages: totalPages
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const company = await Company.findOne({ id: req.params.id }).lean();
    if (!company) {
      return res.status(404).json({
        error: { code: 'COMPANY_NOT_FOUND', message: `Company "${req.params.id}" not found.` }
      });
    }
    res.json({
      company: {
        ...company,
        trust: computeTrustScore(company)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = CompanyCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        }
      });
    }

    const input = parsed.data;
    let id = input.id;
    let isUpdate = false;

    if (!id) {
      // Check if an existing company matches exact name (e.g. Sharma Foods demo re-onboarding) or create new id
      const existingByName = await Company.findOne({ name: new RegExp(`^${input.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).lean();
      if (existingByName && existingByName.id === 'c001') {
        id = 'c001';
        isUpdate = true;
      } else {
        const count = await Company.countDocuments();
        id = `c${String(count + 101).padStart(3, '0')}_${Date.now().toString(36).slice(-4)}`;
      }
    } else {
      const existing = await Company.findOne({ id }).lean();
      if (existing) isUpdate = true;
    }

    const normalised = normaliseCompanyDoc(
      {
        ...input,
        id,
        size_band: computeSizeBand(input.employees),
        registration_verified: input.registration_verified ?? true,
        source: isUpdate && id === 'c001' ? 'hacknova-starter' : 'user-intake'
      },
      { synthetic: true }
    );

    const saved = await Company.findOneAndUpdate(
      { id },
      { $set: normalised },
      { new: true, upsert: true }
    ).lean();

    res.cookie('dealflow_company', saved.id, {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(isUpdate ? 200 : 201).json({
      company: {
        ...saved,
        trust: computeTrustScore(saved)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const existing = await Company.findOne({ id: req.params.id }).lean();
    if (!existing) {
      return res.status(404).json({
        error: { code: 'COMPANY_NOT_FOUND', message: `Company "${req.params.id}" not found.` }
      });
    }
    const parsed = CompanyUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        }
      });
    }

    const merged = {
      ...existing,
      ...parsed.data,
      id: existing.id,
      offers: parsed.data.offers ?? existing.offers,
      needs: parsed.data.needs ?? existing.needs,
      certifications: parsed.data.certifications ?? existing.certifications
    };
    const normalised = normaliseCompanyDoc(merged, { source: existing.source, synthetic: true });

    const updated = await Company.findOneAndUpdate(
      { id: existing.id },
      { $set: normalised },
      { new: true }
    ).lean();

    res.json({
      company: {
        ...updated,
        trust: computeTrustScore(updated)
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
