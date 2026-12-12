import { isDBConnected } from '../db.js';
import { Company } from '../models/Company.js';
import { DealRequest } from '../models/Request.js';
import { EvalRun } from '../models/EvalRun.js';
import { generateAllCompanies, buildBaselineDemoRequests } from '../data/seed.js';
import { invalidateMatcherCache } from './matcher.js';

// In-memory fallback store used automatically when MongoDB is not configured or unreachable
const mem = {
  initialised: false,
  companies: new Map(),
  requests: new Map(),
  evalRuns: []
};

function ensureMemorySeeded() {
  if (mem.initialised) return;
  for (const c of generateAllCompanies()) {
    mem.companies.set(c.id, { ...c, created_at: new Date(), updated_at: new Date() });
  }
  for (const r of buildBaselineDemoRequests()) {
    mem.requests.set(r.id, { ...r, created_at: new Date(), updated_at: new Date() });
  }
  mem.initialised = true;
}

export function getStorageMode() {
  return isDBConnected() ? 'mongodb' : 'memory';
}

export async function listCompanies(filter = {}) {
  if (isDBConnected()) {
    const mongoFilter = {};
    if (filter.state) mongoFilter.state = new RegExp(`^${escapeRx(filter.state)}$`, 'i');
    if (filter.city) mongoFilter.city = new RegExp(`^${escapeRx(filter.city)}$`, 'i');
    if (filter.industry) mongoFilter.industry = new RegExp(`^${escapeRx(filter.industry)}$`, 'i');
    if (filter.size_band) mongoFilter.size_band = filter.size_band;
    if (filter.verified_only) mongoFilter.registration_verified = true;
    if (filter.certifications?.length) mongoFilter.certifications = { $all: filter.certifications };
    return Company.find(mongoFilter).sort({ id: 1 }).lean();
  }

  ensureMemorySeeded();
  let rows = [...mem.companies.values()];
  if (filter.state) rows = rows.filter((c) => c.state.toLowerCase() === filter.state.toLowerCase());
  if (filter.city) rows = rows.filter((c) => c.city.toLowerCase() === filter.city.toLowerCase());
  if (filter.industry) rows = rows.filter((c) => c.industry.toLowerCase() === filter.industry.toLowerCase());
  if (filter.size_band) rows = rows.filter((c) => c.size_band === filter.size_band);
  if (filter.verified_only) rows = rows.filter((c) => Boolean(c.registration_verified));
  if (filter.certifications?.length) {
    rows = rows.filter((c) => filter.certifications.every((cert) => (c.certifications || []).includes(cert)));
  }
  rows.sort((a, b) => a.id.localeCompare(b.id));
  return rows;
}

export async function getAllCompanies() {
  if (isDBConnected()) {
    return Company.find({}).lean();
  }
  ensureMemorySeeded();
  return [...mem.companies.values()];
}

export async function getCompanyById(id) {
  if (isDBConnected()) {
    return Company.findOne({ id }).lean();
  }
  ensureMemorySeeded();
  return mem.companies.get(id) || null;
}

export async function getCompanyByNameCi(name) {
  if (isDBConnected()) {
    return Company.findOne({ name: new RegExp(`^${escapeRx(name)}$`, 'i') }).lean();
  }
  ensureMemorySeeded();
  const lower = String(name || '').toLowerCase();
  for (const c of mem.companies.values()) {
    if (c.name.toLowerCase() === lower) return c;
  }
  return null;
}

export async function countCompanies() {
  if (isDBConnected()) {
    return Company.countDocuments();
  }
  ensureMemorySeeded();
  return mem.companies.size;
}

export async function upsertCompany(id, doc) {
  invalidateMatcherCache();
  if (isDBConnected()) {
    return Company.findOneAndUpdate({ id }, { $set: doc }, { new: true, upsert: true }).lean();
  }
  ensureMemorySeeded();
  const existing = mem.companies.get(id);
  const now = new Date();
  const saved = {
    ...(existing || {}),
    ...doc,
    id,
    created_at: existing?.created_at || now,
    updated_at: now
  };
  mem.companies.set(id, saved);
  return saved;
}

export async function getCompaniesByIds(ids) {
  if (!ids.length) return [];
  if (isDBConnected()) {
    return Company.find({ id: { $in: ids } })
      .select('id name city state industry certifications registration_verified')
      .lean();
  }
  ensureMemorySeeded();
  return ids.map((id) => mem.companies.get(id)).filter(Boolean);
}

export async function listRequests({ companyId = '', box = 'all' } = {}) {
  if (isDBConnected()) {
    const filter = {};
    if (companyId) {
      if (box === 'in') filter.to_company = companyId;
      else if (box === 'out') filter.from_company = companyId;
      else filter.$or = [{ from_company: companyId }, { to_company: companyId }];
    }
    return DealRequest.find(filter).sort({ created_at: -1 }).lean();
  }

  ensureMemorySeeded();
  let rows = [...mem.requests.values()];
  if (companyId) {
    if (box === 'in') rows = rows.filter((r) => r.to_company === companyId);
    else if (box === 'out') rows = rows.filter((r) => r.from_company === companyId);
    else rows = rows.filter((r) => r.from_company === companyId || r.to_company === companyId);
  }
  rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return rows;
}

export async function countRequests() {
  if (isDBConnected()) {
    return DealRequest.countDocuments();
  }
  ensureMemorySeeded();
  return mem.requests.size;
}

export async function createRequest(doc) {
  if (isDBConnected()) {
    const created = await DealRequest.create(doc);
    return created.toObject();
  }
  ensureMemorySeeded();
  const now = new Date();
  const saved = { ...doc, created_at: now, updated_at: now };
  mem.requests.set(saved.id, saved);
  return saved;
}

export async function updateRequestStatus(id, { status, note, actor_company }) {
  if (isDBConnected()) {
    const existing = await DealRequest.findOne({ id });
    if (!existing) return null;
    existing.status = status;
    existing.timeline.push({
      at: new Date(),
      status,
      note: note || `Moved to ${status.replace('_', ' ')}`,
      actor_company: actor_company || ''
    });
    await existing.save();
    return existing.toObject();
  }

  ensureMemorySeeded();
  const existing = mem.requests.get(id);
  if (!existing) return null;
  existing.status = status;
  existing.updated_at = new Date();
  existing.timeline = [
    ...(existing.timeline || []),
    {
      at: new Date(),
      status,
      note: note || `Moved to ${status.replace('_', ' ')}`,
      actor_company: actor_company || ''
    }
  ];
  mem.requests.set(id, existing);
  return existing;
}

export async function saveEvalRun(result) {
  if (isDBConnected()) {
    const doc = await EvalRun.create(result);
    return doc.toObject();
  }
  ensureMemorySeeded();
  mem.evalRuns.push(result);
  return result;
}

export async function getLatestEvalRun() {
  if (isDBConnected()) {
    return EvalRun.findOne({}).sort({ ran_at: -1 }).lean();
  }
  ensureMemorySeeded();
  return mem.evalRuns[mem.evalRuns.length - 1] || null;
}

export async function resetMemoryDemo() {
  invalidateMatcherCache();
  mem.initialised = false;
  mem.companies.clear();
  mem.requests.clear();
  ensureMemorySeeded();
  return { companiesSeeded: mem.companies.size };
}

function escapeRx(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
