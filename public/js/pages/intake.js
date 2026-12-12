import { apiFetch, markDemoStep, store, syncSessionCompany } from '../api.js';
import { icon } from '../icons.js';
import { esc, renderAppShell, setPageMeta, showToast } from '../ui.js';

const PRESETS = [
  {
    id: 'sharma',
    label: 'Sharma Foods (Demo Scenario)',
    text: 'Sharma Foods, a snack maker in Bhopal, Madhya Pradesh, needs printed food-grade pouches: 20,000 units per month, delivery in Madhya Pradesh, FSSAI-compliant material, budget Rs 2.5-4 per unit. We also have spare production capacity of 8 tonnes per month to offer as contract manufacturing of namkeen, minimum order 500 kg across Madhya Pradesh, Maharashtra and Chhattisgarh.'
  },
  {
    id: 'vindhya',
    label: 'Vindhya Logistics (Fleet SaaS)',
    text: 'Vindhya Logistics in Jabalpur, Madhya Pradesh needs GPS fleet tracking software and route planning for 80 vehicles, budget Rs 40,000-90,000 per month. We also offer part-truckload freight across Madhya Pradesh, Chhattisgarh and Maharashtra, minimum order 200 kg.'
  },
  {
    id: 'narmada',
    label: 'Narmada Flexipack (BOPP + Pouches)',
    text: 'Narmada Flexipack in Indore, Madhya Pradesh needs regular supply of BOPP film, 5 tonnes per month, delivery in Madhya Pradesh. We offer FSSAI-compliant flexible laminate pouches across MP, Gujarat and Rajasthan, minimum order 10,000 units, Rs 2.8-5.5 per unit.'
  }
];

function confBadge(val) {
  const c = Number(val || 0);
  if (c >= 0.8) return '<span class="conf-dot conf-high" title="High confidence"></span>';
  if (c >= 0.55) return '<span class="conf-dot conf-med" title="Medium confidence"></span>';
  return '<span class="conf-dot conf-low" title="Low confidence — please review"></span>';
}

function renderHighlightedText(text, spans) {
  if (!text) return '<span class="muted">Type or pick an example prompt to inspect extracted spans.</span>';
  if (!spans || !spans.length) return esc(text);

  let html = '';
  let cursor = 0;
  for (const s of spans) {
    if (s.start > cursor) {
      html += esc(text.slice(cursor, s.start));
    }
    const kindClass = `hl-${s.kind || 'company'}`;
    html += `<span class="hl-span ${kindClass}" title="${esc(s.label)}: ${esc(s.value)}">${esc(text.slice(s.start, s.end))} <sup class="xs" style="opacity:0.75">[${esc(s.label)}]</sup></span>`;
    cursor = s.end;
  }
  if (cursor < text.length) {
    html += esc(text.slice(cursor));
  }
  return html;
}

