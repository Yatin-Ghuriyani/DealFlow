export const DEMO_VIEWERS = [
  { id: 'c001', name: 'Sharma Foods', city: 'Bhopal', state: 'Madhya Pradesh' },
  { id: 'c004', name: 'Malwa Crunch', city: 'Ujjain', state: 'Madhya Pradesh' },
  { id: 'c002', name: 'Narmada Flexipack', city: 'Indore', state: 'Madhya Pradesh' },
  { id: 'c005', name: 'Vindhya Logistics', city: 'Jabalpur', state: 'Madhya Pradesh' },
  { id: 'c006', name: 'RouteGrid Technologies', city: 'Pune', state: 'Maharashtra' }
];

const DEMO_STEPS_KEY = 'dealflow_demo_steps_v1';
const SAVED_KEY = 'dealflow_saved_matches_v1';
const PLAN_KEY = 'dealflow_plan_v1';

function loadSet(key) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  } catch {
    return new Set();
  }
}

function saveSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // ignore storage quota errors
  }
}

export const store = {
  activeCompanyId: 'c001',
  activeCompany: null,
  unreadInboxCount: 0,
  demoGuideOpen: false,
  demoStepsDone: loadSet(DEMO_STEPS_KEY),
  savedMatches: loadSet(SAVED_KEY),
  plan: localStorage.getItem(PLAN_KEY) || 'free',
  extraRequests: 0
};

export function markDemoStep(stepNum) {
  store.demoStepsDone.add(Number(stepNum));
  saveSet(DEMO_STEPS_KEY, store.demoStepsDone);
}

export function clearDemoSteps() {
  store.demoStepsDone.clear();
  saveSet(DEMO_STEPS_KEY, store.demoStepsDone);
}

export function toggleSavedMatch(companyId) {
  if (store.savedMatches.has(companyId)) store.savedMatches.delete(companyId);
  else store.savedMatches.add(companyId);
  saveSet(SAVED_KEY, store.savedMatches);
  return store.savedMatches.has(companyId);
}

export function setDemoPlan(planName) {
  store.plan = planName;
  try {
    localStorage.setItem(PLAN_KEY, planName);
  } catch {}
}

// Fast in-memory GET cache (cleared automatically on any mutating request)
const responseCache = new Map();
const inflightRequests = new Map();

export function invalidateApiCache() {
  responseCache.clear();
}

export async function apiFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    invalidateApiCache();
  }

  const opts = {
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    ...options
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const resp = await fetch(url, opts);
  const text = await resp.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: { code: 'BAD_RESPONSE', message: text || 'Invalid server response' } };
  }
  if (!resp.ok) {
    const msg = data?.error?.message || `Request failed (${resp.status})`;
    const err = new Error(msg);
    err.status = resp.status;
    err.code = data?.error?.code || 'API_ERROR';
    throw err;
  }
  return data;
}

export async function cachedFetch(url, { ttlMs = 45000, force = false } = {}) {
  const now = Date.now();
  if (!force) {
    const hit = responseCache.get(url);
    if (hit && now - hit.ts < ttlMs) {
      return hit.data;
    }
  }
  if (inflightRequests.has(url)) {
    return inflightRequests.get(url);
  }
  const p = apiFetch(url)
    .then((data) => {
      responseCache.set(url, { ts: Date.now(), data });
      inflightRequests.delete(url);
      return data;
    })
    .catch((err) => {
      inflightRequests.delete(url);
      throw err;
    });
  inflightRequests.set(url, p);
  return p;
}

export function prefetchUrl(url) {
  if (!responseCache.has(url) && !inflightRequests.has(url)) {
    cachedFetch(url).catch(() => {});
  }
}

export async function syncSessionCompany(forceId = null, { forceRefresh = false } = {}) {
  // Fast path: if already booted and not switching/forcing, return immediately (0ms!)
  if (!forceId && !forceRefresh && store.activeCompany) {
    return store.activeCompany;
  }

  if (forceId) {
    await apiFetch('/api/session', { method: 'POST', body: { company_id: forceId } });
    store.activeCompanyId = forceId;
  }

  const boot = await apiFetch(
    `/api/bootstrap${forceId ? `?companyId=${encodeURIComponent(forceId)}` : ''}`
  );
  store.activeCompanyId = boot.company_id || 'c001';
  store.activeCompany = boot.company;
  store.unreadInboxCount = boot.unread_inbox_count || 0;
  return store.activeCompany;
}
