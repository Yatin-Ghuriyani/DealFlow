import { Router } from './router.js';
import { prefetchUrl, store, syncSessionCompany } from './api.js';

const routes = [
  { path: '/', load: () => import('./pages/landing.js').then((m) => m.renderLanding) },
  { path: '/login', load: () => import('./pages/login.js').then((m) => m.renderLogin) },
  { path: '/start', load: () => import('./pages/intake.js').then((m) => m.renderIntake) },
  { path: '/dashboard', load: () => import('./pages/dashboard.js').then((m) => m.renderDashboard) },
  { path: '/matches', load: () => import('./pages/matches.js').then((m) => m.renderMatches) },
  { path: '/explore', load: () => import('./pages/explore.js').then((m) => m.renderExplore) },
  { path: '/company/:id', load: () => import('./pages/company.js').then((m) => m.renderCompanyDetail) },
  { path: '/requests', load: () => import('./pages/requests.js').then((m) => m.renderRequests) },
  { path: '/pipeline', load: () => import('./pages/pipeline.js').then((m) => m.renderPipeline) },
  { path: '/profile', load: () => import('./pages/profile.js').then((m) => m.renderProfile) },
  { path: '/pricing', load: () => import('./pages/pricing.js').then((m) => m.renderPricing) },
  { path: '/evaluation', load: () => import('./pages/evaluation.js').then((m) => m.renderEvaluation) },
  { path: '/about', load: () => import('./pages/about.js').then((m) => m.renderAbout) },
  { path: '/judging', load: () => import('./pages/judging.js').then((m) => m.renderJudging) },
  { path: '/api-docs', load: () => import('./pages/apiDocs.js').then((m) => m.renderApiDocs) },
  { path: '/docs', load: () => import('./pages/apiDocs.js').then((m) => m.renderApiDocs) }
];

function renderDbOffline(errMessage) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div style="max-width:620px;margin:48px auto;padding:24px;">
      <div class="card">
        <span class="badge badge-danger" style="margin-bottom:10px;">Database unavailable</span>
        <h1>DealFlow cannot reach MongoDB</h1>
        <p class="muted" style="margin-top:8px;">${errMessage}</p>
        <p class="small">Start MongoDB locally (<code>docker compose up -d</code>) or set <code>MONGODB_URI</code> in your Vercel/Render Environment Variables to your MongoDB Atlas cluster, then reload.</p>
        <button type="button" class="btn btn-primary btn-sm" id="retry-boot">Retry connection</button>
      </div>
    </div>
  `;
  app.querySelector('#retry-boot').addEventListener('click', () => window.location.reload());
}

// Global '/' shortcut to focus search
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    const search = document.getElementById('sidebar-quick-search') || document.getElementById('topbar-global-search');
    if (search) {
      e.preventDefault();
      search.focus();
    }
  }
});

const router = new Router(routes, async (matched, searchParams, pathname) => {
  try {
    if (matched && matched.route.path !== '/' && matched.route.path !== '/login') {
      await syncSessionCompany();
    }
    if (!matched) {
      const notFound = await import('./pages/notFound.js').then((m) => m.renderNotFound);
      await notFound({ router, pathname });
      return;
    }
    const renderFn = await matched.route.load();
    await renderFn({ router, params: matched.params, searchParams, pathname });
  } catch (err) {
    if (err.status === 503 || err.code === 'DATABASE_UNAVAILABLE') {
      renderDbOffline(err.message);
      return;
    }
    console.error(err);
    const app = document.getElementById('app');
    app.innerHTML = `<div style="max-width:600px;margin:48px auto;padding:24px;" class="card"><h1>Something went wrong</h1><p class="muted">${err.message}</p><a href="/dashboard" class="btn btn-primary btn-sm">Back to dashboard</a></div>`;
  }
});

router.start().then(() => {
  // Warm module & data caches silently on idle so subsequent page clicks are instant
  const warm = () => {
    const cid = store.activeCompanyId || 'c001';
    prefetchUrl(`/api/dashboard/${encodeURIComponent(cid)}`);
    prefetchUrl(`/api/matches/${encodeURIComponent(cid)}?direction=need`);
    prefetchUrl(`/api/requests?companyId=${encodeURIComponent(cid)}&box=in`);
    import('./pages/dashboard.js');
    import('./pages/matches.js');
    import('./pages/explore.js');
    import('./pages/requests.js');
    import('./pages/pipeline.js');
    import('./pages/login.js');
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warm, { timeout: 1500 });
  } else {
    setTimeout(warm, 600);
  }
});
