import { cachedFetch } from '../api.js';
import { icon } from '../icons.js';
import { esc, initials, renderAppShell, setPageMeta, trustDotsHtml } from '../ui.js';

export async function renderExplore({ router, searchParams }) {
  setPageMeta('Explore MSMEs', 'Filter and search synthetic Indian MSME profiles across industries and states.');

  let state = {
    q: searchParams.get('q') || '',
    state: searchParams.get('state') || '',
    industry: searchParams.get('industry') || '',
    size_band: searchParams.get('size_band') || '',
    certifications: searchParams.get('certifications') || '',
    min_trust: searchParams.get('min_trust') || '',
    verified_only: searchParams.get('verified_only') === 'true',
    page: Number(searchParams.get('page') || 1)
  };

  async function loadCompanies() {
    const t0 = performance.now();
    const qs = new URLSearchParams();
    if (state.q) qs.set('q', state.q);
    if (state.state) qs.set('state', state.state);
    if (state.industry) qs.set('industry', state.industry);
    if (state.size_band) qs.set('size_band', state.size_band);
    if (state.certifications) qs.set('certifications', state.certifications);
    if (state.min_trust) qs.set('min_trust', state.min_trust);
    if (state.verified_only) qs.set('verified_only', 'true');
    qs.set('page', String(state.page));
    qs.set('limit', '20');
    const res = await cachedFetch(`/api/companies?${qs.toString()}`);
    return { ...res, elapsedMs: Math.max(1, Math.round(performance.now() - t0)) };
  }

  let data = await loadCompanies();

  renderAppShell({
    currentPath: '/explore',
    router,
    pageHtml: `<div id="explore-root"></div>`,
    onMount: (root) => {
      const container = root.querySelector('#explore-root');

      function draw() {
        const items = data.items || [];
        const pg = data.pagination || { page: 1, total: 0, total_pages: 1 };
        const activeFilters = [
          ['q', state.q],
          ['state', state.state],
          ['industry', state.industry],
          ['size_band', state.size_band],
          ['certifications', state.certifications],
          ['min_trust', state.min_trust],
          ['verified_only', state.verified_only ? 'true' : '']
        ].filter(([, v]) => Boolean(v));

        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
                <div>
                  <h1>Explore MSME network</h1>
                  <p class="muted small" style="margin:2px 0 0;">${pg.total} synthetic profiles found in ${data.elapsedMs} ms · Free-text search reuses DealFlow's intake parser.</p>
                </div>
              </div>
              <a href="/matches" class="btn btn-primary btn-sm">Run two-sided matcher ${icon('arrowRight', 15)}</a>
            </div>
          </div>

          <section class="card" style="margin-bottom:16px;" aria-label="Search and filter companies">
            <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:10px;margin-bottom:12px;">
              <div class="field">
                <label for="ex-q">Free-text search</label>
                <input id="ex-q" class="input" type="search" placeholder="e.g. food-safe pouches in MP, BOPP film..." value="${esc(state.q)}" />
              </div>
              <div class="field">
                <label for="ex-state">State</label>
                <select id="ex-state" class="select">
                  <option value="">All states</option>
                  ${['Madhya Pradesh', 'Gujarat', 'Maharashtra', 'Rajasthan', 'Chhattisgarh', 'Tamil Nadu', 'Karnataka', 'Telangana', 'Uttar Pradesh', 'Haryana', 'West Bengal', 'Punjab']
                    .map((s) => `<option value="${esc(s)}" ${state.state === s ? 'selected' : ''}>${esc(s)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label for="ex-industry">Industry</label>
                <select id="ex-industry" class="select">
                  <option value="">All industries</option>
                  ${['Packaging', 'Plastics and films', 'Food processing', 'Food and beverage (D2C brand)', 'FMCG distribution', 'Logistics', 'Cold chain', 'Software (SaaS)', 'Solar and energy', 'Textiles', 'Agri-inputs', 'Auto components', 'Electronics assembly', 'Printing', 'Chemicals', 'Machinery']
                    .map((ind) => `<option value="${esc(ind)}" ${state.industry === ind ? 'selected' : ''}>${esc(ind)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label for="ex-size">Size band</label>
                <select id="ex-size" class="select">
                  <option value="">Any size</option>
                  <option value="micro" ${state.size_band === 'micro' ? 'selected' : ''}>Micro (≤10)</option>
                  <option value="small" ${state.size_band === 'small' ? 'selected' : ''}>Small (11–50)</option>
                  <option value="medium" ${state.size_band === 'medium' ? 'selected' : ''}>Medium (51–250)</option>
                  <option value="large" ${state.size_band === 'large' ? 'selected' : ''}>Large (&gt;250)</option>
                </select>
              </div>
            </div>

            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:6px;">
                <label for="ex-cert" class="xs muted">Certification:</label>
                <select id="ex-cert" class="select" style="width:auto;min-height:36px;padding:4px 10px;">
                  <option value="">Any</option>
                  ${['FSSAI', 'ISO 9001', 'ISO 14001', 'ISO 27001', 'HACCP', 'GMP', 'CE', 'BIS']
                    .map((c) => `<option value="${esc(c)}" ${state.certifications === c ? 'selected' : ''}>${esc(c)}</option>`)
                    .join('')}
                </select>
              </div>

              <div style="display:flex;align-items:center;gap:6px;">
                <label for="ex-trust" class="xs muted">Min trust:</label>
                <select id="ex-trust" class="select" style="width:auto;min-height:36px;padding:4px 10px;">
                  <option value="">Any</option>
                  <option value="60" ${state.min_trust === '60' ? 'selected' : ''}>60+</option>
                  <option value="75" ${state.min_trust === '75' ? 'selected' : ''}>75+</option>
                  <option value="85" ${state.min_trust === '85' ? 'selected' : ''}>85+</option>
                </select>
              </div>

              <label class="chip" style="cursor:pointer;">
                <input type="checkbox" id="ex-verified" ${state.verified_only ? 'checked' : ''} /> Verified only
              </label>

              ${activeFilters
                .map(
                  ([k, v]) =>
                    `<span class="chip chip-removable">${esc(k)}: ${esc(v)} <button type="button" class="chip-remove-btn" data-clear="${esc(k)}" aria-label="Clear ${esc(k)}">&times;</button></span>`
                )
                .join('')}
            </div>
          </section>

          <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(320px, 1fr));gap:14px;" aria-live="polite">
            ${items
              .map(
                (c) => `
                <article class="card stagger-in" style="display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div style="display:flex;gap:10px;align-items:center;">
                      <span class="avatar-circle">${esc(initials(c.name))}</span>
                      <div>
                        <h2 style="font-size:1.02rem;"><a href="/company/${esc(c.id)}" style="color:var(--ink);">${esc(c.name)}</a></h2>
                        <div class="xs muted">${esc(c.city)}, ${esc(c.state)} · ${esc(c.industry)}</div>
                      </div>
                    </div>
                    ${trustDotsHtml(c.trust?.dots, c.trust?.total)}
                  </div>

                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <span class="chip xs">${esc(c.size_band)} (${c.employees})</span>
                    ${(c.certifications || []).map((cert) => `<span class="badge badge-success xs">${esc(cert)}</span>`).join('')}
                    ${c.registration_verified ? '<span class="badge badge-accent xs">Verified (sim)</span>' : ''}
                  </div>

                  <div class="xs">
                    <strong style="color:var(--ink);">Offers:</strong> ${esc((c.offers || []).map((o) => o.title).join('; ') || '—')}
                  </div>
                  <div class="xs">
                    <strong style="color:var(--ink);">Needs:</strong> ${esc((c.needs || []).map((n) => n.title).join('; ') || '—')}
                  </div>

                  <div style="margin-top:auto;padding-top:8px;display:flex;justify-content:space-between;align-items:center;">
                    <span class="xs muted">${c.years_active} yrs active</span>
                    <a href="/company/${esc(c.id)}" class="btn btn-secondary btn-sm">View profile</a>
                  </div>
                </article>`
              )
              .join('') || '<div class="empty-state" style="grid-column:1/-1;"><h3>No companies match these filters</h3><p class="small muted">Remove one or more filter chips above.</p></div>'}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;">
            <span class="small muted">Page ${pg.page} of ${pg.total_pages} (${pg.total} companies)</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="prev-page" ${pg.page <= 1 ? 'disabled' : ''}>Previous</button>
              <button type="button" class="btn btn-secondary btn-sm" id="next-page" ${pg.page >= pg.total_pages ? 'disabled' : ''}>Next</button>
            </div>
          </div>
        `;

        const reload = async (resetPage = true) => {
          if (resetPage) state.page = 1;
          data = await loadCompanies();
          draw();
        };

        let deb;
        const qInput = container.querySelector('#ex-q');
        qInput.addEventListener('input', () => {
          state.q = qInput.value;
          clearTimeout(deb);
          deb = setTimeout(async () => {
            await reload(true);
            const focusEl = container.querySelector('#ex-q');
            if (focusEl) {
              focusEl.focus();
              focusEl.setSelectionRange(state.q.length, state.q.length);
            }
          }, 320);
        });

        container.querySelector('#ex-state').addEventListener('change', (e) => { state.state = e.target.value; reload(); });
        container.querySelector('#ex-industry').addEventListener('change', (e) => { state.industry = e.target.value; reload(); });
        container.querySelector('#ex-size').addEventListener('change', (e) => { state.size_band = e.target.value; reload(); });
        container.querySelector('#ex-cert').addEventListener('change', (e) => { state.certifications = e.target.value; reload(); });
        container.querySelector('#ex-trust').addEventListener('change', (e) => { state.min_trust = e.target.value; reload(); });
        container.querySelector('#ex-verified').addEventListener('change', (e) => { state.verified_only = e.target.checked; reload(); });

        container.querySelectorAll('[data-clear]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const k = btn.dataset.clear;
            if (k === 'verified_only') state.verified_only = false;
            else state[k] = '';
            reload();
          });
        });

        container.querySelector('#prev-page').addEventListener('click', () => {
          if (state.page > 1) { state.page--; reload(false); }
        });
        container.querySelector('#next-page').addEventListener('click', () => {
          if (state.page < pg.total_pages) { state.page++; reload(false); }
        });
      }

      draw();
    }
  });
}
