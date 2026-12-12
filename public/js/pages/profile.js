import { apiFetch, store, syncSessionCompany } from '../api.js';
import { icon } from '../icons.js';
import { esc, initials, renderAppShell, setPageMeta, showToast } from '../ui.js';

export async function renderProfile({ router }) {
  const c = store.activeCompany || (await syncSessionCompany());
  setPageMeta('My Profile', `Edit profile and plan usage for ${c.name}`);

  const limit = store.plan === 'free' ? 5 : store.plan === 'growth' ? 30 : 200;
  const used = Math.min(limit, 3);
  const pct = Math.round((used / limit) * 100);
  const dashOffset = 251.2 - (251.2 * pct) / 100;

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-row">
        <div class="page-header-left">
          <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
          <span class="avatar-circle lg">${esc(initials(c.name))}</span>
          <div>
            <h1>${esc(c.name)} profile &amp; usage</h1>
            <p class="muted small" style="margin:2px 0 0;">Update business facts or inspect your illustrative trust breakdown and monthly request quota.</p>
          </div>
        </div>
        <a href="/start" class="btn btn-secondary btn-sm">Re-run plain-text intake</a>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:18px;align-items:start;">
      <section class="card">
        <h2 style="margin-bottom:14px;">Business details</h2>
        <form id="profile-edit-form" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="p-name">Company name</label>
              <input id="p-name" class="input" required value="${esc(c.name)}" />
            </div>
            <div class="field">
              <label for="p-ind">Industry</label>
              <input id="p-ind" class="input" required value="${esc(c.industry)}" />
            </div>
            <div class="field">
              <label for="p-city">City</label>
              <input id="p-city" class="input" required value="${esc(c.city)}" />
            </div>
            <div class="field">
              <label for="p-state">State</label>
              <input id="p-state" class="input" required value="${esc(c.state)}" />
            </div>
            <div class="field">
              <label for="p-emp">Employees</label>
              <input id="p-emp" class="input" type="number" min="1" value="${esc(c.employees)}" />
            </div>
            <div class="field">
              <label for="p-yrs">Years active</label>
              <input id="p-yrs" class="input" type="number" min="0" value="${esc(c.years_active)}" />
            </div>
          </div>

          <div class="field">
            <label for="p-certs">Certifications (comma-separated)</label>
            <input id="p-certs" class="input" value="${esc((c.certifications || []).join(', '))}" />
          </div>

          <div class="field">
            <label for="p-about">About</label>
            <textarea id="p-about" class="textarea" rows="3">${esc(c.about || '')}</textarea>
          </div>

          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">Save profile changes</button>
          </div>
        </form>
      </section>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <section class="card">
          <div class="card-header">
            <h2>Plan and usage</h2>
            <span class="badge xs">Payments mocked</span>
          </div>
          <div style="display:flex;align-items:center;gap:18px;">
            <svg width="96" height="96" viewBox="0 0 96 96" aria-label="${used} of ${limit} requests used">
              <circle cx="48" cy="48" r="40" fill="none" stroke="var(--surface-2)" stroke-width="10" />
              <circle cx="48" cy="48" r="40" fill="none" stroke="var(--accent)" stroke-width="10"
                stroke-dasharray="251.2" stroke-dashoffset="${dashOffset}" stroke-linecap="round"
                transform="rotate(-90 48 48)" />
              <text x="48" y="47" text-anchor="middle" font-size="16" font-weight="600" fill="#0B1B3A">${used}</text>
              <text x="48" y="61" text-anchor="middle" font-size="10" fill="#5A6480">of ${limit}</text>
            </svg>
            <div>
              <div class="badge badge-success" style="margin-bottom:6px;">Current plan: ${esc(store.plan.toUpperCase())}</div>
              <div class="small muted">${used} of ${limit} monthly connection requests used</div>
              <div style="margin-top:10px;display:flex;gap:8px;">
                <a href="/pricing" class="btn btn-primary btn-sm">Manage plan</a>
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2>Trust score (${c.trust?.total}/100)</h2>
            <span class="badge xs">Illustrative</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${(c.trust?.breakdown || [])
              .map(
                (b) => `
                <div class="xs" style="display:flex;justify-content:space-between;gap:8px;">
                  <span>${esc(b.label)} ${b.badge ? `<span class="badge xs">${esc(b.badge)}</span>` : ''}</span>
                  <strong>${b.score}/${b.max}</strong>
                </div>`
              )
              .join('')}
          </div>
          <p class="xs muted" style="margin:10px 0 0;">${esc(c.trust?.disclaimer || '')}</p>
        </section>
      </div>
    </div>
  `;

  renderAppShell({
    currentPath: '/profile',
    router,
    pageHtml,
    onMount: (root) => {
      root.querySelector('#profile-edit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch(`/api/companies/${encodeURIComponent(c.id)}`, {
            method: 'PUT',
            body: {
              name: root.querySelector('#p-name').value.trim(),
              industry: root.querySelector('#p-ind').value.trim(),
              city: root.querySelector('#p-city').value.trim(),
              state: root.querySelector('#p-state').value.trim(),
              employees: Number(root.querySelector('#p-emp').value || 20),
              years_active: Number(root.querySelector('#p-yrs').value || 1),
              certifications: root
                .querySelector('#p-certs')
                .value.split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              about: root.querySelector('#p-about').value.trim()
            }
          });
          await syncSessionCompany(c.id);
          showToast('Company profile updated', 'success');
          router.resolveCurrent();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  });
}
