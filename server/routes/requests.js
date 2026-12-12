import { Router } from 'express';
import { z } from 'zod';
import {
  createRequest,
  getCompaniesByIds,
  getCompanyById,
  listRequests,
  updateRequestStatus
} from '../services/repo.js';

const router = Router();

const CreateRequestSchema = z.object({
  from_company: z.string().min(1),
  to_company: z.string().min(1),
  direction: z.enum(['need', 'offer']).optional().default('need'),
  need_id: z.string().optional().default(''),
  offer_id: z.string().optional().default(''),
  match_snapshot: z.record(z.any()),
  message: z.string().min(10, 'Introduction message must be at least 10 characters.')
});

const PatchRequestSchema = z.object({
  status: z.enum(['requested', 'in_discussion', 'closed_won', 'closed_lost', 'declined']),
  note: z.string().optional().default(''),
  actor_company: z.string().optional().default('')
});

router.get('/', async (req, res, next) => {
  try {
    const { companyId = '', box = 'all' } = req.query;
    const rows = await listRequests({
      companyId: String(companyId || ''),
      box: String(box || 'all')
    });

    const ids = [...new Set(rows.flatMap((r) => [r.from_company, r.to_company]))];
    const companies = await getCompaniesByIds(ids);
    const map = new Map(companies.map((c) => [c.id, c]));

    const enriched = rows.map((r) => ({
      ...r,
      from_company_info: map.get(r.from_company) || { id: r.from_company, name: r.from_company },
      to_company_info: map.get(r.to_company) || { id: r.to_company, name: r.to_company }
    }));

    res.json({ items: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = CreateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; ')
        }
      });
    }

    const data = parsed.data;
    if (data.from_company === data.to_company) {
      return res.status(400).json({
        error: { code: 'INVALID_TARGET', message: 'Cannot send a connection request to your own company.' }
      });
    }

    const [fromCo, toCo] = await Promise.all([
      getCompanyById(data.from_company),
      getCompanyById(data.to_company)
    ]);

    if (!fromCo || !toCo) {
      return res.status(404).json({
        error: { code: 'COMPANY_NOT_FOUND', message: 'Sender or recipient company does not exist.' }
      });
    }

    const id = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const created = await createRequest({
      id,
      from_company: data.from_company,
      to_company: data.to_company,
      direction: data.direction,
      need_id: data.need_id,
      offer_id: data.offer_id,
      match_snapshot: data.match_snapshot,
      message: data.message,
      status: 'requested',
      timeline: [
        {
          at: new Date(),
          status: 'requested',
          note: `Connection request sent by ${fromCo.name}`,
          actor_company: fromCo.id
        }
      ]
    });

    res.status(201).json({
      request: {
        ...created,
        from_company_info: { id: fromCo.id, name: fromCo.name, city: fromCo.city, state: fromCo.state, industry: fromCo.industry },
        to_company_info: { id: toCo.id, name: toCo.name, city: toCo.city, state: toCo.state, industry: toCo.industry }
      }
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const parsed = PatchRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; ')
        }
      });
    }

    const updated = await updateRequestStatus(req.params.id, parsed.data);
    if (!updated) {
      return res.status(404).json({
        error: { code: 'REQUEST_NOT_FOUND', message: `Request "${req.params.id}" not found.` }
      });
    }

    res.json({ request: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
