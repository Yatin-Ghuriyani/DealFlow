import { setDemoPlan, store } from '../api.js';
import { icon } from '../icons.js';
import { esc, formatINR, openModal, renderAppShell, setPageMeta, showToast } from '../ui.js';

const TIERS = [
  {
    id: 'free',
    name: 'Free',
    monthly: 0,
    annual: 0,
    desc: 'For MSME buyers testing verified supplier discovery.',
    limit: 5,
    features: [
      '1 company profile (needs & offers)',
      '3 active buying needs',
      '5 match explanations per day',
      '3 connection requests per month',
      'Basic trust breakdown badge'
    ]
  },
  {
    id: 'growth',
    name: 'Growth',
    popular: true,
    monthly: 1499,
    annual: 1199,
    desc: 'For active manufacturers selling spare capacity and sourcing suppliers.',
    limit: 30,
    features: [
      'Unlimited active needs & offers',
      'Full constraint + 5-factor breakdown',
      '30 connection requests per month',
      'Real-time opportunity feed alerts',
      'Full Kanban deal pipeline & verified badge'
    ]
  },
  {
    id: 'scale',
    name: 'Scale',
    monthly: 4999,
    annual: 3999,
    desc: 'For industrial clusters, distributors, and multi-plant suppliers.',
    limit: 200,
    features: [
      'Multi-user team seats',
      'Priority cluster placement',
      'REST API access & webhook exports',
      '200 connection requests per month',
      'Dedicated MSME cluster onboarding'
    ]
  }
];

