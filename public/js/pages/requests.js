import { apiFetch, cachedFetch, markDemoStep, store } from '../api.js';
import { icon } from '../icons.js';
import { esc, initials, relativeTime, renderAppShell, setPageMeta, showToast } from '../ui.js';

export async function renderRequests({ router, searchParams }) {
  setPageMeta('Connection Requests', 'Review incoming and outgoing introductions with frozen match snapshots.');

  const cid = store.activeCompanyId;
  let box = searchParams.get('box') === 'out' ? 'out' : 'in';

  async function loadBox() {
    return cachedFetch(`/api/requests?companyId=${encodeURIComponent(cid)}&box=${box}`);
  }

  let data = await loadBox();
  if (box === 'in' && (data.items || []).length > 0) {
    markDemoStep(6);
  }

  renderAppShell({
    currentPath: '/requests',
    router,
    pageHtml: `<div id="requests-root"></div>`,
    onMount: (root) => {
      const container = root.querySelector('#requests-root');

      function draw() {
        const items = data.items || [];
        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/matches" class="icon-btn" aria-label="Back to matches">${icon('arrowLeft')}</a>
                <div>
                  <h1>Connection requests (${esc(store.activeCompany?.name || cid)})</h1>
                  <p class="muted small" style="margin:2px 0 0;">Recipients see both the introduction message and the exact match snapshot captured when sent.</p>
                </div>
              </div>
              <a href="/pipeline" class="btn btn-secondary btn-sm">Open deal pipeline ${icon('arrowRight', 15)}</a>
            </div>

            <div class="tabs-underline">
              <button type="button" class="tab-btn ${box === 'in' ? 'active' : ''}" data-box="in">Inbox (Received)</button>
              <button type="button" class="tab-btn ${box === 'out' ? 'active' : ''}" data-box="out">Outbox (Sent)</button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:14px;" aria-live="polite">
            ${
              items.length === 0
                ? `<div class="empty-state">
                     <h3>No ${box === 'in' ? 'incoming' : 'outgoing'} requests yet</h3>
                     <p class="small muted">Send a connection request from <a href="/matches">Matches</a>, or use the Demo guide to walk through the Sharma Foods flow.</p>
                   </div>`
                : items
                    .map((r) => {
                      const other = box === 'in' ? r.from_company_info : r.to_company_info;
                      const snap = r.match_snapshot || {};
                      const statusClass =
                        r.status === 'in_discussion' || r.status === 'closed_won'
                          ? 'badge-success'
                          : r.status === 'declined' || r.status === 'closed_lost'
                            ? 'badge-danger'
                            : 'badge-accent';

                      return `
                        <article class="card" data-testid="${box === 'in' ? 'request-inbox-item' : 'request-outbox-item'}">
                          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
                            <div style="display:flex;gap:12px;align-items:center;">
                              <span class="avatar-circle">${esc(initials(other?.name))}</span>
                              <div>
                                <strong style="color:var(--ink);font-size:1.02rem;">
                                  ${box === 'in' ? 'From: ' : 'To: '}
                                  <a href="/company/${esc(other?.id)}">${esc(other?.name)}</a>
                                </strong>
                                <div class="xs muted">${esc(other?.city || '')}, ${esc(other?.state || '')} · ${relativeTime(r.created_at)}</div>
                              </div>
                            </div>

                            <div style="display:flex;gap:8px;align-items:center;">
                              ${snap.score != null ? `<span class="badge badge-accent">Match score ${snap.score}/100</span>` : ''}
                              <span class="badge ${statusClass}">${esc(r.status.replace('_', ' '))}</span>
                            </div>
                          </div>

                          <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:14px;align-items:start;">
                            <div class="card card-flat" style="padding:12px;background:var(--bg);">
                              <div class="xs muted" style="font-weight:600;margin-bottom:6px;">INTRODUCTION MESSAGE</div>
                              <p class="small" style="white-space:pre-line;margin:0;">${esc(r.message)}</p>
                            </div>

                            <div class="card card-flat" style="padding:12px;background:var(--bg);">
                              <div class="xs muted" style="font-weight:600;margin-bottom:6px;">MATCH SNAPSHOT &amp; REASONS AT SEND TIME</div>
                              <div class="xs" style="font-weight:600;color:var(--ink);margin-bottom:6px;">
                                ${esc(snap.source_item?.title || 'Need')} ↔ ${esc(snap.matched_item?.title || 'Offer')}
                              </div>
                              ${snap.capacity_share_note ? `<div class="badge badge-success xs" style="margin-bottom:6px;">${esc(snap.capacity_share_note)}</div>` : ''}
                              <ul style="margin:0;padding-left:16px;font-size:0.82rem;color:var(--text);">
                                ${(snap.breakdown || [])
                                  .filter((b) => b.score > 0)
                                  .slice(0, 3)
                                  .map((b) => `<li><strong>${esc(b.label)} (${b.score}/${b.max}):</strong> ${esc(b.reason)}</li>`)
                                  .join('')}
                              </ul>
                            </div>
                          </div>

                          ${
                            box === 'in' && r.status === 'requested'
                              ? `<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;align-items:center;flex-wrap:wrap;">
                                   <input type="text" class="input decline-note-input" style="max-width:260px;min-height:36px;" placeholder="Optional note..." aria-label="Optional response note" />
                                   <button type="button" class="btn btn-secondary btn-sm decline-btn" data-id="${esc(r.id)}">Decline</button>
                                   <button type="button" class="btn btn-primary btn-sm accept-btn" data-id="${esc(r.id)}">${icon('check', 15)} Accept → In discussion</button>
                                 </div>`
                              : ''
                          }
                        </article>`;
                    })
                    .join('')
            }
          </div>
        `;

        container.querySelectorAll('[data-box]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            box = btn.dataset.box;
            data = await loadBox();
            if (box === 'in' && (data.items || []).length > 0) markDemoStep(6);
            draw();
          });
        });

        container.querySelectorAll('.accept-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const card = btn.closest('article');
            const note = card.querySelector('.decline-note-input')?.value.trim() || 'Accepted — moving to discussion';
            await apiFetch(`/api/requests/${encodeURIComponent(btn.dataset.id)}`, {
              method: 'PATCH',
              body: { status: 'in_discussion', note, actor_company: cid }
            });
            showToast('Request accepted and moved to pipeline "In discussion"', 'success');
            data = await loadBox();
            draw();
          });
        });

        container.querySelectorAll('.decline-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const card = btn.closest('article');
            const note = card.querySelector('.decline-note-input')?.value.trim() || 'Declined';
            await apiFetch(`/api/requests/${encodeURIComponent(btn.dataset.id)}`, {
              method: 'PATCH',
              body: { status: 'declined', note, actor_company: cid }
            });
            showToast('Request declined');
            data = await loadBox();
            draw();
          });
        });
      }

      draw();
    }
  });
}
