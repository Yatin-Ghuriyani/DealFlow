import { cachedFetch, store } from '../api.js';
import { icon } from '../icons.js';
import { esc, formatINR, initials, renderAppShell, setPageMeta, trustDotsHtml } from '../ui.js';

export async function renderCompanyDetail({ router, params }) {
  const companyId = params.id;
  let res;
  try {
    res = await cachedFetch(`/api/companies/${encodeURIComponent(companyId)}`);
  } catch {
    renderAppShell({
      currentPath: '/explore',
      router,
      pageHtml: `<div class="empty-state"><h1>Company not found</h1><p class="muted">No profile matches ID "${esc(companyId)}".</p><a href="/explore" class="btn btn-primary btn-sm">Browse companies</a></div>`
    });
    return;
  }

  const c = res.company;
  setPageMeta(c.name, `${c.industry} in ${c.city}, ${c.state}`);

  let explanationHtml = '';
  if (store.activeCompanyId && store.activeCompanyId !== c.id) {
    try {
      const exp = await cachedFetch(`/api/matches/${encodeURIComponent(store.activeCompanyId)}/explain/${encodeURIComponent(c.id)}?direction=need`);
      const m = exp.explanation;
      explanationHtml = `
        <section class="card" style="margin-top:18px;" aria-label="Fit against your active company">
          <div class="card-header">
            <h2>How ${esc(c.name)} fits ${esc(store.activeCompany?.name)}</h2>
            ${m.eligible ? `<span class="badge badge-success">Eligible · ${m.score}/100</span>` : `<span class="badge badge-danger">Excluded (${m.excluded_reasons.length})</span>`}
          </div>
          <ul class="check-list">
            ${(m.checks || [])
              .map((chk) => `<li class="check-item ${chk.status}"><strong>${esc(chk.label)}:</strong> <span>${esc(chk.detail)}</span></li>`)
              .join('')}
          </ul>
        </section>`;
    } catch {
      explanationHtml = '';
    }
  }

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-row">
        <div class="page-header-left">
          <a href="/explore" class="icon-btn" aria-label="Back to explore">${icon('arrowLeft')}</a>
          <span class="avatar-circle lg">${esc(initials(c.name))}</span>
          <div>
            <h1>${esc(c.name)}</h1>
            <p class="muted small" style="margin:2px 0 0;">${esc(c.industry)} · ${esc(c.city)}, ${esc(c.state)} · ${c.employees} employees (${esc(c.size_band)})</p>
          </div>
        </div>
        <div class="page-header-meta">
          ${trustDotsHtml(c.trust?.dots, c.trust?.total)}
          <span class="badge badge-accent">Trust ${c.trust?.total}/100</span>
          <span class="badge">Synthetic profile</span>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:18px;align-items:start;">
      <div style="display:flex;flex-direction:column;gap:18px;">
        <section class="card">
          <h2 style="margin-bottom:10px;">Capabilities &amp; Offers (${c.offers?.length || 0})</h2>
          ${(c.offers || [])
            .map(
              (o) => `
              <div style="padding:12px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;background:var(--bg);">
                <strong style="color:var(--ink);">${esc(o.title)}</strong>
                <p class="small muted" style="margin:4px 0 8px;">${esc(o.description)}</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${o.min_order ? `<span class="chip xs">MOQ: ${esc(o.min_order)}</span>` : ''}
                  ${o.monthly_capacity ? `<span class="chip xs">Capacity: ${esc(o.monthly_capacity)}</span>` : ''}
                  ${o.price_range?.length === 2 ? `<span class="chip xs">Price: ${formatINR(o.price_range[0])}–${formatINR(o.price_range[1])}</span>` : ''}
                  <span class="chip xs">Regions: ${esc((o.regions_served || []).join(', '))}</span>
                </div>
              </div>`
            )
            .join('') || '<p class="small muted">No offers listed.</p>'}

          <h2 style="margin:16px 0 10px;">Requirements &amp; Needs (${c.needs?.length || 0})</h2>
          ${(c.needs || [])
            .map(
              (n) => `
              <div style="padding:12px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px;background:var(--bg);">
                <strong style="color:var(--ink);">${esc(n.title)}</strong>
                <p class="small muted" style="margin:4px 0 8px;">${esc(n.description)}</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${n.quantity ? `<span class="chip xs">Qty: ${esc(n.quantity)}</span>` : ''}
                  ${n.delivery_region ? `<span class="chip xs">Delivery: ${esc(n.delivery_region)}</span>` : ''}
                  ${n.budget_range?.length === 2 ? `<span class="chip xs">Budget: ${formatINR(n.budget_range[0])}–${formatINR(n.budget_range[1])}</span>` : ''}
                  ${(n.required_certifications || []).map((rc) => `<span class="badge badge-warn xs">Requires ${esc(rc)}</span>`).join('')}
                </div>
              </div>`
            )
            .join('') || '<p class="small muted">No active buying needs listed.</p>'}
        </section>

        ${explanationHtml}
      </div>

      <aside class="card" aria-label="Trust score breakdown">
        <div class="card-header">
          <h2>Trust breakdown</h2>
          <span class="badge badge-accent">${c.trust?.total}/100</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px;">
          ${(c.trust?.breakdown || [])
            .map((b) => {
              const pct = Math.round((b.score / Math.max(1, b.max)) * 100);
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:3px;">
                    <span>${esc(b.label)} ${b.badge ? `<span class="badge xs">${esc(b.badge)}</span>` : ''}</span>
                    <strong class="tabular">${b.score} / ${b.max}</strong>
                  </div>
                  <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                  <div class="xs muted" style="margin-top:2px;">${esc(b.detail)}</div>
                </div>`;
            })
            .join('')}
        </div>
        <div class="chip xs" style="width:100%;justify-content:center;">${esc(c.trust?.disclaimer || '')}</div>
        <div style="margin-top:14px;font-size:0.82rem;" class="muted">
          <div>Contact (synthetic): <code>${esc(c.contact_email)}</code></div>
          <div>Source: <code>${esc(c.source)}</code></div>
        </div>
      </aside>
    </div>
  `;

  renderAppShell({ currentPath: '/explore', router, pageHtml });
}
