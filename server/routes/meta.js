import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { isDBConnected } from '../db.js';
import { seedDatabase } from '../data/seed.js';
import { computeTrustScore } from '../services/trust.js';
import { generateIntro } from '../services/intro.js';
import { runEvaluationSuite } from '../services/evaluation.js';
import { buildCorpusIdf, matchCompany } from '../services/matcher.js';
import {
  countCompanies,
  countRequests,
  getAllCompanies,
  getCompaniesByIds,
  getCompanyById,
  getLatestEvalRun,
  getStorageMode,
  listRequests,
  resetMemoryDemo,
  saveEvalRun
} from '../services/repo.js';

const router = Router();

const llmLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many AI polish requests. Please wait a minute.' } }
});

router.get('/health', async (req, res) => {
  const dbUp = isDBConnected();
  const [companyCount, requestCount] = await Promise.all([countCompanies(), countRequests()]);
  res.status(200).json({
    status: 'ok',
    database: dbUp ? 'connected' : 'in-memory-fallback',
    storage_mode: getStorageMode(),
    companies: companyCount,
    requests: requestCount,
    llm_configured: Boolean(config.llmApiKey),
    uptime_seconds: Math.round(process.uptime())
  });
});

router.get('/meta', async (req, res, next) => {
  try {
    const companies = await getAllCompanies();
    const totalNeeds = companies.reduce((acc, c) => acc + (c.needs?.length || 0), 0);
    const totalOffers = companies.reduce((acc, c) => acc + (c.offers?.length || 0), 0);
    const latestEval = await getLatestEvalRun();

    res.json({
      product: config.appName,
      version: config.version,
      team: 'TS_Tech',
      storage_mode: getStorageMode(),
      counts: {
        companies: companies.length,
        needs: totalNeeds,
        offers: totalOffers,
        industries: new Set(companies.map((c) => c.industry)).size,
        states: new Set(companies.map((c) => c.state)).size
      },
      features: [
        'Plain-language structured intake with confidence & highlighted spans',
        'Hard-constraint exclusion (region, certification, MOQ, budget, relevance >= 0.30)',
        'Two-sided bidirectional matching & reciprocal fit bonus',
        'Inspectable 0-100 score breakdown and "Why not?" panel',
        'Unit, Indian currency, and per-vehicle normalisation',
        'Trust score breakdown with simulated/synthetic disclosures',
        'Connection requests with editable generated intros & Kanban deal pipeline'
      ],
      mocked_parts: [
        'Authentication (session cookie company switcher on /login, Demo mode)',
        'Company registry verification (simulated check)',
        'Response rate & reply hours (synthetic data)',
        'Payments, invoices & plan upgrades (mocked checkout)',
        'Email delivery (requests stored in-app without outbound email)',
        'All company records (100% synthetic)'
      ],
      last_eval: latestEval
        ? { ran_at: latestEval.ran_at, metrics: latestEval.metrics }
        : null,
      pages: [
        '/', '/login', '/start', '/dashboard', '/matches', '/explore', '/company/:id',
        '/requests', '/pipeline', '/pricing', '/evaluation', '/about', '/judging', '/api-docs'
      ]
    });
  } catch (err) {
    next(err);
  }
});

router.get('/session', async (req, res) => {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)dealflow_company=([^;]+)/);
  const companyId = match ? decodeURIComponent(match[1]) : 'c001';
  res.json({ company_id: companyId });
});

