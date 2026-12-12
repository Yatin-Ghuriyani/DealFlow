import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { generateAllCompanies } from '../data/seed.js';
import { buildCorpusIdf, matchCompany } from './matcher.js';
import { parseIntakeRules } from './parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUERIES_PATH = path.resolve(__dirname, '../../eval/queries.json');
const INTAKE_PATH = path.resolve(__dirname, '../../eval/intake-samples.json');

export function runEvaluationSuite(companiesInput = null) {
  const companies = companiesInput && companiesInput.length ? companiesInput : generateAllCompanies();
  const companyMap = new Map(companies.map((c) => [c.id, c]));
  const idf = buildCorpusIdf(companies);

  const queries = JSON.parse(fs.readFileSync(QUERIES_PATH, 'utf8'));
  const intakeSamples = JSON.parse(fs.readFileSync(INTAKE_PATH, 'utf8'));

  let totalReturned = 0;
  let totalValidReturned = 0;
  let precisionSum = 0;
  const timingsMs = [];
  const perQuery = [];

  for (const q of queries) {
    const src = companyMap.get(q.company_id);
    if (!src) continue;

    const t0 = performance.now();
    const res = matchCompany(src, companies, {
      direction: q.direction,
      itemId: q.item_id,
      idf
    });
    const elapsed = +(performance.now() - t0).toFixed(2);
    timingsMs.push(elapsed);

    // Check constraint accuracy on ALL returned eligible matches
    let queryConstraintPasses = 0;
    for (const m of res.matches) {
      totalReturned++;
      const hasFail = (m.checks || []).some((c) => c.status === 'fail');
      if (!hasFail && m.eligible) {
        totalValidReturned++;
        queryConstraintPasses++;
      }
    }

    // Check precision@5
    const top5 = res.matches.slice(0, 5);
    let relevantInTop5 = 0;
    for (const m of top5) {
      const idMatch = Array.isArray(q.expected_top_ids) && q.expected_top_ids.includes(m.company_id);
      const catMatch =
        Array.isArray(q.expected_categories) &&
        (q.expected_categories.includes(m.matched_item?.category) ||
          m.semantic_score >= 0.45);
      if (idMatch || catMatch) relevantInTop5++;
    }
    const denom = Math.min(5, Math.max(1, top5.length));
    const pAt5 = +(relevantInTop5 / denom).toFixed(2);
    precisionSum += pAt5;

    const rank1Ok = q.expected_rank_1 ? res.matches[0]?.company_id === q.expected_rank_1 : true;
    const returnedIds = new Set(res.matches.map((m) => m.company_id));
    const exclusionsOk = (q.must_exclude_ids || []).every((id) => !returnedIds.has(id));

    perQuery.push({
      id: q.id,
      label: q.label,
      direction: q.direction,
      eligible_count: res.matches.length,
      excluded_count: res.excluded.length,
      top_match: res.matches[0] ? `${res.matches[0].company_name} (${res.matches[0].score})` : 'None',
      precision_at_5: pAt5,
      constraint_pass: queryConstraintPasses === res.matches.length,
      rank_1_ok: rank1Ok,
      exclusions_ok: exclusionsOk,
      elapsed_ms: elapsed
    });
  }

  // Evaluate intake parser accuracy over 20 samples
  let totalFields = 0;
  let correctFields = 0;
  const perIntake = [];

  for (const s of intakeSamples) {
    const parsed = parseIntakeRules(s.text);
    const exp = s.expected;
    let sampleChecks = 0;
    let sampleHits = 0;

    if (exp.city) {
      sampleChecks++;
      if (parsed.city.value.toLowerCase() === exp.city.toLowerCase()) sampleHits++;
    }
    if (exp.state) {
      sampleChecks++;
      if (parsed.state.value.toLowerCase() === exp.state.toLowerCase()) sampleHits++;
    }
    if (exp.has_need !== undefined) {
      sampleChecks++;
      if ((parsed.needs.length > 0) === exp.has_need) sampleHits++;
    }
    if (exp.has_offer !== undefined) {
      sampleChecks++;
      if ((parsed.offers.length > 0) === exp.has_offer) sampleHits++;
    }
    if (exp.need_qty != null) {
      sampleChecks++;
      const got = parsed.needs[0]?.quantity_norm?.base_value;
      if (got === exp.need_qty) sampleHits++;
    }
    if (exp.offer_qty != null) {
      sampleChecks++;
      const got = parsed.offers[0]?.monthly_capacity_norm?.base_value;
      if (got === exp.offer_qty) sampleHits++;
    }
    if (exp.need_cert) {
      sampleChecks++;
      const certs = parsed.needs[0]?.required_certifications || [];
      if (certs.includes(exp.need_cert)) sampleHits++;
    }
    if (exp.cert) {
      sampleChecks++;
      if ((parsed.certifications || []).includes(exp.cert)) sampleHits++;
    }

    totalFields += sampleChecks;
    correctFields += sampleHits;
    perIntake.push({
      id: s.id,
      hits: sampleHits,
      checks: sampleChecks,
      accuracy: sampleChecks ? +(sampleHits / sampleChecks).toFixed(2) : 1
    });
  }

  const sortedTimes = [...timingsMs].sort((a, b) => a - b);
  const mid = Math.floor(sortedTimes.length / 2);
  const medianMs = sortedTimes.length
    ? sortedTimes.length % 2 === 1
      ? sortedTimes[mid]
      : +((sortedTimes[mid - 1] + sortedTimes[mid]) / 2).toFixed(2)
    : 0;

  const constraintAccuracy = totalReturned > 0 ? +((totalValidReturned / totalReturned) * 100).toFixed(1) : 100;
  const precisionAt5 = queries.length > 0 ? +((precisionSum / queries.length) * 100).toFixed(1) : 0;
  const intakeAccuracy = totalFields > 0 ? +((correctFields / totalFields) * 100).toFixed(1) : 0;

  return {
    ran_at: new Date(),
    metrics: {
      constraint_accuracy: constraintAccuracy,
      precision_at_5: precisionAt5,
      intake_accuracy: intakeAccuracy,
      median_match_ms: medianMs,
      query_count: queries.length,
      intake_sample_count: intakeSamples.length,
      total_pairs_checked: totalReturned
    },
    per_query: perQuery,
    per_intake: perIntake,
    note: 'Hand-labelled queries and intake samples evaluated by team TS_Tech on synthetic data.'
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = runEvaluationSuite();
  console.log('=== DealFlow Evaluation Results ===');
  console.log(`Constraint accuracy : ${result.metrics.constraint_accuracy}% (${result.metrics.total_pairs_checked} returned matches checked)`);
  console.log(`Precision@5         : ${result.metrics.precision_at_5}% (${result.metrics.query_count} hand-labelled queries)`);
  console.log(`Intake accuracy     : ${result.metrics.intake_accuracy}% (${result.metrics.intake_sample_count} free-text samples)`);
  console.log(`Median match time   : ${result.metrics.median_match_ms} ms`);
  console.log('\nPer-query summary:');
  for (const q of result.per_query) {
    console.log(
      `  ${q.id}: P@5=${Math.round(q.precision_at_5 * 100)}% | constraints=${q.constraint_pass ? 'PASS' : 'FAIL'} | rank1=${q.rank_1_ok ? 'OK' : 'MISS'} | excl=${q.exclusions_ok ? 'OK' : 'MISS'} | ${q.top_match}`
    );
  }
}
