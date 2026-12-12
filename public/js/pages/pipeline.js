import { apiFetch, cachedFetch, store } from '../api.js';
import { icon } from '../icons.js';
import { esc, relativeTime, renderAppShell, setPageMeta, showToast } from '../ui.js';

const STAGES = [
  { key: 'requested', label: 'Requested' },
  { key: 'in_discussion', label: 'In discussion' },
  { key: 'closed_won', label: 'Closed won' },
  { key: 'closed_lost', label: 'Closed lost / Declined' }
];

export async function renderPipeline({ router }) {
  setPageMeta('Deal Pipeline', 'Track B2B introductions from requested to closed deals.');
  const cid = store.activeCompanyId;

  let data = await cachedFetch(`/api/pipeline/${encodeURIComponent(cid)}`);

  renderAppShell({
    currentPath: '/pipeline',
    router,
    pageHtml: `<div id="pipeline-root"></div>`,
    onMount: (root) => {
      const container = root.querySelector('#pipeline-root');

      async function moveCard(reqId, targetStatus, note = '') {
        try {
          await apiFetch(`/api/requests/${encodeURIComponent(reqId)}`, {
            method: 'PATCH',
            body: {
              status: targetStatus,
              note: note || `Moved to ${targetStatus.replace('_', ' ')}`,
              actor_company: cid
            }
          });
          data = await apiFetch(`/api/pipeline/${encodeURIComponent(cid)}`);
          showToast(`Deal moved to ${targetStatus.replace('_', ' ')}`, 'success');
          draw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      function draw() {
        const s = data.summary || { total: 0, conversion_pct: 0 };
        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
                <div>
                  <h1>Deal pipeline (${esc(store.activeCompany?.name || cid)})</h1>
                  <p class="muted small" style="margin:2px 0 0;">Drag cards between stages or use keyboard Move buttons. Keeps deals on-platform after introduction.</p>
                </div>
              </div>
              <div class="page-header-meta">
                <span class="chip">Total deals: <strong>${s.total}</strong></span>
                <span class="badge badge-success">Active / Won progression: ${s.conversion_pct}%</span>
              </div>
            </div>
          </div>

          <div class="kanban-board" aria-live="polite">
            ${STAGES.map((stage, stageIdx) => {
              const cards = data.columns?.[stage.key] || [];
              return `
                <section class="kanban-col" data-stage="${esc(stage.key)}" aria-label="${esc(stage.label)} column">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong class="small" style="color:var(--ink);">${esc(stage.label)}</strong>
                    <span class="badge xs">${cards.length}</span>
                  </div>

                  ${cards.length === 0 ? '<div class="xs muted" style="padding:12px 4px;">No deals in this stage</div>' : ''}

                  ${cards
                    .map((card) => {
                      const partner =
                        card.from_company === cid ? card.to_company_info : card.from_company_info;
                      const prevStage = STAGES[stageIdx - 1];
                      const nextStage = STAGES[stageIdx + 1];
                      return `
                        <article class="kanban-card stagger-in" draggable="true" data-req-id="${esc(card.id)}">
                          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                            <strong class="small" style="color:var(--ink);">${esc(partner?.name || 'Partner')}</strong>
                            ${card.match_snapshot?.score ? `<span class="badge badge-accent xs">${card.match_snapshot.score}/100</span>` : ''}
                          </div>
                          <div class="xs muted">${esc(card.match_snapshot?.source_item?.title || '')}</div>

                          <div style="border-top:1px solid var(--border);padding-top:6px;">
                            <div class="xs muted" style="font-weight:600;margin-bottom:4px;">Timeline</div>
                            ${(card.timeline || [])
                              .slice(-2)
                              .map((t) => `<div class="xs muted">• ${esc(t.note || t.status)} (${relativeTime(t.at)})</div>`)
                              .join('')}
                          </div>

                          <div style="display:flex;gap:4px;align-items:center;margin-top:4px;">
                            <input type="text" class="input timeline-note-input" style="min-height:32px;padding:4px 8px;font-size:0.78rem;" placeholder="Add note..." aria-label="Add note for ${esc(partner?.name)}" />
                            <button type="button" class="btn btn-secondary btn-sm add-note-btn" style="min-height:32px;padding:0 8px;" data-req-id="${esc(card.id)}" data-status="${esc(card.status)}">Save</button>
                          </div>

                          <div style="display:flex;justify-content:space-between;gap:6px;margin-top:4px;">
                            ${
                              prevStage
                                ? `<button type="button" class="btn btn-ghost btn-sm move-btn" style="min-height:32px;padding:0 8px;" data-req-id="${esc(card.id)}" data-target="${esc(prevStage.key)}" aria-label="Move back to ${esc(prevStage.label)}">← ${esc(prevStage.label.split(' ')[0])}</button>`
                                : '<span></span>'
                            }
                            ${
                              nextStage
                                ? `<button type="button" class="btn btn-secondary btn-sm move-btn" style="min-height:32px;padding:0 8px;" data-req-id="${esc(card.id)}" data-target="${esc(nextStage.key)}" aria-label="Move forward to ${esc(nextStage.label)}">${esc(nextStage.label.split(' ')[0])} →</button>`
                                : ''
                            }
                          </div>
                        </article>`;
                    })
                    .join('')}
                </section>`;
            }).join('')}
          </div>
        `;

        container.querySelectorAll('.move-btn').forEach((btn) => {
          btn.addEventListener('click', () => moveCard(btn.dataset.reqId, btn.dataset.target));
        });

        container.querySelectorAll('.add-note-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const cardEl = btn.closest('.kanban-card');
            const note = cardEl.querySelector('.timeline-note-input').value.trim();
            if (!note) return;
            moveCard(btn.dataset.reqId, btn.dataset.status, note);
          });
        });

        // HTML5 drag and drop
        let draggedId = null;
        container.querySelectorAll('.kanban-card').forEach((el) => {
          el.addEventListener('dragstart', () => {
            draggedId = el.dataset.reqId;
          });
        });
        container.querySelectorAll('.kanban-col').forEach((col) => {
          col.addEventListener('dragover', (e) => {
            e.preventDefault();
            col.classList.add('drag-over');
          });
          col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
          col.addEventListener('drop', (e) => {
            e.preventDefault();
            col.classList.remove('drag-over');
            if (draggedId) {
              moveCard(draggedId, col.dataset.stage);
              draggedId = null;
            }
          });
        });
      }

      draw();
    }
  });
}
