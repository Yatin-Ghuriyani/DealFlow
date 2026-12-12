import { apiFetch } from '../api.js';
import { icon } from '../icons.js';
import { esc, setPageMeta } from '../ui.js';

export async function renderLanding({ router }) {
  setPageMeta(
    'DealFlow — Find the supplier who can actually deliver to Bhopal',
    'Two-sided B2B matching for Indian MSMEs with hard-constraint checks and explainable scores.'
  );

  let meta = null;
  try {
    meta = await apiFetch('/api/meta');
  } catch {
    meta = { counts: { companies: 134, needs: 160, offers: 160, industries: 16, states: 13 } };
  }

  const c = meta.counts || {};
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="landing-wrap">
      <div class="landing-frame">
        <header class="landing-nav">
          <a href="/" class="brand-link" style="font-size:1.15rem;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:var(--ink);color:#fff;">
              ${icon('logo', 20)}
            </span>
            <span>DealFlow</span>
          </a>

          <nav class="landing-nav-links" aria-label="Landing navigation">
            <a href="/matches">Matches</a>
            <a href="/explore">Explore</a>
            <a href="/evaluation">Evaluation</a>
            <a href="/pricing">Pricing</a>
            <a href="/judging">Judging</a>
          </nav>

          <div style="display:flex;align-items:center;gap:12px;">
            <a href="/dashboard" class="btn btn-ghost">Demo workspace</a>
            <a href="/start?preset=sharma" class="btn btn-dark btn-pill">Get started ${icon('arrowRight', 16)}</a>
          </div>
        </header>

        <main id="main-content" class="landing-hero" tabindex="-1">
          <div>
            <span class="badge badge-accent" style="margin-bottom:14px;">Built for Indian MSMEs · Two-sided B2B matching</span>
            <h1 class="landing-h1">Find the supplier who can actually deliver to Bhopal.</h1>
            <p class="landing-lead">
              Describe what your business needs and what spare capacity you offer in plain language.
              DealFlow excludes impossible vendors by region, certification, minimum order, and budget—then explains every score down to the numbers compared.
            </p>
            <div class="landing-ctas">
              <a href="/start?preset=sharma" class="btn btn-dark btn-pill">
                Try the Sharma Foods demo ${icon('arrowRight', 16)}
              </a>
              <a href="/dashboard" class="btn btn-secondary btn-pill">
                Open live workspace
              </a>
            </div>
            <div class="landing-live-counts">
              <div>
                <div class="stat-value tabular">${esc(c.companies ?? '—')}</div>
                <div class="xs muted">Synthetic MSME profiles</div>
              </div>
              <div>
                <div class="stat-value tabular">${esc(c.needs ?? '—')}</div>
                <div class="xs muted">Active requirements</div>
              </div>
              <div>
                <div class="stat-value tabular">${esc(c.offers ?? '—')}</div>
                <div class="xs muted">Supplier &amp; capacity offers</div>
              </div>
              <div>
                <div class="stat-value tabular">${esc(c.industries ?? '—')}</div>
                <div class="xs muted">Industries across ${esc(c.states ?? '—')} states</div>
              </div>
            </div>
          </div>

          <div class="orbit-stage" aria-label="Example two-sided matches around Sharma Foods">
            <div class="orbit-ring r1"></div>
            <div class="orbit-ring r2"></div>
            <div class="orbit-ring r3"></div>

            <div class="orbit-center">
              <div class="xs" style="color:#CBD0DE;">Active profile</div>
              <strong style="font-size:1rem;">Sharma Foods</strong>
              <div class="xs" style="color:#A8B3CF;">Bhopal, MP · FSSAI</div>
            </div>

            <div class="orbit-chip c1">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">Narmada Flexipack</strong>
                <span class="badge badge-success xs">Rank #1</span>
              </div>
              <div class="xs muted">FSSAI · 10k MOQ ≤ 20k · MP</div>
            </div>

            <div class="orbit-chip c2">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">Malwa Crunch</strong>
                <span class="badge badge-accent xs">Buyer</span>
              </div>
              <div class="xs muted">Needs 2 of your 8 tonnes/mo</div>
            </div>

            <div class="orbit-chip c3">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">Coastal Pack</strong>
                <span class="badge badge-danger xs">Excluded</span>
              </div>
              <div class="xs muted">No FSSAI · 50k MOQ · TN only</div>
            </div>

            <div class="orbit-chip c4">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">RouteGrid SaaS</strong>
                <span class="badge badge-accent xs">Fleet match</span>
              </div>
              <div class="xs muted">₹600–1.1k/veh × 80 fits budget</div>
            </div>
          </div>
        </main>

        <section class="works-for-strip" aria-label="Industries supported">
          <span class="xs muted" style="font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Works for</span>
          ${[
            'Food processing',
            'Flexible packaging',
            'Contract manufacturing',
            'Plastics & films',
            'Cold chain',
            'PTL logistics',
            'Fleet SaaS',
            'Industrial solar',
            'Auto components'
          ]
            .map((tag) => `<span class="chip">${esc(tag)}</span>`)
            .join('')}
        </section>

        <footer class="shell-footer" style="border-top:1px solid var(--border);padding:16px 0 0;background:transparent;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="badge">Demo data</span>
            <span>All companies, trust signals, and payments are synthetic/mocked for HackNova 2026 (Team TS_Tech).</span>
          </div>
          <div class="footer-links">
            <a href="/about">About</a>
            <a href="/evaluation">Evaluation</a>
            <a href="/judging">Judging</a>
            <a href="/api-docs">API docs</a>
          </div>
        </footer>
      </div>
    </div>
  `;

  app.querySelectorAll('a[href="/start?preset=sharma"]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      router.navigate('/start?preset=sharma');
    });
  });
}
