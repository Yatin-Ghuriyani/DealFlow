import { Router } from 'express';
import { performance } from 'node:perf_hooks';
import { Company } from '../models/Company.js';
import { buildCorpusIdf, matchCompany } from '../services/matcher.js';

const router = Router();

router.get('/:companyId', async (req, res, next) => {
  try {
    const t0 = performance.now();
    const { companyId } = req.params;
    const {
      direction = 'need',
      itemId = '',
      state = '',
      city = '',
      industry = '',
      size_band = '',
      certifications = '',
      min_trust = '',
      verified_only = '',
      max_budget = ''
    } = req.query;

    const allCompanies = await Company.find({}).lean();
    const sourceCompany = allCompanies.find((c) => c.id === companyId);
    if (!sourceCompany) {
      return res.status(404).json({
        error: { code: 'COMPANY_NOT_FOUND', message: `Company "${companyId}" not found.` }
      });
    }

    const certList = String(certifications || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const filters = {
      state: state ? String(state) : '',
      city: city ? String(city) : '',
      industry: industry ? String(industry) : '',
      size_band: size_band ? String(size_band) : '',
      certifications: certList,
      min_trust: min_trust ? Number(min_trust) : 0,
      verified_only: verified_only === 'true',
      max_budget: max_budget ? Number(max_budget) : null
    };

    const idf = buildCorpusIdf(allCompanies);
    const result = matchCompany(sourceCompany, allCompanies, {
      direction: direction === 'offer' ? 'offer' : 'need',
      itemId: String(itemId || ''),
      filters,
      idf
    });

    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));

    res.json({
      company: {
        id: sourceCompany.id,
        name: sourceCompany.name,
        city: sourceCompany.city,
        state: sourceCompany.state,
        industry: sourceCompany.industry,
        certifications: sourceCompany.certifications,
        needs: sourceCompany.needs,
        offers: sourceCompany.offers
      },
      ...result,
      elapsed_ms: elapsedMs,
      active_filters: filters
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:companyId/explain/:otherId', async (req, res, next) => {
  try {
    const { companyId, otherId } = req.params;
    const { direction = 'need', itemId = '' } = req.query;

    const allCompanies = await Company.find({}).lean();
    const sourceCompany = allCompanies.find((c) => c.id === companyId);
    const otherCompany = allCompanies.find((c) => c.id === otherId);

    if (!sourceCompany || !otherCompany) {
      return res.status(404).json({
        error: { code: 'COMPANY_NOT_FOUND', message: 'One or both companies not found.' }
      });
    }

    const result = matchCompany(sourceCompany, allCompanies, {
      direction: direction === 'offer' ? 'offer' : 'need',
      itemId: String(itemId || '')
    });

    const match =
      result.matches.find((m) => m.company_id === otherId) ||
      result.excluded.find((m) => m.company_id === otherId);

    if (!match) {
      return res.status(404).json({
        error: { code: 'EXPLANATION_UNAVAILABLE', message: 'No comparable item found between these companies.' }
      });
    }

    res.json({
      company_id: companyId,
      other_id: otherId,
      direction: result.direction,
      active_item: result.active_item,
      explanation: match
    });
  } catch (err) {
    next(err);
  }
});

export default router;
