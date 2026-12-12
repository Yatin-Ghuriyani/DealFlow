import { apiFetch, cachedFetch, markDemoStep, store, toggleSavedMatch } from '../api.js';
import { icon } from '../icons.js';
import {
  esc,
  formatINR,
  initials,
  mountRouteLeafletMap,
  openModal,
  renderAppShell,
  setPageMeta,
  showToast,
  trustDotsHtml
} from '../ui.js';

export async function renderMatches({ router, searchParams }) {
  setPageMeta('Matches', 'Inspect two-sided matches, hard-constraint checks, and excluded near-misses.');

  const cid = store.activeCompanyId;
  let direction = searchParams.get('direction') === 'offer' ? 'offer' : 'need';
  let itemId = searchParams.get('itemId') || '';
  let showExcluded = false;
  let filterMode = 'all'; // all | two_way
  let searchText = '';
  let selectedId = null;

  const filters = {
    state: searchParams.get('state') || '',
    certifications: searchParams.get('certifications') || '',
    verified_only: searchParams.get('verified_only') || ''
  };

  async function fetchMatches() {
    const qs = new URLSearchParams({
      direction,
      ...(itemId ? { itemId } : {}),
      ...(filters.state ? { state: filters.state } : {}),
      ...(filters.certifications ? { certifications: filters.certifications } : {}),
      ...(filters.verified_only ? { verified_only: filters.verified_only } : {})
    });
    return cachedFetch(`/api/matches/${encodeURIComponent(cid)}?${qs.toString()}`);
  }

  let data = await fetchMatches();
  if (direction === 'need' && cid === 'c001' && data.matches.length > 0) markDemoStep(3);
  if (direction === 'offer' && cid === 'c001' && data.matches.length > 0) markDemoStep(4);

  const pageHtml = `<div id="matches-workspace"></div>`;

  renderAppShell({
    currentPath: '/matches',
    router,
    pageHtml,
    onMount: (root) => {
      const container = root.querySelector('#matches-workspace');

      function openSendRequestModal(match) {
        openModal({
          title: `Send connection request to ${match.company_name}`,
          bodyHtml: `
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="card card-flat" style="padding:12px;background:var(--bg);">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong class="small">Match snapshot (${match.score}/100)</strong>
                  ${match.two_way_match ? '<span class="badge badge-accent xs">Two-way match</span>' : ''}
                </div>
                <div class="xs muted" style="margin-top:4px;">${esc(match.source_item.title)} ↔ ${esc(match.matched_item.title)}</div>
              </div>

              <div class="field">
                <label for="intro-msg-box">Introduction message (editable, target under 120 words)</label>
                <textarea id="intro-msg-box" class="textarea" rows="6">Generating introduction...</textarea>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span id="intro-char-count" class="xs muted">0 chars · 0 words</span>
                  <button type="button" class="btn btn-secondary btn-sm" id="polish-ai-btn">${icon('spark', 14)} Polish with AI</button>
                </div>
              </div>

              <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="button" class="btn btn-ghost" id="cancel-req-btn">Cancel</button>
                <button type="button" class="btn btn-primary" id="confirm-send-req" data-testid="confirm-send-request">${icon('requests', 15)} Send request</button>
              </div>
            </div>
          `,
          onMount: async (panel, close) => {
            const box = panel.querySelector('#intro-msg-box');
            const counter = panel.querySelector('#intro-char-count');
            const polishBtn = panel.querySelector('#polish-ai-btn');
            const sendBtn = panel.querySelector('#confirm-send-req');
            let userEdited = false;

            const updateCount = () => {
              const txt = box.value.trim();
              const words = txt ? txt.split(/\s+/).length : 0;
              counter.textContent = `${txt.length} chars · ${words} words`;
            };

            box.addEventListener('input', () => {
              userEdited = true;
              updateCount();
            });

            try {
              const intro = await apiFetch('/api/intro', {
                method: 'POST',
                body: {
                  from_company_id: cid,
                  to_company_id: match.company_id,
                  direction: match.direction,
                  item_id: match.source_item.item_id
                }
              });
              box.value = intro.message;
              updateCount();
              if (!intro.llm_available) {
                polishBtn.title = 'Set LLM_API_KEY in .env to enable AI polish (falls back cleanly to rules)';
              }
            } catch (err) {
              box.value = `Hello ${match.company_name} team, we would like to discuss ${match.matched_item.title}.`;
              updateCount();
            }

            polishBtn.addEventListener('click', async () => {
              if (userEdited && !window.confirm('Replace your edited introduction with an AI-polished version?')) {
                return;
              }
              polishBtn.disabled = true;
              try {
                const res = await apiFetch('/api/intro', {
                  method: 'POST',
                  body: {
                    from_company_id: cid,
                    to_company_id: match.company_id,
                    direction: match.direction,
                    item_id: match.source_item.item_id,
                    polish_with_ai: true,
                    existing_draft: box.value
                  }
                });
                box.value = res.message;
                userEdited = false;
                updateCount();
                showToast(
                  res.polished_by === 'rules + LLM'
                    ? 'Polished with AI'
                    : 'No LLM API key configured — kept deterministic introduction'
                );
              } catch (err) {
                showToast(err.message, 'error');
              } finally {
                polishBtn.disabled = false;
              }
            });

            panel.querySelector('#cancel-req-btn').addEventListener('click', close);

            sendBtn.addEventListener('click', async () => {
              sendBtn.disabled = true;
              sendBtn.textContent = 'Sending...';
              try {
                await apiFetch('/api/requests', {
                  method: 'POST',
                  body: {
                    from_company: cid,
                    to_company: match.company_id,
                    direction: match.direction,
                    need_id: match.direction === 'need' ? match.source_item.item_id : match.matched_item.item_id,
                    offer_id: match.direction === 'need' ? match.matched_item.item_id : match.source_item.item_id,
                    match_snapshot: {
                      score: match.score,
                      two_way_match: match.two_way_match,
                      source_item: match.source_item,
                      matched_item: match.matched_item,
                      breakdown: match.breakdown,
                      checks: match.checks,
                      capacity_share_note: match.capacity_share_note
                    },
                    message: box.value.trim()
                  }
                });
                markDemoStep(5);
                close();
                showToast(`Connection request sent to ${match.company_name}`, 'success');
              } catch (err) {
                showToast(err.message, 'error');
                sendBtn.disabled = false;
                sendBtn.textContent = 'Send request';
              }
            });
          }
        });
      }

      function renderView() {
        const company = data.company;
        const items = direction === 'need' ? company.needs || [] : company.offers || [];
        const rawList = showExcluded ? data.excluded || [] : data.matches || [];

        const filteredList = rawList.filter((m) => {
          if (!showExcluded && filterMode === 'two_way' && !m.two_way_match) return false;
          if (searchText) {
            const q = searchText.toLowerCase();
            const hay = `${m.company_name} ${m.city} ${m.state} ${m.industry} ${m.matched_item?.title || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (!selectedId || !filteredList.some((m) => m.company_id === selectedId)) {
          selectedId = filteredList[0]?.company_id || null;
        }
        const selected = filteredList.find((m) => m.company_id === selectedId) || null;

        const activeChips = Object.entries(filters).filter(([, v]) => Boolean(v));

        container.innerHTML = `
          <div class="page-header">
            <div class="page-header-row">
              <div class="page-header-left">
                <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
                <div>
                  <h1>Two-sided matches for ${esc(company.name)}</h1>
                  <p class="muted small" style="margin:2px 0 0;">
                    ${data.counts.eligible} eligible ${direction === 'need' ? 'suppliers' : 'buyers'} in ${data.elapsed_ms} ms · ${data.counts.excluded} excluded by hard gates
                  </p>
                </div>
              </div>
              <div class="page-header-meta">
                <button type="button" class="btn ${showExcluded ? 'btn-primary' : 'btn-secondary'} btn-sm" id="excluded-toggle" data-testid="excluded-toggle" aria-pressed="${showExcluded}">
                  ${showExcluded ? 'Showing excluded ("Why not?")' : `Why not? (${data.counts.excluded} excluded)`}
                </button>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--border);padding-bottom:6px;">
              <div class="tabs-underline" style="border-bottom:0;">
                <button type="button" class="tab-btn ${direction === 'need' ? 'active' : ''}" data-dir="need">
                  For what you need (${company.needs?.length || 0})
                </button>
                <button type="button" class="tab-btn ${direction === 'offer' ? 'active' : ''}" data-dir="offer">
                  For what you offer (${company.offers?.length || 0})
                </button>
              </div>

              ${items.length > 1
                ? `<div style="display:flex;align-items:center;gap:8px;">
                     <label for="item-selector" class="xs muted">Active item:</label>
                     <select id="item-selector" class="select" style="min-height:36px;padding:4px 10px;width:auto;">
                       ${items.map((it) => `<option value="${esc(it.item_id)}" ${it.item_id === data.active_item?.item_id ? 'selected' : ''}>${esc(it.title)}</option>`).join('')}
                     </select>
                   </div>`
                : `<div class="chip">Active: <strong>${esc(data.active_item?.title || 'None')}</strong></div>`}
            </div>
          </div>

          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">
            <label for="filter-state" class="sr-only">Filter by state</label>
            <select id="filter-state" class="select" style="width:auto;min-height:38px;padding:4px 10px;">
              <option value="">All states</option>
              ${['Madhya Pradesh', 'Gujarat', 'Maharashtra', 'Rajasthan', 'Chhattisgarh', 'Tamil Nadu', 'Karnataka', 'Telangana']
                .map((st) => `<option value="${esc(st)}" ${filters.state === st ? 'selected' : ''}>${esc(st)}</option>`)
                .join('')}
            </select>

            <label for="filter-cert" class="sr-only">Filter by certification</label>
            <select id="filter-cert" class="select" style="width:auto;min-height:38px;padding:4px 10px;">
              <option value="">Any certification</option>
              ${['FSSAI', 'ISO 9001', 'ISO 14001', 'ISO 27001', 'HACCP']
                .map((ct) => `<option value="${esc(ct)}" ${filters.certifications === ct ? 'selected' : ''}>Requires ${esc(ct)}</option>`)
                .join('')}
            </select>

            <label class="chip" style="cursor:pointer;">
              <input type="checkbox" id="filter-verified" ${filters.verified_only === 'true' ? 'checked' : ''} /> Verified only
            </label>

            ${activeChips
              .map(
                ([k, v]) =>
                  `<span class="chip chip-removable">${esc(k)}: ${esc(v)} <button type="button" class="chip-remove-btn" data-clear="${esc(k)}" aria-label="Remove ${esc(k)} filter">&times;</button></span>`
              )
              .join('')}
          </div>

          <div class="split-browser" aria-live="polite">
            <div class="match-list-col">
              <div style="display:flex;gap:8px;align-items:center;">
                <label for="match-list-search" class="sr-only">Filter match list</label>
                <input id="match-list-search" class="input" style="min-height:40px;" type="search" placeholder="Filter by company or city..." value="${esc(searchText)}" />
                <label for="match-list-mode" class="sr-only">Filter match type</label>
                <select id="match-list-mode" class="select" style="width:auto;min-height:40px;">
                  <option value="all" ${!showExcluded && filterMode === 'all' ? 'selected' : ''}>Eligible (${data.counts.eligible})</option>
                  <option value="two_way" ${!showExcluded && filterMode === 'two_way' ? 'selected' : ''}>Two-way (${data.counts.two_way})</option>
                  <option value="excluded" ${showExcluded ? 'selected' : ''}>Excluded (${data.counts.excluded})</option>
                </select>
              </div>

              ${filteredList.length === 0
                ? `<div class="empty-state">
                     <h3>No matching companies in this view</h3>
                     <p class="small muted">Try switching off "Excluded", clearing a state filter, or checking "Why not?" to see why nearby vendors did not qualify.</p>
                   </div>`
                : filteredList
                    .map((m, idx) => {
                      const isSel = m.company_id === selectedId;
                      return `
                        <button type="button" class="match-row-card ${isSel ? 'selected' : ''} ${showExcluded ? 'excluded-card' : ''}" data-company-id="${esc(m.company_id)}" data-idx="${idx}" data-testid="match-card">
                          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;width:100%;">
                            <div style="display:flex;gap:10px;align-items:center;min-width:0;">
                              <span class="avatar-circle">${esc(initials(m.company_name))}</span>
                              <div style="min-width:0;">
                                <div style="font-weight:600;color:var(--ink);font-size:0.95rem;">${esc(m.company_name)}</div>
                                <div class="xs muted">${esc(m.city)}, ${esc(m.state)} · ${esc(m.industry)}</div>
                              </div>
                            </div>
                            ${
                              showExcluded
                                ? `<span class="badge badge-danger xs">Excluded (${m.excluded_reasons.length})</span>`
                                : `<span class="badge badge-accent" data-testid="match-score">${m.score}/100</span>`
                            }
                          </div>

                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap;">
                            ${trustDotsHtml(m.trust?.dots, m.trust?.total)}
                            <div style="display:flex;gap:4px;flex-wrap:wrap;">
                              ${
                                showExcluded
                                  ? `<span class="xs" style="color:var(--danger);font-weight:500;">${esc(m.excluded_reasons[0]?.slice(0, 48) || 'Constraint failed')}...</span>`
                                  : `
                                    ${m.two_way_match ? '<span class="badge badge-accent xs">Two-way match</span>' : ''}
                                    <span class="chip xs">Fit ${m.breakdown?.[0]?.score ?? 0}/${m.breakdown?.[0]?.max ?? 40}</span>
                                    <span class="chip xs">Comm ${m.breakdown?.[1]?.score ?? 0}/${m.breakdown?.[1]?.max ?? 20}</span>
                                    <span class="chip xs">Trust ${m.breakdown?.[2]?.score ?? 0}/${m.breakdown?.[2]?.max ?? 15}</span>
                                  `
                              }
                            </div>
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
            </div>

            <div>
              ${
                !selected
                  ? '<div class="empty-state"><h3>Select a match to inspect its full reasoning</h3></div>'
                  : `
                  <article class="card" data-testid="match-reasons">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:16px;">
                      <div style="display:flex;gap:12px;align-items:center;">
                        <span class="avatar-circle lg">${esc(initials(selected.company_name))}</span>
                        <div>
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <h2 style="font-size:1.2rem;"><a href="/company/${esc(selected.company_id)}" style="color:var(--ink);">${esc(selected.company_name)}</a></h2>
                            ${selected.two_way_match ? '<span class="badge badge-accent">Two-way match</span>' : ''}
                            ${selected.eligible ? `<span class="badge badge-success">Score ${selected.score}/100</span>` : `<span class="badge badge-danger">Excluded (${selected.excluded_reasons.length} failed gates)</span>`}
                          </div>
                          <div class="small muted">${esc(selected.matched_item.title)} · ${esc(selected.city)}, ${esc(selected.state)}</div>
                        </div>
                      </div>

                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-secondary btn-sm" id="save-match-btn">
                          ${store.savedMatches.has(selected.company_id) ? 'Saved' : 'Save'}
                        </button>
                        ${
                          selected.eligible
                            ? `<button type="button" class="btn btn-primary btn-sm" id="send-request-btn" data-testid="send-request-button">${icon('requests', 15)} Send request</button>`
                            : ''
                        }
                      </div>
                    </div>

                    ${
                      selected.capacity_share_note
                        ? `<div class="badge badge-success" style="margin-bottom:14px;">Capacity match: ${esc(selected.capacity_share_note)}</div>`
                        : ''
                    }

                    <div class="facts-strip-4" style="margin-bottom:16px;">
                      <div>
                        <div class="xs muted">Location</div>
                        <strong class="small">${esc(selected.city)}, ${esc(selected.state)}</strong>
                      </div>
                      <div>
                        <div class="xs muted">${direction === 'need' ? 'Minimum order' : 'Needed qty'}</div>
                        <strong class="small">${esc(selected.matched_item.min_order || selected.matched_item.quantity || 'Flexible')}</strong>
                      </div>
                      <div>
                        <div class="xs muted">${direction === 'need' ? 'Price range' : 'Budget'}</div>
                        <strong class="small">${
                          selected.matched_item.price_range?.length === 2
                            ? `${formatINR(selected.matched_item.price_range[0])}–${formatINR(selected.matched_item.price_range[1])}`
                            : selected.matched_item.budget_range?.length === 2
                              ? `${formatINR(selected.matched_item.budget_range[0])}–${formatINR(selected.matched_item.budget_range[1])}`
                              : 'Not listed'
                        }</strong>
                      </div>
                      <div>
                        <div class="xs muted">Certifications</div>
                        <strong class="small">${esc((selected.certifications || []).join(', ') || 'None')}</strong>
                      </div>
                    </div>

                    <div style="margin-bottom:18px;">
                      <h3 style="margin-bottom:8px;">Hard constraint checks (pass / fail)</h3>
                      <ul class="check-list">
                        ${(selected.checks || [])
                          .map(
                            (chk) => `
                            <li class="check-item ${chk.status}">
                              <span style="margin-top:2px;color:${chk.status === 'pass' ? 'var(--success)' : chk.status === 'fail' ? 'var(--danger)' : 'var(--warn)'}">
                                ${icon(chk.status === 'pass' ? 'check' : chk.status === 'fail' ? 'x' : 'alert', 16)}
                              </span>
                              <div>
                                <div class="small" style="font-weight:600;color:var(--ink);">${esc(chk.label)}</div>
                                <div class="xs">${esc(chk.detail)}</div>
                              </div>
                            </li>`
                          )
                          .join('')}
                      </ul>
                    </div>

                    ${
                      selected.eligible
                        ? `<div style="margin-bottom:18px;">
                             <h3 style="margin-bottom:10px;">Score breakdown (${selected.score}/100)</h3>
                             <div style="display:flex;flex-direction:column;gap:10px;">
                               ${(selected.breakdown || [])
                                 .map((b) => {
                                   const pct = Math.round((b.score / Math.max(1, b.max)) * 100);
                                   return `
                                     <div>
                                       <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:3px;">
                                         <strong style="color:var(--ink);">${esc(b.label)}</strong>
                                         <span class="tabular">${b.score} / ${b.max}</span>
                                       </div>
                                       <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                                       <div class="xs muted" style="margin-top:3px;">${esc(b.reason)}</div>
                                     </div>`;
                                 })
                                 .join('')}
                             </div>
                           </div>`
                        : ''
                    }

                    ${
                      selected.semantic_terms?.length
                        ? `<div style="margin-bottom:18px;">
                             <div class="xs muted" style="font-weight:600;margin-bottom:6px;">TERMS DRIVING SEMANTIC SCORE (${Math.round((selected.semantic_score || 0) * 100)}%)</div>
                             <div style="display:flex;gap:6px;flex-wrap:wrap;">
                               ${selected.semantic_terms.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}
                             </div>
                           </div>`
                        : ''
                    }

                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start;">
                      <div class="card card-flat" style="padding:14px;background:var(--bg);">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                          <strong class="small">Trust signals (${selected.trust?.total ?? 0}/100)</strong>
                          ${trustDotsHtml(selected.trust?.dots, selected.trust?.total)}
                        </div>
                        <div style="display:flex;flex-direction:column;gap:5px;">
                          ${(selected.trust?.breakdown || [])
                            .map(
                              (tb) => `
                              <div class="xs" style="display:flex;justify-content:space-between;gap:8px;">
                                <span>${esc(tb.label)} ${tb.badge ? `<span class="badge xs">${esc(tb.badge)}</span>` : ''}</span>
                                <strong class="tabular">${tb.score}/${tb.max}</strong>
                              </div>`
                            )
                            .join('')}
                        </div>
                        <div class="xs muted" style="margin-top:8px;">${esc(selected.trust?.disclaimer || '')}</div>
                      </div>

                      <div>
                        <div id="match-route-map" class="df-leaflet-map df-leaflet-route" aria-label="Interactive Leaflet route map between ${esc(company.city)} and ${esc(selected.city)}"></div>
                      </div>
                    </div>
                  </article>`
              }
            </div>
          </div>
        `;

        // Bind events
        container.querySelectorAll('[data-dir]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            direction = btn.dataset.dir;
            itemId = '';
            data = await fetchMatches();
            if (direction === 'offer' && cid === 'c001' && data.matches.length > 0) markDemoStep(4);
            renderView();
          });
        });

        const itemSel = container.querySelector('#item-selector');
        if (itemSel) {
          itemSel.addEventListener('change', async () => {
            itemId = itemSel.value;
            data = await fetchMatches();
            renderView();
          });
        }

        container.querySelector('#excluded-toggle').addEventListener('click', () => {
          showExcluded = !showExcluded;
          renderView();
        });

        container.querySelector('#match-list-mode').addEventListener('change', (e) => {
          const v = e.target.value;
          if (v === 'excluded') {
            showExcluded = true;
          } else {
            showExcluded = false;
            filterMode = v;
          }
          renderView();
        });

        const listSearch = container.querySelector('#match-list-search');
        listSearch.addEventListener('input', () => {
          searchText = listSearch.value;
          renderView();
          const newInput = container.querySelector('#match-list-search');
          if (newInput) {
            newInput.focus();
            newInput.setSelectionRange(searchText.length, searchText.length);
          }
        });

        const applyServerFilters = async () => {
          filters.state = container.querySelector('#filter-state').value;
          filters.certifications = container.querySelector('#filter-cert').value;
          filters.verified_only = container.querySelector('#filter-verified').checked ? 'true' : '';
          data = await fetchMatches();
          renderView();
        };

        container.querySelector('#filter-state').addEventListener('change', applyServerFilters);
        container.querySelector('#filter-cert').addEventListener('change', applyServerFilters);
        container.querySelector('#filter-verified').addEventListener('change', applyServerFilters);

        container.querySelectorAll('[data-clear]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            filters[btn.dataset.clear] = '';
            data = await fetchMatches();
            renderView();
          });
        });

        container.querySelectorAll('.match-row-card').forEach((card) => {
          card.addEventListener('click', () => {
            selectedId = card.dataset.companyId;
            renderView();
          });
          card.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const cards = [...container.querySelectorAll('.match-row-card')];
              const idx = cards.indexOf(card);
              const nextIdx = e.key === 'ArrowDown' ? Math.min(cards.length - 1, idx + 1) : Math.max(0, idx - 1);
              selectedId = cards[nextIdx].dataset.companyId;
              renderView();
              const target = container.querySelector(`.match-row-card[data-company-id="${selectedId}"]`);
              if (target) target.focus();
            }
          });
        });

        const saveBtn = container.querySelector('#save-match-btn');
        if (saveBtn && selected) {
          saveBtn.addEventListener('click', () => {
            const saved = toggleSavedMatch(selected.company_id);
            showToast(saved ? `Saved ${selected.company_name}` : `Removed ${selected.company_name} from saved`);
            renderView();
          });
        }

        const sendBtn = container.querySelector('#send-request-btn');
        if (sendBtn && selected) {
          sendBtn.addEventListener('click', () => openSendRequestModal(selected));
        }

        const routeMapEl = container.querySelector('#match-route-map');
        if (routeMapEl && selected) {
          mountRouteLeafletMap(routeMapEl, {
            fromCity: company.city,
            fromState: company.state,
            fromLabel: company.name,
            toCity: selected.city,
            toState: selected.state,
            toLabel: selected.company_name
          });
        }
      }

      renderView();
    }
  });
}