export async function renderPricing({ router }) {
  setPageMeta('Pricing & Business Model', 'Transparent INR plans, mocked billing preview, and DealFlow unit economics.');

  let annual = false;

  renderAppShell({
    currentPath: '/pricing',
    router,
    pageHtml: `<div id="pricing-root"></div>`,
    onMount: (root) => {
      const container = root.querySelector('#pricing-root');

      function openMockCheckout(tier) {
        const price = annual ? tier.annual : tier.monthly;
        openModal({
          title: `Upgrade to ${tier.name} (Mocked)`,
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="badge badge-warn">Payments are mocked — no real charge or card processing</div>
              <p class="small">Switch demo workspace plan to <strong>${esc(tier.name)}</strong> at <strong>${formatINR(price)}/month</strong>${annual ? ' (billed annually)' : ''}.</p>
              <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="button" class="btn btn-ghost" id="chk-cancel">Cancel</button>
                <button type="button" class="btn btn-primary" id="chk-confirm">Confirm demo upgrade</button>
              </div>
            </div>
          `,
          onMount: (panel, close) => {
            panel.querySelector('#chk-cancel').addEventListener('click', close);
            panel.querySelector('#chk-confirm').addEventListener('click', () => {
              setDemoPlan(tier.id);
              close();
              showToast(`Demo plan switched to ${tier.name} (payments are mocked)`, 'success');
              draw();
            });
          }
        });
      }

      function draw() {
        const activeTier = TIERS.find((t) => t.id === store.plan) || TIERS[0];
        const limit = activeTier.limit + store.extraRequests;
        const used = Math.min(limit, 3);
        const pct = Math.round((used / Math.max(1, limit)) * 100);
        const dashOffset = 251.2 - (251.2 * pct) / 100;
        const activePrice = annual ? activeTier.annual : activeTier.monthly;

        const months = [
          { m: 'Jul', v: 2 },
          { m: 'Aug', v: 4 },
          { m: 'Sep', v: 3 },
          { m: 'Oct', v: 5 },
          { m: 'Nov', v: 4 },
          { m: 'Dec', v: used, current: true }
        ];
        const maxM = Math.max(5, limit >= 30 ? 12 : 5);

        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
                <div>
                  <h1>Pricing, usage &amp; business model</h1>
                  <p class="muted small" style="margin:2px 0 0;">Basic buying is free. Sellers and high-volume buyers subscribe in INR. All payment UI is mocked for demo.</p>
                </div>
              </div>
              <div class="page-header-meta">
                <label class="chip" style="cursor:pointer;">
                  <input type="checkbox" id="annual-toggle" ${annual ? 'checked' : ''} /> Annual billing (save 20%)
                </label>
                <span class="badge badge-warn">Payments are mocked</span>
              </div>
            </div>
          </div>

          <div class="billing-top-grid">
            <section class="card">
              <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;">
                <svg width="108" height="108" viewBox="0 0 96 96" aria-label="${used} of ${limit} requests used this month">
                  <circle cx="48" cy="48" r="40" fill="none" stroke="var(--surface-2)" stroke-width="10" />
                  <circle cx="48" cy="48" r="40" fill="none" stroke="var(--accent)" stroke-width="10"
                    stroke-dasharray="251.2" stroke-dashoffset="${dashOffset}" stroke-linecap="round"
                    transform="rotate(-90 48 48)" />
                  <text x="48" y="46" text-anchor="middle" font-size="16" font-weight="600" fill="#0B1B3A">${used}</text>
                  <text x="48" y="60" text-anchor="middle" font-size="10" fill="#5A6480">of ${limit}</text>
                </svg>

                <div style="flex:1;min-width:190px;">
                  <span class="badge badge-success xs" style="margin-bottom:6px;">Current plan</span>
                  <h2 style="font-size:1.35rem;">${esc(activeTier.name)} · ${formatINR(activePrice)}/mo</h2>
                  <p class="xs muted" style="margin:4px 0 12px;">${used} of ${limit} requests used this month · Renews Jan 1, 2027</p>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-primary btn-sm" id="quick-upgrade-btn">Upgrade plan</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="buy-extra-btn">+ Buy extra requests</button>
                  </div>
                </div>
              </div>
            </section>

            <section class="card">
              <div class="card-header">
                <h2>6-month request usage</h2>
                <span class="xs muted">${used} used this month</span>
              </div>
              <svg viewBox="0 0 340 128" width="100%" role="img" aria-label="6-month request usage bar chart">
                ${months
                  .map((it, idx) => {
                    const x = 14 + idx * 54;
                    const h = Math.max(12, Math.round((it.v / maxM) * 80));
                    const y = 96 - h;
                    return `
                      <rect x="${x}" y="14" width="36" height="82" rx="6" fill="var(--surface-2)" />
                      <rect x="${x}" y="${y}" width="36" height="${h}" rx="6" fill="${it.current ? '#4F46E5' : '#C7CBE8'}" />
                      <text x="${x + 18}" y="114" text-anchor="middle" font-size="10" fill="${it.current ? '#0B1B3A' : '#5A6480'}" font-weight="${it.current ? '600' : '400'}">${it.m}</text>
                    `;
                  })
                  .join('')}
              </svg>
            </section>
          </div>

          <section class="pricing-tiers-grid" aria-label="Plan tiers">
            ${TIERS.map((tier) => {
              const isCurrent = store.plan === tier.id;
              const price = annual ? tier.annual : tier.monthly;
              return `
                <article class="card tier-card stagger-in ${isCurrent ? 'current' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <h2 style="font-size:1.15rem;">${esc(tier.name)}</h2>
                    ${isCurrent ? '<span class="badge badge-success">Current</span>' : tier.popular ? '<span class="badge badge-success">Most popular</span>' : ''}
                  </div>
                  <div>
                    <span class="stat-value tabular">${formatINR(price)}</span>
                    <span class="xs muted">/ month${annual && price > 0 ? ' (annual)' : ''}</span>
                  </div>
                  <p class="small muted" style="margin:0;">${esc(tier.desc)}</p>
                  <ul style="margin:0;padding-left:18px;font-size:0.86rem;display:flex;flex-direction:column;gap:6px;">
                    ${tier.features.map((f) => `<li>${esc(f)}</li>`).join('')}
                  </ul>
                  <div style="margin-top:auto;padding-top:8px;">
                    <button type="button" class="btn ${isCurrent ? 'btn-secondary' : 'btn-primary'} select-tier-btn" style="width:100%;" data-tier="${esc(tier.id)}" ${isCurrent ? 'disabled' : ''}>
                      ${isCurrent ? 'Current plan' : `Choose ${tier.name}`}
                    </button>
                  </div>
                </article>`;
            }).join('')}
          </section>

          <div class="billing-bottom-grid" style="margin-bottom:20px;">
            <section class="card">
              <div class="card-header">
                <div>
                  <h2>Sample invoices</h2>
                  <p class="xs muted" style="margin:2px 0 0;">Sample invoices, payments are mocked</p>
                </div>
                <span class="badge xs">Mocked</span>
              </div>
              <div class="table-wrap">
                <table class="df-table responsive">
                  <thead>
                    <tr>
                      <th>Invoice no.</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Download</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-label="Invoice no.">DF-2026-0012</td>
                      <td data-label="Date">Dec 1, 2026</td>
                      <td data-label="Amount" class="tabular">${formatINR(activePrice)}</td>
                      <td data-label="Status"><span class="badge badge-success xs">Paid</span></td>
                      <td data-label="Download"><button type="button" class="btn btn-ghost btn-sm mock-inv-btn" aria-label="Download sample invoice DF-2026-0012">${icon('download', 15)}</button></td>
                    </tr>
                    <tr>
                      <td data-label="Invoice no.">DF-2026-0011</td>
                      <td data-label="Date">Nov 1, 2026</td>
                      <td data-label="Amount" class="tabular">${formatINR(activePrice)}</td>
                      <td data-label="Status"><span class="badge badge-success xs">Paid</span></td>
                      <td data-label="Download"><button type="button" class="btn btn-ghost btn-sm mock-inv-btn" aria-label="Download sample invoice DF-2026-0011">${icon('download', 15)}</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="card">
              <div class="card-header">
                <h2>Payment method</h2>
                <span class="badge xs">Mocked card</span>
              </div>
              <div class="payment-card-flat" style="margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="xs" style="letter-spacing:0.08em;color:#CBD0DE;">DEALFLOW BUSINESS</span>
                  <span class="xs" style="color:#A8B3CF;">VISA (Demo)</span>
                </div>
                <div style="font-size:1.15rem;letter-spacing:0.14em;" class="tabular">•••• •••• •••• 4242</div>
                <div style="display:flex;justify-content:space-between;font-size:0.82rem;color:#CBD0DE;">
                  <span>${esc(store.activeCompany?.name || 'Sharma Foods')}</span>
                  <span>08/29</span>
                </div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" id="update-card-btn">Update card</button>
                <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" id="billing-details-btn">Billing details</button>
              </div>
            </section>
          </div>

          <section class="card" aria-label="Business model and go-to-market">
            <h2 style="margin-bottom:12px;">Business model, cold start &amp; leakage prevention</h2>
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));gap:16px;">
              <div>
                <h3 style="margin-bottom:6px;">Who pays?</h3>
                <p class="small muted">Basic buying and constraint-checked supplier discovery stay <strong>free</strong> so buyers never hesitate to post needs. <strong>Sellers</strong> (contract manufacturers, packaging plants, SaaS vendors) and <strong>high-volume procurement teams</strong> pay ₹1,499–₹4,999/month for unlimited requests, alerts, and verified placement.</p>
              </div>
              <div>
                <h3 style="margin-bottom:6px;">Solving cold start (first 500 MSMEs)</h3>
                <p class="small muted">Seed the first 500 profiles cluster-by-cluster via regional MSME associations in <strong>Pithampur, Mandideep, and Indore</strong> (plus Vadodara/Pune), supplier-invite links sent with every buyer RFQ, and a 6-month free verified badge for early adopters.</p>
              </div>
              <div>
                <h3 style="margin-bottom:6px;">Preventing platform leakage</h3>
                <p class="small muted">Two companies stay on DealFlow after introduction because the <strong>deal pipeline</strong> tracks quotes/PO milestones, <strong>closed-deal reviews</strong> build verified trust score history, and <strong>repeat-order reminders</strong> automate monthly pouch/film reorders.</p>
              </div>
            </div>
          </section>
        `;

        container.querySelector('#annual-toggle').addEventListener('change', (e) => {
          annual = e.target.checked;
          draw();
        });

        container.querySelectorAll('.select-tier-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const tier = TIERS.find((t) => t.id === btn.dataset.tier);
            if (tier) openMockCheckout(tier);
          });
        });

        container.querySelector('#quick-upgrade-btn').addEventListener('click', () => {
          const next = store.plan === 'free' ? TIERS[1] : TIERS[2];
          openMockCheckout(next);
        });

        container.querySelector('#buy-extra-btn').addEventListener('click', () => {
          store.extraRequests += 5;
          showToast('Added 5 extra demo requests (mocked billing)', 'success');
          draw();
        });

        container.querySelectorAll('.mock-inv-btn, #update-card-btn, #billing-details-btn').forEach((btn) => {
          btn.addEventListener('click', () => showToast('Payments & invoices are mocked in demo mode'));
        });
      }

      draw();
    }
  });
}