router.get('/bootstrap', async (req, res, next) => {
  try {
    const cookieHeader = req.headers.cookie || '';
    const match = cookieHeader.match(/(?:^|;\s*)dealflow_company=([^;]+)/);
    let companyId = String(req.query.companyId || (match ? decodeURIComponent(match[1]) : 'c001'));
    let company = await getCompanyById(companyId);
    if (!company) {
      companyId = 'c001';
      company = await getCompanyById('c001');
    }
    const inbox = await listRequests({ companyId, box: 'in' });
    const unread = inbox.filter((r) => r.status === 'requested').length;
    res.json({
      company_id: companyId,
      company: company ? { ...company, trust: computeTrustScore(company) } : null,
      unread_inbox_count: unread
    });
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard/:companyId', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const allCompanies = await getAllCompanies();
    const company = allCompanies.find((c) => c.id === companyId);
    if (!company) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: `Company "${companyId}" not found.` } });
    }

    const idf = buildCorpusIdf(allCompanies);
    const needRes = matchCompany(company, allCompanies, { direction: 'need', idf });
    const offerRes = matchCompany(company, allCompanies, { direction: 'offer', idf });
    const reqs = await listRequests({ companyId, box: 'all' });

    const sentCount = reqs.filter((r) => r.from_company === companyId).length;
    const recvCount = reqs.filter((r) => r.to_company === companyId).length;

    const cats = ['Packaging', 'Food processing', 'Logistics', 'Software (SaaS)', 'Chemicals', 'Machinery'];
    const categorySummary = cats.map((ind) => {
      const sub = allCompanies.filter((c) => c.industry === ind);
      return {
        ind,
        needs: sub.reduce((a, c) => a + (c.needs?.length || 0), 0),
        offers: sub.reduce((a, c) => a + (c.offers?.length || 0), 0)
      };
    });

    res.json({
      company: { ...company, trust: computeTrustScore(company) },
      total_companies: allCompanies.length,
      need_matches: needRes.matches,
      offer_matches: offerRes.matches,
      stats: {
        open_needs: company.needs?.length || 0,
        matches_found: needRes.matches.length + offerRes.matches.length,
        sent_count: sentCount,
        recv_count: recvCount,
        unread_inbox: reqs.filter((r) => r.to_company === companyId && r.status === 'requested').length
      },
      category_summary: categorySummary
    });
  } catch (err) {
    next(err);
  }
});

router.post('/session', async (req, res) => {
  const companyId = String(req.body?.company_id || 'c001');
  const exists = await getCompanyById(companyId);
  if (!exists) {
    return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: `Company "${companyId}" not found.` } });
  }
  res.cookie('dealflow_company', companyId, {
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  res.json({
    company_id: companyId,
    company: { id: exists.id, name: exists.name, city: exists.city, state: exists.state }
  });
});

router.get('/trust/:companyId', async (req, res, next) => {
  try {
    const company = await getCompanyById(req.params.companyId);
    if (!company) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found.' } });
    }
    res.json({ company_id: company.id, company_name: company.name, trust: computeTrustScore(company) });
  } catch (err) {
    next(err);
  }
});

router.get('/pipeline/:companyId', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const rows = await listRequests({ companyId, box: 'all' });

    const ids = [...new Set(rows.flatMap((r) => [r.from_company, r.to_company]))];
    const companies = await getCompaniesByIds(ids);
    const map = new Map(companies.map((c) => [c.id, c]));

    const enriched = rows.map((r) => ({
      ...r,
      from_company_info: map.get(r.from_company) || { id: r.from_company, name: r.from_company },
      to_company_info: map.get(r.to_company) || { id: r.to_company, name: r.to_company }
    }));

    const columns = {
      requested: enriched.filter((r) => r.status === 'requested'),
      in_discussion: enriched.filter((r) => r.status === 'in_discussion'),
      closed_won: enriched.filter((r) => r.status === 'closed_won'),
      closed_lost: enriched.filter((r) => r.status === 'closed_lost' || r.status === 'declined')
    };

    const total = enriched.length;
    const progressed = columns.in_discussion.length + columns.closed_won.length;
    const conversionPct = total > 0 ? Math.round((progressed / total) * 100) : 0;

    res.json({
      company_id: companyId,
      columns,
      summary: {
        total,
        requested: columns.requested.length,
        in_discussion: columns.in_discussion.length,
        closed_won: columns.closed_won.length,
        closed_lost: columns.closed_lost.length,
        conversion_pct: conversionPct
      }
    });
  } catch (err) {
    next(err);
  }
});

const IntroBodySchema = z.object({
  from_company_id: z.string().min(1),
  to_company_id: z.string().min(1),
  direction: z.enum(['need', 'offer']).optional().default('need'),
  item_id: z.string().optional().default(''),
  polish_with_ai: z.boolean().optional().default(false),
  existing_draft: z.string().optional().default('')
});

