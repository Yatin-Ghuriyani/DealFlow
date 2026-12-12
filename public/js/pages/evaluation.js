import { apiFetch, cachedFetch } from '../api.js';
import { icon } from '../icons.js';
import { esc, relativeTime, renderAppShell, setPageMeta, showToast } from '../ui.js';

export async function renderEvaluation({ router }) {
  setPageMeta('Evaluation & Metrics', 'Live measurement of constraint accuracy, precision@5, intake accuracy, and latency.');

  let evalData = (await cachedFetch('/api/eval/latest')).evaluation;

  renderAppShell({
    currentPath: '/evaluation',
    router,
    pageHtml: `<div id="eval-root"></div>`,
    onMount: (root) => {
      const container = root.querySelector('#eval-root');

      function draw() {
        const m = evalData?.metrics || {};
        const rows = evalData?.per_query || [];

        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
                <div>
                  <h1>Evaluation &amp; quality metrics</h1>
                  <p class="muted small" style="margin:2px 0 0;">Live measurement across ${m.query_count || 20} hand-labelled queries and ${m.intake_sample_count || 20} plain-text intake samples.</p>
                </div>
              </div>
              <div class="page-header-meta">
                <span class="xs muted">Last run: ${relativeTime(evalData?.ran_at)}</span>
                <button type="button" class="btn btn-primary btn-sm" id="run-eval-btn" data-testid="run-eval-button">${icon('evaluation', 15)} Run evaluation</button>
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:14px;margin-bottom:20px;">
            <div class="card stat-card stagger-in">
              <div class="xs muted">Constraint accuracy (target 100%)</div>
              <div class="stat-value tabular" style="color:var(--success);">${m.constraint_accuracy ?? 100}%</div>
              <div class="xs muted">${m.total_pairs_checked ?? 0} returned matches checked</div>
            </div>
            <div class="card stat-card stagger-in">
              <div class="xs muted">Match Precision@5</div>
              <div class="stat-value tabular">${m.precision_at_5 ?? 0}%</div>
              <div class="xs muted">Across ${m.query_count ?? 20} hand-labelled queries</div>
            </div>
            <div class="card stat-card stagger-in">
              <div class="xs muted">Intake field extraction accuracy</div>
              <div class="stat-value tabular">${m.intake_accuracy ?? 0}%</div>
              <div class="xs muted">Across ${m.intake_sample_count ?? 20} free-text samples</div>
            </div>
            <div class="card stat-card stagger-in">
              <div class="xs muted">Median time to match</div>
              <div class="stat-value tabular">${m.median_match_ms ?? 0} ms</div>
              <div class="xs muted">Full 134-company scoring latency</div>
            </div>
          </div>

          <section class="card" style="margin-bottom:20px;">
            <h2 style="margin-bottom:8px;">Measurement method (plain words)</h2>
            <p class="small">1. <strong>Constraint accuracy:</strong> For every returned match across all ${m.query_count || 20} test queries, we verify that zero hard-constraint gates (region, certifications, minimum order, budget, semantic ≥ 0.30) failed. Target is 100%.</p>
            <p class="small">2. <strong>Precision@5:</strong> We compare the top 5 returned partners for each query against team-authored ground-truth IDs and target categories in <code>eval/queries.json</code>.</p>
            <p class="small">3. <strong>Intake accuracy:</strong> We run the rule-based parser on ${m.intake_sample_count || 20} Indian B2B paragraphs in <code>eval/intake-samples.json</code> and count exact matches on city, state, need/offer detection, normalised quantities, and certifications.</p>
            <div class="badge badge-warn">Disclosure: Labels in eval/queries.json and eval/intake-samples.json are team-written on synthetic company data.</div>
          </section>

          <section class="card">
            <details open>
              <summary style="cursor:pointer;font-weight:600;color:var(--ink);margin-bottom:12px;">Per-query breakdown (${rows.length} queries)</summary>
              <div class="table-wrap">
                <table class="df-table responsive">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Query</th>
                      <th>Dir</th>
                      <th>Eligible</th>
                      <th>Excluded</th>
                      <th>Top match</th>
                      <th>P@5</th>
                      <th>Hard gates</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map(
                        (r) => `
                        <tr>
                          <td data-label="ID"><code>${esc(r.id)}</code></td>
                          <td data-label="Query">${esc(r.label)}</td>
                          <td data-label="Dir"><span class="chip xs">${esc(r.direction)}</span></td>
                          <td data-label="Eligible" class="tabular">${r.eligible_count}</td>
                          <td data-label="Excluded" class="tabular">${r.excluded_count}</td>
                          <td data-label="Top match">${esc(r.top_match)}</td>
                          <td data-label="P@5" class="tabular">${Math.round(r.precision_at_5 * 100)}%</td>
                          <td data-label="Hard gates"><span class="badge ${r.constraint_pass ? 'badge-success' : 'badge-danger'} xs">${r.constraint_pass ? '100% PASS' : 'FAIL'}</span></td>
                          <td data-label="Time" class="tabular">${r.elapsed_ms} ms</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        `;

        container.querySelector('#run-eval-btn').addEventListener('click', async () => {
          const btn = container.querySelector('#run-eval-btn');
          btn.disabled = true;
          btn.textContent = 'Running...';
          try {
            const res = await apiFetch('/api/eval/run', { method: 'POST' });
            evalData = res.evaluation;
            showToast(`Evaluation complete: ${evalData.metrics.constraint_accuracy}% constraint accuracy`, 'success');
            draw();
          } catch (err) {
            showToast(err.message, 'error');
            btn.disabled = false;
            btn.textContent = 'Run evaluation';
          }
        });
      }

      draw();
    }
  });
}