export async function renderIntake({ router, searchParams }) {
  setPageMeta('Plain-language Intake', 'Describe what your business needs and offers in plain language.');

  const presetId = searchParams.get('preset') || 'sharma';
  const initialPreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];

  let draft = null;
  let currentText = initialPreset.text;
  try {
    const res = await apiFetch('/api/intake/parse', { method: 'POST', body: { text: currentText } });
    draft = res.draft;
    markDemoStep(1);
  } catch {
    draft = null;
  }

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-row">
        <div class="page-header-left">
          <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
          <div>
            <h1>Plain-language business intake</h1>
            <p class="muted small" style="margin:4px 0 0;">Type what you need to buy and what capacity or service you offer. DealFlow extracts structured constraints with confidence signals.</p>
          </div>
        </div>
        <div class="page-header-meta">
          <span id="parsed-by-badge" class="badge badge-accent">Parsed by: ${esc(draft?.parsed_by || 'rules')}</span>
        </div>
      </div>
    </div>

    <div class="intake-grid">
      <section class="card" aria-label="Free-text input and span highlights">
        <div class="card-header">
          <h2>1. Describe your business</h2>
          <span class="xs muted">Live extraction</span>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          ${PRESETS.map((p) => `<button type="button" class="btn btn-secondary btn-sm preset-btn" data-preset="${esc(p.id)}">${esc(p.label)}</button>`).join('')}
        </div>

        <div class="field" style="margin-bottom:14px;">
          <label for="intake-textarea">What do you need and what do you offer?</label>
          <textarea id="intake-textarea" class="textarea" data-testid="intake-textarea" rows="6">${esc(currentText)}</textarea>
        </div>

        <div style="display:flex;gap:10px;align-items:center;margin-bottom:16px;">
          <button type="button" class="btn btn-secondary" id="reparse-btn">${icon('spark', 16)} Extract fields</button>
          <span class="xs muted">Underlined labels show non-colour cues for every extracted span.</span>
        </div>

        <div>
          <div class="xs muted" style="font-weight:600;margin-bottom:6px;">EXTRACTED SOURCE SPANS</div>
          <div id="span-preview" class="span-preview">${renderHighlightedText(currentText, draft?.spans || [])}</div>
        </div>
      </section>

      <section class="card" aria-label="Editable structured profile">
        <div class="card-header">
          <h2>2. Structured profile draft</h2>
          <span class="xs muted">Green = high confidence · Amber = review</span>
        </div>

        <form id="intake-form" style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label for="f-name">${confBadge(draft?.company_name?.confidence)} Company name</label>
              <input id="f-name" class="input" required value="${esc(draft?.company_name?.value || 'Sharma Foods')}" />
            </div>
            <div class="field">
              <label for="f-industry">${confBadge(draft?.industry?.confidence)} Industry</label>
              <input id="f-industry" class="input" value="${esc(draft?.industry?.value || 'Food processing')}" />
            </div>
            <div class="field">
              <label for="f-city">${confBadge(draft?.city?.confidence)} City</label>
              <input id="f-city" class="input" required value="${esc(draft?.city?.value || 'Bhopal')}" />
            </div>
            <div class="field">
              <label for="f-state">${confBadge(draft?.state?.confidence)} State</label>
              <input id="f-state" class="input" required value="${esc(draft?.state?.value || 'Madhya Pradesh')}" />
            </div>
          </div>

          <div class="field">
            <label for="f-certs">Company certifications held (comma-separated)</label>
            <input id="f-certs" class="input" value="${esc((draft?.certifications?.length ? draft.certifications : ['FSSAI']).join(', '))}" />
          </div>

          <div id="draft-needs-box"></div>
          <div id="draft-offers-box"></div>

          <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:6px;">
            <button type="submit" class="btn btn-primary" id="build-profile-button" data-testid="build-profile-button">
              Build profile &amp; find matches ${icon('arrowRight', 16)}
            </button>
          </div>
        </form>
      </section>
    </div>
  `;

  renderAppShell({
    currentPath: '/start',
    router,
    pageHtml,
    onMount: (root) => {
      const textarea = root.querySelector('#intake-textarea');
      const preview = root.querySelector('#span-preview');
      const badge = root.querySelector('#parsed-by-badge');
      const needsBox = root.querySelector('#draft-needs-box');
      const offersBox = root.querySelector('#draft-offers-box');

      const renderStructuredItems = (d) => {
        const needs = d?.needs || [];
        const offers = d?.offers || [];

        needsBox.innerHTML = `
          <div class="xs muted" style="font-weight:600;margin-bottom:6px;">NEEDS TO BUY (${needs.length})</div>
          ${needs.length === 0 ? '<div class="xs muted">No buying needs detected. Add one in text or edit below.</div>' : ''}
          ${needs
            .map(
              (n, i) => `
              <div class="card card-flat" style="padding:12px;margin-bottom:8px;background:var(--bg);" data-need-idx="${i}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span class="badge badge-accent xs">Need #${i + 1}</span>
                  <span class="xs muted">${confBadge(n.confidence?.quantity)} Qty &amp; ${confBadge(n.confidence?.delivery_region)} Region</span>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div class="field"><label for="need-title-${i}">Requirement</label><input id="need-title-${i}" class="input need-title" value="${esc(n.title)}" /></div>
                  <div class="field"><label for="need-qty-${i}">Quantity</label><input id="need-qty-${i}" class="input need-qty" value="${esc(n.quantity || '')}" /></div>
                  <div class="field"><label for="need-region-${i}">Delivery region</label><input id="need-region-${i}" class="input need-region" value="${esc(n.delivery_region || '')}" /></div>
                  <div class="field"><label for="need-certs-${i}">Required certs</label><input id="need-certs-${i}" class="input need-certs" value="${esc((n.required_certifications || []).join(', '))}" /></div>
                  <div class="field" style="grid-column:span 2;"><label for="need-budget-${i}">Budget range (INR, e.g. 2.5-4 per_unit)</label><input id="need-budget-${i}" class="input need-budget" value="${esc(n.budget_range ? `${n.budget_range[0]}-${n.budget_range[1]} ${n.budget_unit || 'per_unit'}` : '')}" /></div>
                </div>
              </div>`
            )
            .join('')}
        `;

        offersBox.innerHTML = `
          <div class="xs muted" style="font-weight:600;margin-bottom:6px;">OFFERS / SPARE CAPACITY (${offers.length})</div>
          ${offers.length === 0 ? '<div class="xs muted">No offers or spare capacity detected yet.</div>' : ''}
          ${offers
            .map(
              (o, i) => `
              <div class="card card-flat" style="padding:12px;margin-bottom:8px;background:var(--bg);" data-offer-idx="${i}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span class="badge badge-success xs">Offer #${i + 1}</span>
                  <span class="xs muted">${confBadge(o.confidence?.monthly_capacity)} Capacity</span>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div class="field"><label for="offer-title-${i}">Capability / offer</label><input id="offer-title-${i}" class="input offer-title" value="${esc(o.title)}" /></div>
                  <div class="field"><label for="offer-cap-${i}">Monthly capacity</label><input id="offer-cap-${i}" class="input offer-cap" value="${esc(o.monthly_capacity || '')}" /></div>
                  <div class="field"><label for="offer-moq-${i}">Minimum order</label><input id="offer-moq-${i}" class="input offer-moq" value="${esc(o.min_order || '')}" /></div>
                  <div class="field"><label for="offer-reg-${i}">Regions served</label><input id="offer-reg-${i}" class="input offer-reg" value="${esc((o.regions_served || []).join(', '))}" /></div>
                </div>
              </div>`
            )
            .join('')}
        `;
      };

      renderStructuredItems(draft);

      const runParse = async (textVal) => {
        try {
          const res = await apiFetch('/api/intake/parse', { method: 'POST', body: { text: textVal } });
          draft = res.draft;
          badge.textContent = `Parsed by: ${draft.parsed_by}`;
          preview.innerHTML = renderHighlightedText(textVal, draft.spans || []);
          if (draft.company_name?.value) root.querySelector('#f-name').value = draft.company_name.value;
          if (draft.industry?.value) root.querySelector('#f-industry').value = draft.industry.value;
          if (draft.city?.value) root.querySelector('#f-city').value = draft.city.value;
          if (draft.state?.value) root.querySelector('#f-state').value = draft.state.value;
          if (draft.certifications?.length) root.querySelector('#f-certs').value = draft.certifications.join(', ');
          renderStructuredItems(draft);
          markDemoStep(1);
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      root.querySelectorAll('.preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = PRESETS.find((x) => x.id === btn.dataset.preset);
          if (!p) return;
          textarea.value = p.text;
          runParse(p.text);
        });
      });

      let debounceTimer;
      textarea.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          if (textarea.value.trim().length > 10) runParse(textarea.value);
        }, 450);
      });

      root.querySelector('#reparse-btn').addEventListener('click', () => runParse(textarea.value));

      root.querySelector('#intake-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = root.querySelector('#build-profile-button');
        btn.disabled = true;
        btn.textContent = 'Building profile...';

        try {
          const nameVal = root.querySelector('#f-name').value.trim();
          const cityVal = root.querySelector('#f-city').value.trim();
          const stateVal = root.querySelector('#f-state').value.trim();
          const industryVal = root.querySelector('#f-industry').value.trim() || 'Food processing';
          const certsVal = root
            .querySelector('#f-certs')
            .value.split(',')
            .map((s) => s.trim())
            .filter(Boolean);

          const needsPayload = [...needsBox.querySelectorAll('[data-need-idx]')].map((el, idx) => {
            const orig = draft?.needs?.[idx] || {};
            const budgetRaw = el.querySelector('.need-budget').value.trim();
            let budgetRange = orig.budget_range;
            let budgetUnit = orig.budget_unit || 'per_unit';
            const bm = budgetRaw.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*([a-z_]+)?/i);
            if (bm) {
              budgetRange = [Number(bm[1]), Number(bm[2])];
              if (bm[3]) budgetUnit = bm[3];
            }
            return {
              item_id: orig.item_id,
              title: el.querySelector('.need-title').value.trim(),
              description: orig.description || el.querySelector('.need-title').value.trim(),
              quantity: el.querySelector('.need-qty').value.trim(),
              delivery_region: el.querySelector('.need-region').value.trim(),
              required_certifications: el
                .querySelector('.need-certs')
                .value.split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              budget_range: budgetRange,
              budget_unit: budgetUnit
            };
          });

          const offersPayload = [...offersBox.querySelectorAll('[data-offer-idx]')].map((el, idx) => {
            const orig = draft?.offers?.[idx] || {};
            return {
              item_id: orig.item_id,
              title: el.querySelector('.offer-title').value.trim(),
              description: orig.description || el.querySelector('.offer-title').value.trim(),
              monthly_capacity: el.querySelector('.offer-cap').value.trim(),
              min_order: el.querySelector('.offer-moq').value.trim(),
              regions_served: el
                .querySelector('.offer-reg')
                .value.split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            };
          });

          // If user submitted Sharma Foods, preserve/upsert c001 cleanly so all starter references align
          const isSharma = /^sharma foods$/i.test(nameVal);
          const payload = {
            ...(isSharma ? { id: 'c001' } : {}),
            name: nameVal,
            industry: industryVal,
            city: cityVal,
            state: stateVal,
            employees: isSharma ? 45 : 25,
            years_active: isSharma ? 9 : 4,
            certifications: certsVal,
            needs: needsPayload,
            offers: offersPayload
          };

          const saved = await apiFetch('/api/companies', { method: 'POST', body: payload });
          await syncSessionCompany(saved.company.id);
          markDemoStep(1);
          markDemoStep(2);
          showToast(`Profile saved for ${saved.company.name}. Loading matches...`, 'success');
          await router.navigate('/matches?direction=need');
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.innerHTML = `Build profile &amp; find matches ${icon('arrowRight', 16)}`;
        }
      });
    }
  });
}
