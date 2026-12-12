import { cachedFetch, DEMO_VIEWERS, store, syncSessionCompany } from '../api.js';
import { icon } from '../icons.js';
import { esc, initials, setPageMeta, showToast, trustDotsHtml } from '../ui.js';

export async function renderLogin({ router }) {
  setPageMeta('Sign in / Switch Company', 'Choose which MSME account to sign in as in DealFlow demo mode.');

  let allCompanies = [];
  try {
    const res = await cachedFetch('/api/companies?limit=150');
    allCompanies = res.items || [];
  } catch {
    allCompanies = DEMO_VIEWERS.map((d) => ({ ...d, industry: 'MSME', needs: [], offers: [], certifications: [] }));
  }

  const featuredIds = new Set(DEMO_VIEWERS.map((v) => v.id));
  const featured = DEMO_VIEWERS.map((v) => allCompanies.find((c) => c.id === v.id) || v);
  const others = allCompanies.filter((c) => !featuredIds.has(c.id));

  let search = '';
  const app = document.getElementById('app');

  app.innerHTML = `
    <div class="login-shell">
      <header class="landing-nav" style="margin-bottom:28px;">
        <a href="/" class="brand-link" style="font-size:1.15rem;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:var(--ink);color:#fff;">
            ${icon('logo', 20)}
          </span>
          <span>DealFlow</span>
        </a>
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="badge badge-accent">Demo authentication (Mocked)</span>
          <a href="/dashboard" class="btn btn-secondary btn-sm">Back to workspace</a>
        </div>
      </header>

      <main id="main-content" style="max-width:1280px;width:100%;margin:0 auto;animation:pageEnter 280ms var(--ease) both;" tabindex="-1">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:22px;">
          <div>
            <h1>Sign in as an MSME</h1>
            <p class="muted" style="margin:6px 0 0;">Authentication is mocked via a session cookie so you can switch between buyers, sellers, and collaborators in one click.</p>
          </div>
          <div style="min-width:260px;flex:0 1 340px;">
            <label for="login-search" class="sr-only">Filter companies to sign in as</label>
            <input id="login-search" class="input" type="text" placeholder="Search 134 companies by name, city, industry..." value="" />
          </div>
        </div>

        <div id="login-results" aria-live="polite"></div>
      </main>
    </div>
  `;

  const resultsEl = app.querySelector('#login-results');
  const searchInput = app.querySelector('#login-search');

  function renderCards() {
    const q = search.trim().toLowerCase();
    const filteredOthers = q
      ? others.filter((c) => `${c.name} ${c.city} ${c.state} ${c.industry || ''}`.toLowerCase().includes(q))
      : others.slice(0, 12);

    const filteredFeatured = q
      ? featured.filter((c) => `${c.name} ${c.city} ${c.state} ${c.industry || ''}`.toLowerCase().includes(q))
      : featured;

    resultsEl.innerHTML = `
      <section style="margin-bottom:28px;">
        <h2 style="font-size:1.05rem;margin-bottom:12px;">Quick demo accounts (Track 1 scenario)</h2>
        ${
          filteredFeatured.length === 0
            ? '<p class="small muted">No starter accounts match your search.</p>'
            : `<div class="login-grid">
                ${filteredFeatured
                  .map((c, idx) => {
                    const active = c.id === store.activeCompanyId;
                    return `
                      <button type="button" class="login-company-card stagger-in ${active ? 'active' : ''}" style="animation-delay:${idx * 35}ms" data-login-id="${esc(c.id)}" data-testid="login-card-${esc(c.id)}">
                        <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                          <div style="display:flex;gap:10px;align-items:center;">
                            <span class="avatar-circle">${esc(initials(c.name))}</span>
                            <div>
                              <strong style="color:var(--ink);">${esc(c.name)}</strong>
                              <div class="xs muted">${esc(c.city)}, ${esc(c.state)}</div>
                            </div>
                          </div>
                          ${active ? '<span class="badge badge-success xs">Active</span>' : ''}
                        </div>
                        <div class="xs muted">${esc(c.industry || 'MSME')} · ${(c.needs || []).length} needs · ${(c.offers || []).length} offers</div>
                        <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:auto;">
                          ${c.trust ? trustDotsHtml(c.trust.dots, c.trust.total) : '<span class="xs muted">Starter account</span>'}
                          <span class="xs" style="color:var(--accent);font-weight:600;">Sign in ${icon('arrowRight', 13)}</span>
                        </div>
                      </button>`;
                  })
                  .join('')}
              </div>`
        }
      </section>

      <section>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="font-size:1.05rem;">${q ? `Matching companies (${filteredOthers.length})` : `More synthetic MSMEs (${others.length} total)`}</h2>
          <a href="/start" class="btn btn-primary btn-sm">+ Onboard new company via plain text</a>
        </div>
        ${
          filteredOthers.length === 0
            ? '<p class="small muted">No other companies match your search.</p>'
            : `<div class="login-grid">
                ${filteredOthers
                  .map(
                    (c, idx) => `
                    <button type="button" class="login-company-card stagger-in ${c.id === store.activeCompanyId ? 'active' : ''}" style="animation-delay:${Math.min(idx, 8) * 30}ms" data-login-id="${esc(c.id)}">
                      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                        <div style="display:flex;gap:10px;align-items:center;">
                          <span class="avatar-circle">${esc(initials(c.name))}</span>
                          <div>
                            <strong style="color:var(--ink);">${esc(c.name)}</strong>
                            <div class="xs muted">${esc(c.city)}, ${esc(c.state)}</div>
                          </div>
                        </div>
                        ${c.id === store.activeCompanyId ? '<span class="badge badge-success xs">Active</span>' : ''}
                      </div>
                      <div class="xs muted">${esc(c.industry)} · ${(c.needs || []).length} needs · ${(c.offers || []).length} offers</div>
                      <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:auto;">
                        ${trustDotsHtml(c.trust?.dots, c.trust?.total)}
                        <span class="xs" style="color:var(--accent);font-weight:600;">Sign in ${icon('arrowRight', 13)}</span>
                      </div>
                    </button>`
                  )
                  .join('')}
              </div>`
        }
      </section>
    `;

    resultsEl.querySelectorAll('[data-login-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.loginId;
        btn.disabled = true;
        try {
          const co = await syncSessionCompany(id);
          showToast(`Signed in as ${co.name} (${co.city})`, 'success');
          await router.navigate('/dashboard');
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });
  }

  searchInput.addEventListener('input', () => {
    search = searchInput.value;
    renderCards();
  });

  renderCards();
}
