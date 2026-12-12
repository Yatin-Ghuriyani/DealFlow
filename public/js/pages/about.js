import { icon } from '../icons.js';
import { renderAppShell, setPageMeta } from '../ui.js';

export async function renderAbout({ router }) {
  setPageMeta('About & Data Ethics', 'What is real, what is mocked, and responsible data practices in DealFlow.');

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-left">
        <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
        <div>
          <h1>About DealFlow &amp; responsible data</h1>
          <p class="muted small" style="margin:2px 0 0;">Honesty about what is real, what is mocked, and how MSME data is handled.</p>
        </div>
      </div>
    </div>

    <section class="card" style="margin-bottom:18px;">
      <h2 style="margin-bottom:8px;">What DealFlow does</h2>
      <p class="small">DealFlow helps Indian MSMEs move beyond personal networks and stale B2B directories. A business writes in plain language what it needs and what spare capacity or services it offers. DealFlow extracts structured terms, enforces hard constraints (delivery region, certifications, minimum order quantity, budget overlap, and relevance threshold), and returns ranked, inspectable two-sided matches.</p>
    </section>

    <section class="card" style="margin-bottom:18px;">
      <h2 style="margin-bottom:12px;">What is real vs. what is mocked</h2>
      <div class="table-wrap">
        <table class="df-table responsive">
          <thead>
            <tr>
              <th>Component</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-label="Component">Plain-language intake parser</td>
              <td data-label="Status"><span class="badge badge-success xs">Real</span></td>
              <td data-label="Details">Rule-based clause splitter, Indian city/state lookup, unit/currency normaliser, confidence scoring, optional LLM merge.</td>
            </tr>
            <tr>
              <td data-label="Component">Two-sided matching &amp; hard gates</td>
              <td data-label="Status"><span class="badge badge-success xs">Real</span></td>
              <td data-label="Details">Live MongoDB queries, 5 hard exclusion gates, ~40-category synonym taxonomy + TF-IDF cosine, reciprocity check, 0–100 score breakdown.</td>
            </tr>
            <tr>
              <td data-label="Component">Connection requests &amp; pipeline</td>
              <td data-label="Status"><span class="badge badge-success xs">Real</span></td>
              <td data-label="Details">Persisted in MongoDB with frozen match snapshots and timestamped stage transitions.</td>
            </tr>
            <tr>
              <td data-label="Component">Company profiles (134 records)</td>
              <td data-label="Status"><span class="badge badge-warn xs">Synthetic</span></td>
              <td data-label="Details">8 fictional starter companies from HackNova repo (c001–c008) + 126 deterministically generated synthetic MSMEs.</td>
            </tr>
            <tr>
              <td data-label="Component">Authentication</td>
              <td data-label="Status"><span class="badge badge-warn xs">Mocked</span></td>
              <td data-label="Details">Session cookie company switcher ("Demo mode") for instant role switching during judging.</td>
            </tr>
            <tr>
              <td data-label="Component">Registry verification &amp; response rates</td>
              <td data-label="Status"><span class="badge badge-warn xs">Simulated / Synthetic</span></td>
              <td data-label="Details">Flagged explicitly in every trust card ("Simulated registry check", "Synthetic data", "Illustrative signals, not a credit check").</td>
            </tr>
            <tr>
              <td data-label="Component">Payments, invoices &amp; email delivery</td>
              <td data-label="Status"><span class="badge badge-warn xs">Mocked</span></td>
              <td data-label="Details">Billing plans switch in browser state; requests are stored in-app without sending external emails.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2 style="margin-bottom:8px;">Responsible data statement</h2>
      <ul class="small" style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        <li><strong>Zero personal data:</strong> No real people's names, phone numbers, or scraped directory contacts. Synthetic contact emails use <code>.example.invalid</code> only.</li>
        <li><strong>Business attributes only:</strong> Matching and trust scores use purely business attributes (region, certifications, MOQ, capacity, years active, completeness)—never owner demographics.</li>
        <li><strong>Legal data sources:</strong> Starter data from the official HackNova 2026 repository plus our open-source deterministic generator.</li>
      </ul>
    </section>
  `;

  renderAppShell({ currentPath: '/about', router, pageHtml });
}
