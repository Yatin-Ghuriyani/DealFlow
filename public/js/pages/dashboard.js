import { apiFetch, store } from '../api.js';
import { icon } from '../icons.js';
import { esc, getMapPoint, initials, renderAppShell, setPageMeta, trustDotsHtml } from '../ui.js';

function renderDottedIndiaOverview(matches) {
  const countsByState = new Map();
  for (const m of matches) {
    countsByState.set(m.state, (countsByState.get(m.state) || 0) + 1);
  }
  const topStates = [...countsByState.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  // Generate subtle dot grid inside India bounds
  const dots = [];
  for (let x = 75; x <= 265; x += 14) {
    for (let y = 36; y <= 310; y += 14) {
      // Approximate diamond/peninsula mask
      const dx = (x - 155) / 105;
      const dy = (y - 165) / 145;
      if (dx * dx + dy * dy <= 0.88) {
        dots.push(`<circle cx="${x}" cy="${y}" r="2.1" fill="#D4D8E8" />`);
      }
    }
  }

  const callouts = topStates
    .map(([st, cnt], idx) => {
      const [px, py] = getMapPoint('', st);
      const boxX = Math.min(205, Math.max(8, px - 44));
      const boxY = Math.min(295, Math.max(12, py - (idx % 2 === 0 ? 32 : -10)));
      return `
        <circle cx="${px}" cy="${py}" r="5.5" fill="#4F46E5" stroke="#fff" stroke-width="2" />
        <rect x="${boxX}" y="${boxY}" width="104" height="24" rx="6" fill="#0B1B3A" />
        <text x="${boxX + 52}" y="${boxY + 15}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-family="Inter, sans-serif">${esc(st.slice(0, 13))}: ${cnt}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 320 330" width="100%" style="max-height:240px;" role="img" aria-label="Dotted map showing match concentration across India">
      ${dots.join('')}
      ${callouts}
    </svg>
  `;
}

function renderButterflyChart(companies) {
  const cats = ['Packaging', 'Food processing', 'Logistics', 'Software (SaaS)', 'Chemicals', 'Machinery'];
  const rows = cats.map((ind) => {
    const sub = companies.filter((c) => c.industry === ind);
    const needs = sub.reduce((a, c) => a + (c.needs?.length || 0), 0);
    const offers = sub.reduce((a, c) => a + (c.offers?.length || 0), 0);
    return { ind, needs, offers };
  });
  const maxVal = Math.max(1, ...rows.flatMap((r) => [r.needs, r.offers]));

  return `
    <svg viewBox="0 0 340 215" width="100%" role="img" aria-label="Butterfly bar chart comparing needs versus offers by industry">
      <text x="85" y="16" text-anchor="middle" font-size="11" fill="#4F46E5" font-weight="600">Needs</text>
      <text x="255" y="16" text-anchor="middle" font-size="11" fill="#167A55" font-weight="600">Offers</text>
      ${rows
        .map((r, i) => {
          const y = 30 + i * 30;
          const wN = Math.round((r.needs / maxVal) * 85);
          const wO = Math.round((r.offers / maxVal) * 85);
          return `
            <text x="170" y="${y + 13}" text-anchor="middle" font-size="10" fill="#26324D">${esc(r.ind.split(' ')[0])}</text>
            <rect x="${128 - wN}" y="${y + 3}" width="${wN}" height="12" rx="3" fill="#4F46E5" />
            <text x="${124 - wN}" y="${y + 13}" text-anchor="end" font-size="9.5" fill="#5A6480">${r.needs}</text>
            <rect x="212" y="${y + 3}" width="${wO}" height="12" rx="3" fill="#167A55" />
            <text x="${216 + wO}" y="${y + 13}" text-anchor="start" font-size="9.5" fill="#5A6480">${r.offers}</text>
          `;
        })
        .join('')}
    </svg>
  `;
}

function renderRadarChart(topMatch) {
  const b = topMatch?.breakdown || [
    { label: 'Semantic', score: 34, max: 40 },
    { label: 'Commercial', score: 17, max: 20 },
    { label: 'Trust', score: 14, max: 15 },
    { label: 'Reciprocity', score: 0, max: 15 },
    { label: 'Proximity', score: 7, max: 10 }
  ];

  const cx = 150;
  const cy = 115;
  const radius = 74;
  const n = 5;

  const pointAt = (idx, ratio) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * radius * ratio, cy + Math.sin(angle) * radius * ratio];
  };

  const rings = [0.25, 0.5, 0.75, 1].map((r) => {
    const pts = Array.from({ length: n }, (_, i) => pointAt(i, r).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#E3E6EF" stroke-width="1" />`;
  });

  const axes = Array.from({ length: n }, (_, i) => {
    const [x, y] = pointAt(i, 1);
    const [lx, ly] = pointAt(i, 1.24);
    const lbl = b[i]?.label?.split(' ')[0] || '';
    return `
      <line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#E3E6EF" stroke-width="1" />
      <text x="${lx}" y="${ly + 3}" text-anchor="middle" font-size="10" fill="#5A6480">${esc(lbl)}</text>
    `;
  });

  const dataPts = b
    .slice(0, 5)
    .map((item, i) => pointAt(i, Math.max(0.1, item.score / Math.max(1, item.max))).join(','))
    .join(' ');

  return `
    <svg viewBox="0 0 300 230" width="100%" role="img" aria-label="Radar chart of 5 matching factors">
      ${rings.join('')}
      ${axes.join('')}
      <polygon points="${dataPts}" fill="rgba(79, 70, 229, 0.18)" stroke="#4F46E5" stroke-width="2" />
    </svg>
  `;
}

export async function renderDashboard({ router }) {
  setPageMeta('Dashboard', 'Overview of active needs, matched suppliers, and requests.');
  const company = store.activeCompany;
  const cid = store.activeCompanyId;

  const [needRes, offerRes, reqOutRes, reqInRes, compRes] = await Promise.all([
    apiFetch(`/api/matches/${encodeURIComponent(cid)}?direction=need`),
    apiFetch(`/api/matches/${encodeURIComponent(cid)}?direction=offer`),
    apiFetch(`/api/requests?companyId=${encodeURIComponent(cid)}&box=out`),
    apiFetch(`/api/requests?companyId=${encodeURIComponent(cid)}&box=in`),
    apiFetch('/api/companies?limit=150')
  ]);

  const needMatches = needRes.matches || [];
  const offerMatches = offerRes.matches || [];
  const allMatches = [...needMatches, ...offerMatches];
  const allCompanies = compRes.items || [];

  const openNeedsCount = company?.needs?.length || 0;
  const totalMatchesFound = allMatches.length;
  const sentCount = (reqOutRes.items || []).length;
  const recvCount = (reqInRes.items || []).length;
  const completeness = company?.profile_completeness ?? 85;

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-row">
        <div class="page-header-left">
          <span class="avatar-circle lg">${esc(initials(company?.name))}</span>
          <div>
            <h1>${esc(company?.name || 'Company')} workspace</h1>
            <p class="muted small" style="margin:2px 0 0;">${esc(company?.industry)} · ${esc(company?.city)}, ${esc(company?.state)}</p>
          </div>
        </div>
        <div class="page-header-meta">
          <span class="badge badge-success">Active profile</span>
          <span class="xs muted">Trust ${esc(company?.trust?.total ?? 80)}/100</span>
          <a href="/matches?direction=need" class="btn btn-primary btn-sm">Inspect matches ${icon('arrowRight', 15)}</a>
        </div>
      </div>

      <div class="tabs-underline">
        <a href="/dashboard" class="tab-btn active">Overview</a>
        <a href="/matches?direction=need" class="tab-btn">Supplier matches (${needMatches.length})</a>
        <a href="/matches?direction=offer" class="tab-btn">Capacity buyers (${offerMatches.length})</a>
        <a href="/pipeline" class="tab-btn">Deal pipeline</a>
      </div>
    </div>

    <div class="dash-top-grid">
      <div class="stat-grid-2x2">
        <div class="card stat-card">
          <div class="stat-icon-circle">${icon('matches', 18)}</div>
          <div class="xs muted">Open needs</div>
          <div class="stat-value count-up" data-target="${openNeedsCount}">${openNeedsCount}</div>
        </div>
        <div class="card stat-card">
          <div class="stat-icon-circle">${icon('check', 18)}</div>
          <div class="xs muted">Eligible matches found</div>
          <div class="stat-value count-up" data-target="${totalMatchesFound}">${totalMatchesFound}</div>
        </div>
        <div class="card stat-card">
          <div class="stat-icon-circle">${icon('requests', 18)}</div>
          <div class="xs muted">Requests sent</div>
          <div class="stat-value count-up" data-target="${sentCount}">${sentCount}</div>
        </div>
        <div class="card stat-card">
          <div class="stat-icon-circle">${icon('bell', 18)}</div>
          <div class="xs muted">Requests received</div>
          <div class="stat-value count-up" data-target="${recvCount}">${recvCount}</div>
        </div>
      </div>

      <section class="card" aria-label="Where your matches are">
        <div class="card-header">
          <div>
            <h2>Where your matches are</h2>
            <p class="xs muted" style="margin:2px 0 0;">State concentration across ${totalMatchesFound} constraint-verified partners</p>
          </div>
          <a href="/explore" class="btn btn-secondary btn-sm">Explore all ${allCompanies.length}</a>
        </div>
        ${renderDottedIndiaOverview(allMatches)}
      </section>
    </div>

    <div class="dash-bottom-grid">
      <section class="card" aria-label="Top matches this week">
        <div class="card-header">
          <h2>Top matches this week</h2>
          <a href="/start" class="xs" style="font-weight:600;">+ Add need</a>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${allMatches
            .slice(0, 5)
            .map(
              (m) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <span class="avatar-circle">${esc(initials(m.company_name))}</span>
                  <div style="min-width:0;">
                    <a href="/company/${esc(m.company_id)}" style="font-weight:600;color:var(--ink);font-size:0.9rem;">${esc(m.company_name)}</a>
                    <div class="xs muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.city)}, ${esc(m.state)} · ${m.direction === 'offer' ? 'Buyer' : 'Supplier'}</div>
                  </div>
                </div>
                <div style="text-align:right;flex-shrink:0;">
                  <span class="badge badge-accent">${m.score}/100</span>
                  <div style="margin-top:4px;">${trustDotsHtml(m.trust?.dots, m.trust?.total)}</div>
                </div>
              </div>`
            )
            .join('') || '<div class="empty-state small">No eligible matches yet. <a href="/start">Add needs or offers</a>.</div>'}
        </div>
      </section>

      <section class="card" aria-label="Needs vs offers by category">
        <div class="card-header">
          <h2>Needs vs offers by category</h2>
        </div>
        ${renderButterflyChart(allCompanies)}
      </section>

      <section class="card" aria-label="Your fit across 5 factors">
        <div class="card-header">
          <h2>Your fit across 5 factors</h2>
        </div>
        ${renderRadarChart(allMatches[0])}
      </section>
    </div>

    <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px;">
      <section class="card" aria-label="Opportunity feed">
        <div class="card-header">
          <h2>Opportunity feed</h2>
          <span class="xs muted">Two-way &amp; new matches</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${allMatches
            .slice(0, 4)
            .map(
              (m) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg);">
                <div>
                  <strong class="small" style="color:var(--ink);">${esc(m.company_name)}</strong>
                  <div class="xs muted">${esc(m.matched_item.title)} · ${esc(m.breakdown?.[0]?.reason || '')}</div>
                </div>
                <a href="/matches?direction=${esc(m.direction)}" class="btn btn-secondary btn-sm">Inspect</a>
              </div>`
            )
            .join('')}
        </div>
      </section>

      <section class="card" aria-label="Profile completeness">
        <div class="card-header">
          <h2>Complete your profile</h2>
          <span class="badge badge-success">${completeness}%</span>
        </div>
        <div class="bar-track" style="margin-bottom:12px;">
          <div class="bar-fill success" style="width:${completeness}%"></div>
        </div>
        <p class="small muted">Adding exact monthly capacity, minimum order quantity, and certifications raises match precision and trust visibility.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <a href="/profile" class="btn btn-secondary btn-sm">Edit profile</a>
          <a href="/start" class="btn btn-ghost btn-sm">Run intake wizard</a>
        </div>
      </section>
    </div>
  `;

  renderAppShell({
    currentPath: '/dashboard',
    router,
    pageHtml,
    onMount: (root) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      root.querySelectorAll('.count-up').forEach((el) => {
        const target = Number(el.dataset.target || 0);
        if (target < 5) return;
        let step = 0;
        const totalSteps = 12;
        const timer = setInterval(() => {
          step++;
          el.textContent = String(Math.round((target * step) / totalSteps));
          if (step >= totalSteps) clearInterval(timer);
        }, 25);
      });
    }
  });
}