router.post('/intro', llmLimiter, async (req, res, next) => {
  try {
    const parsed = IntroBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join('; ') }
      });
    }

    const { from_company_id, to_company_id, direction, item_id, polish_with_ai, existing_draft } = parsed.data;
    const allCompanies = await getAllCompanies();
    const fromCompany = allCompanies.find((c) => c.id === from_company_id);
    const toCompany = allCompanies.find((c) => c.id === to_company_id);
    if (!fromCompany || !toCompany) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found.' } });
    }

    const matchRes = matchCompany(fromCompany, allCompanies, { direction, itemId: item_id });
    const match = matchRes.matches.find((m) => m.company_id === to_company_id) || null;

    const intro = await generateIntro({
      fromCompany,
      toCompany,
      match,
      polishWithAi: polish_with_ai,
      existingDraft: existing_draft
    });

    res.json({
      ...intro,
      llm_available: Boolean(config.llmApiKey),
      match_snapshot: match
    });
  } catch (err) {
    next(err);
  }
});

router.post('/eval/run', async (req, res, next) => {
  try {
    const companies = await getAllCompanies();
    const result = runEvaluationSuite(companies);
    await saveEvalRun(result);
    res.json({ evaluation: result });
  } catch (err) {
    next(err);
  }
});

router.get('/eval/latest', async (req, res, next) => {
  try {
    let latest = await getLatestEvalRun();
    if (!latest) {
      const companies = await getAllCompanies();
      const result = runEvaluationSuite(companies);
      latest = await saveEvalRun(result);
    }
    res.json({ evaluation: latest });
  } catch (err) {
    next(err);
  }
});

