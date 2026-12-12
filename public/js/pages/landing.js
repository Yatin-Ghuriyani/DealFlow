import { cachedFetch } from '../api.js';
import { icon } from '../icons.js';
import { esc, setPageMeta } from '../ui.js';

export async function renderLanding({ router }) {
  setPageMeta(
    'DealFlow — Two-Sided B2B Matching for Indian MSMEs',
    'Match Indian MSMEs by needs, spare capacity, and hard commercial constraints—with transparent, inspectable explanations.'
  );

  let meta = null;
  try {
    meta = await cachedFetch('/api/meta');
  } catch {
    meta = { counts: { companies: 134, needs: 162, offers: 166, industries: 16, states: 12 } };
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
            <a href="/login" class="btn btn-ghost">Log in</a>
            <a href="/start" class="btn btn-dark btn-pill">Get started ${icon('arrowRight', 16)}</a>
          </div>
        </header>

        <main id="main-content" class="landing-hero" tabindex="-1">
          <div>
            <span class="badge badge-accent" style="margin-bottom:14px;">DealFlow Technologies · Track 1 (Team TS_Tech)</span>
            <h1 class="landing-h1">Turn business needs and spare capacity into verified B2B deals.</h1>
            <p class="landing-lead">
              DealFlow is an explainable two-sided B2B matching platform for Indian MSMEs. Describe what your business needs and what it offers in plain language—our engine checks delivery region, certifications, MOQ, and budget as hard gates before ranking partners.
            </p>
            <div class="landing-ctas">
              <a href="/start?preset=sharma" class="btn btn-dark btn-pill">
                Start plain-text intake ${icon('arrowRight', 16)}
              </a>
              <a href="/login" class="btn btn-secondary btn-pill">
                Switch demo company
              </a>
            </div>
            <div class="landing-live-counts">
              <div class="stagger-in">
                <div class="stat-value tabular">${esc(c.companies ?? '—')}</div>
                <div class="xs muted">Synthetic MSME profiles</div>
              </div>
              <div class="stagger-in">
                <div class="stat-value tabular">${esc(c.needs ?? '—')}</div>
                <div class="xs muted">Active requirements</div>
              </div>
              <div class="stagger-in">
                <div class="stat-value tabular">${esc(c.offers ?? '—')}</div>
                <div class="xs muted">Supplier &amp; capacity offers</div>
              </div>
              <div class="stagger-in">
                <div class="stat-value tabular">${esc(c.industries ?? '—')}</div>
                <div class="xs muted">Industries across ${esc(c.states ?? '—')} states</div>
              </div>
            </div>
          </div>

          <div class="orbit-stage" aria-label="DealFlow two-sided matching engine architecture">
            <div class="orbit-ring r1"></div>
            <div class="orbit-ring r2"></div>
            <div class="orbit-ring r3"></div>

            <div class="orbit-center">
              <div class="xs" style="color:#CBD0DE;">DealFlow Core</div>
              <strong style="font-size:1.05rem;">Two-Sided Engine</strong>
              <div class="xs" style="color:#A8B3CF;">Buyers · Sellers · Partners</div>
            </div>

            <div class="orbit-chip c1">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">5 Hard Gates</strong>
                <span class="badge badge-success xs">100%</span>
              </div>
              <div class="xs muted">Excludes by region, certs, MOQ &amp; budget</div>
            </div>

            <div class="orbit-chip c2">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">Two-Way Fit</strong>
                <span class="badge badge-accent xs">+15 pts</span>
              </div>
              <div class="xs muted">Matches spare capacity &amp; reciprocal needs</div>
            </div>

            <div class="orbit-chip c3">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">"Why Not?" Audit</strong>
                <span class="badge badge-danger xs">Clear</span>
              </div>
              <div class="xs muted">Exact failed constraints shown per vendor</div>
            </div>

            <div class="orbit-chip c4">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong style="color:var(--ink);">Unit Normaliser</strong>
                <span class="badge badge-accent xs">INR</span>
              </div>
              <div class="xs muted">kg ↔ tonnes, lakh/crore, per-vehicle</div>
            </div>
          </div>
        </main>

        <section class="works-for-strip" aria-label="Industries supported">
          <span class="xs muted" style="font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Built for</span>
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
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="badge">Demo data</span>
            <span>Built by Team TS_Tech (Yatin Ghuriyani) for HackNova 2026. All company records &amp; payments are synthetic/mocked.</span>
          </div>
          <div class="footer-links">
            <a href="/login">Log in</a>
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