router.post('/demo/reset', async (req, res, next) => {
  try {
    const resSeed = isDBConnected()
      ? await seedDatabase({ forceResetRequests: true })
      : await resetMemoryDemo();
    res.cookie('dealflow_company', 'c001', {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
    res.json({
      ok: true,
      message: 'Demo reset complete. Restored baseline companies and requests.',
      companies_seeded: resSeed.companiesSeeded,
      active_company: 'c001'
    });
  } catch (err) {
    next(err);
  }
});

router.get('/docs', (req, res) => {
  res.json({
    product: 'DealFlow REST API',
    version: config.version,
    base_url: '/api',
    error_format: { error: { code: 'STRING_CODE', message: 'Human-readable message' } },
    endpoints: [
      {
        method: 'GET',
        path: '/api/health',
        description: 'Storage mode (MongoDB or in-memory fallback), company/request counts, and uptime.',
        example_response: { status: 'ok', database: 'connected', companies: 134, requests: 2 }
      },
      {
        method: 'GET',
        path: '/api/meta',
        description: 'Platform metadata, dataset counts, mocked disclosures, and latest evaluation metrics.',
        example_response: { product: 'DealFlow', version: '1.0.0', counts: { companies: 134 } }
      },
      {
        method: 'GET',
        path: '/api/companies',
        description: 'List and filter companies with pagination (20 per page). Supports q, state, city, industry, size_band, certifications, min_trust, verified_only.',
        example_request: 'GET /api/companies?state=Madhya%20Pradesh&certifications=FSSAI&page=1&limit=20',
        example_response: { items: ['...'], pagination: { page: 1, limit: 20, total: 14, total_pages: 1 } }
      },
      {
        method: 'GET',
        path: '/api/companies/:id',
        description: 'Fetch a single company profile with computed trust breakdown.',
        example_request: 'GET /api/companies/c001',
        example_response: { company: { id: 'c001', name: 'Sharma Foods', trust: { total: 84 } } }
      },
      {
        method: 'POST',
        path: '/api/intake/parse',
        description: 'Parse plain-language business text into structured needs, offers, quantities, budgets, regions, certifications, and source spans.',
        example_request: { text: 'Sharma Foods in Bhopal needs printed food-grade pouches, 20k/month, MP, FSSAI.' },
        example_response: { draft: { parsed_by: 'rules', needs: ['...'], offers: ['...'] } }
      },
      {
        method: 'POST',
        path: '/api/companies',
        description: 'Create or update a company profile from structured intake and set active demo session cookie.',
        example_request: { name: 'Sharma Foods', city: 'Bhopal', state: 'Madhya Pradesh', needs: [], offers: [] },
        example_response: { company: { id: 'c001', name: 'Sharma Foods' } }
      },
      {
        method: 'PUT',
        path: '/api/companies/:id',
        description: 'Update company profile, needs, or offers and re-normalise units.',
        example_request: { certifications: ['FSSAI', 'ISO 9001'] },
        example_response: { company: { id: 'c001', certifications: ['FSSAI', 'ISO 9001'] } }
      },
      {
        method: 'GET',
        path: '/api/matches/:companyId',
        description: 'Run two-sided matching for a need or offer. Returns ranked eligible matches with 5-component breakdowns AND excluded near-misses with exact failed constraints.',
        example_request: 'GET /api/matches/c001?direction=need&itemId=c001_n1',
        example_response: { matches: ['...'], excluded: ['...'], counts: { eligible: 6, excluded: 127, two_way: 0 }, elapsed_ms: 34 }
      },
      {
        method: 'GET',
        path: '/api/matches/:companyId/explain/:otherId',
        description: 'Inspect detailed match or exclusion explanation between two specific companies.',
        example_request: 'GET /api/matches/c001/explain/c003?direction=need',
        example_response: { explanation: { eligible: false, excluded_reasons: ['Missing required FSSAI...', 'Minimum order 50,000 > 20,000...'] } }
      },
      {
        method: 'POST',
        path: '/api/intro',
        description: 'Generate an editable <120-word B2B introduction message (optional AI polish when LLM_API_KEY is configured).',
        example_request: { from_company_id: 'c001', to_company_id: 'c002', direction: 'need' },
        example_response: { message: 'Hello Narmada Flexipack team...', polished_by: 'rules' }
      },
      {
        method: 'POST',
        path: '/api/requests',
        description: 'Send a connection request with a frozen match snapshot and introduction message.',
        example_request: { from_company: 'c001', to_company: 'c002', match_snapshot: {}, message: '...' },
        example_response: { request: { id: 'req_123', status: 'requested' } }
      },
      {
        method: 'GET',
        path: '/api/requests',
        description: 'List inbox or outbox connection requests for a company.',
        example_request: 'GET /api/requests?companyId=c001&box=out',
        example_response: { items: ['...'] }
      },
      {
        method: 'PATCH',
        path: '/api/requests/:id',
        description: 'Update request status (requested, in_discussion, closed_won, closed_lost, declined) and append timeline note.',
        example_request: { status: 'in_discussion', note: 'Accepted by supplier' },
        example_response: { request: { id: 'req_123', status: 'in_discussion' } }
      },
      {
        method: 'GET',
        path: '/api/pipeline/:companyId',
        description: 'Fetch Kanban pipeline columns and conversion rate for a company.',
        example_request: 'GET /api/pipeline/c001',
        example_response: { columns: { requested: [], in_discussion: [], closed_won: [], closed_lost: [] }, summary: { total: 0, conversion_pct: 0 } }
      },
      {
        method: 'GET',
        path: '/api/trust/:companyId',
        description: 'Fetch 0-100 illustrative trust score breakdown.',
        example_request: 'GET /api/trust/c002',
        example_response: { trust: { total: 91, disclaimer: 'Illustrative signals, not a credit check.' } }
      },
      {
        method: 'POST',
        path: '/api/eval/run',
        description: 'Execute live evaluation across 20 queries and 20 intake samples and persist metrics.',
        example_response: { evaluation: { metrics: { constraint_accuracy: 100, precision_at_5: 94.5 } } }
      },
      {
        method: 'POST',
        path: '/api/demo/reset',
        description: 'Reset demo requests and restore baseline seeded companies.',
        example_response: { ok: true, active_company: 'c001' }
      }
    ]
  });
});

export default router;
