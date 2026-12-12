import { icon } from './icons.js';
import { store, syncSessionCompany, apiFetch, clearDemoSteps } from './api.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function initials(name) {
  const words = String(name || 'DF').trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function formatINR(val) {
  if (val == null || !Number.isFinite(Number(val))) return '—';
  const n = Number(val);
  const dec = Math.abs(n % 1) > 0.001 && n < 1000;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: dec ? 1 : 0, maximumFractionDigits: dec ? 2 : 0 });
}

export function relativeTime(dateStr) {
  if (!dateStr) return 'just now';
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function trustDotsHtml(dots = 4, total = 80) {
  const filled = Math.max(1, Math.min(5, Number(dots || 4)));
  let html = `<span class="trust-dots" aria-label="Trust ${total} out of 100 (${filled} of 5 dots)" title="Trust ${total}/100">`;
  for (let i = 1; i <= 5; i++) {
    html += `<span class="trust-dot ${i <= filled ? 'filled' : ''}"></span>`;
  }
  html += '</span>';
  return html;
}

export function setPageMeta(title, description) {
  document.title = `${title} — DealFlow`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && description) meta.setAttribute('content', description);
}

export function showToast(message, variant = 'default') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(message)}</span><button class="btn btn-ghost btn-sm" style="color:#fff;min-height:28px;padding:0 6px" aria-label="Dismiss notification">&times;</button>`;
  el.querySelector('button').addEventListener('click', () => el.remove());
  region.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

let lastFocusEl = null;

export function openModal({ title, bodyHtml, onMount }) {
  lastFocusEl = document.activeElement;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="df-modal-title">
      <div class="modal-panel">
        <div class="modal-header">
          <h2 id="df-modal-title">${esc(title)}</h2>
          <button type="button" class="icon-btn" id="df-modal-close" aria-label="Close dialog">${icon('x')}</button>
        </div>
        <div id="df-modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  const close = () => closeModal();
  root.querySelector('#df-modal-close').addEventListener('click', close);
  root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop')) close();
  });

  const panel = root.querySelector('.modal-panel');
  const keyHandler = (e) => {
    if (e.key === 'Escape') {
      close();
      return;
    }
    if (e.key === 'Tab') {
      const focusable = panel.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  root._keyHandler = keyHandler;
  document.addEventListener('keydown', keyHandler);

  if (onMount) onMount(panel, close);
  const firstFocus = panel.querySelector('button, input, textarea, select');
  if (firstFocus) firstFocus.focus();
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root._keyHandler) {
    document.removeEventListener('keydown', root._keyHandler);
    root._keyHandler = null;
  }
  root.innerHTML = '';
  if (lastFocusEl && typeof lastFocusEl.focus === 'function') {
    lastFocusEl.focus();
    lastFocusEl = null;
  }
}

// Real Indian city & state lat/lng coordinates for Leaflet maps
const CITY_LATLNG = {
  'Bhopal': [23.2599, 77.4126],
  'Indore': [22.7196, 75.8577],
  'Jabalpur': [23.1815, 79.9864],
  'Ujjain': [23.1765, 75.7885],
  'Dewas': [22.9676, 76.0534],
  'Pithampur': [22.6133, 75.6805],
  'Mandideep': [23.0913, 77.5236],
  'Gwalior': [26.2183, 78.1828],
  'Mumbai': [19.0760, 72.8777],
  'Pune': [18.5204, 73.8567],
  'Nagpur': [21.1458, 79.0882],
  'Nashik': [19.9975, 73.7898],
  'Aurangabad': [19.8762, 75.3433],
  'Ahmedabad': [23.0225, 72.5714],
  'Vadodara': [22.3072, 73.1812],
  'Surat': [21.1702, 72.8311],
  'Vapi': [20.3893, 72.9106],
  'Rajkot': [22.3039, 70.8022],
  'Jaipur': [26.9124, 75.7873],
  'Raipur': [21.2514, 81.6296],
  'Hyderabad': [17.3850, 78.4867],
  'Bengaluru': [12.9716, 77.5946],
  'Chennai': [13.0827, 80.2707],
  'Coimbatore': [11.0168, 76.9558],
  'Delhi': [28.6139, 77.2090],
  'Noida': [28.5355, 77.3910],
  'Kanpur': [26.4499, 80.3319],
  'Gurugram': [28.4595, 77.0266],
  'Kolkata': [22.5726, 88.3639],
  'Ludhiana': [30.9010, 75.8573]
};

const STATE_LATLNG = {
  'Madhya Pradesh': [23.2599, 77.4126],
  'Maharashtra': [19.7515, 75.7139],
  'Gujarat': [22.2587, 71.1924],
  'Rajasthan': [27.0238, 74.2179],
  'Chhattisgarh': [21.2787, 81.8661],
  'Telangana': [18.1124, 79.0193],
  'Andhra Pradesh': [15.9129, 79.7400],
  'Karnataka': [15.3173, 75.7139],
  'Tamil Nadu': [11.1271, 78.6569],
  'Kerala': [10.8505, 76.2711],
  'Delhi': [28.6139, 77.2090],
  'Uttar Pradesh': [26.8467, 80.9462],
  'Haryana': [29.0588, 76.0856],
  'Punjab': [31.1471, 75.3412],
  'West Bengal': [22.9868, 87.8550],
  'Pan India': [22.5, 78.9]
};

export function getLatLng(city, state) {
  return CITY_LATLNG[city] || STATE_LATLNG[state] || [22.5, 78.9];
}

// Approximate India landmass polygon for offline/fallback Leaflet vector base
const INDIA_OUTLINE_LATLNG = [
  [35.5, 74.3], [34.5, 77.8], [32.3, 78.6], [30.2, 80.2], [28.0, 81.1],
  [27.5, 88.2], [28.2, 96.0], [26.8, 95.3], [24.0, 94.3], [22.2, 92.8],
  [24.0, 89.0], [21.6, 88.1], [19.8, 86.0], [16.5, 82.2], [13.1, 80.3],
  [9.2, 79.3], [8.1, 77.5], [10.0, 76.2], [14.8, 74.1], [19.0, 72.8],
  [21.1, 72.7], [20.7, 70.9], [22.8, 69.0], [24.2, 71.1], [27.0, 70.2],
  [30.0, 73.9], [32.7, 74.8]
];

function attachLeafletTiles(map) {
  const L = window.L;
  if (!L) return;

  // Clean vector India outline underneath tiles so the map always stays crisp even if offline
  L.polygon(INDIA_OUTLINE_LATLNG, {
    color: '#CBD0DE',
    weight: 1.5,
    fillColor: '#EEF0FF',
    fillOpacity: 0.45,
    interactive: false
  }).addTo(map);

  // CartoDB Positron light tiles (clean minimal palette, works cleanly in WebViews)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18,
    subdomains: 'abcd',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
  }).addTo(map);
}

export function mountDashboardLeafletMap(el, matches, activeCompany) {
  const L = window.L;
  if (!el || !L) return null;
  if (el._leafletMap) {
    el._leafletMap.remove();
  }

  const center = getLatLng(activeCompany?.city, activeCompany?.state);
  const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView(center, 5);
  el._leafletMap = map;
  attachLeafletTiles(map);

  // Active company home marker
  L.circleMarker(center, {
    radius: 9,
    color: '#0B1B3A',
    weight: 2.5,
    fillColor: '#0B1B3A',
    fillOpacity: 0.9
  })
    .addTo(map)
    .bindPopup(`<strong>${esc(activeCompany?.name || 'Your business')}</strong><br>${esc(activeCompany?.city || '')}, ${esc(activeCompany?.state || '')}`);

  // Group matches by city
  const byCity = new Map();
  for (const m of matches || []) {
    const key = `${m.city}|${m.state}`;
    if (!byCity.has(key)) byCity.set(key, { city: m.city, state: m.state, items: [] });
    byCity.get(key).items.push(m);
  }

  const bounds = [center];
  for (const grp of byCity.values()) {
    const pt = getLatLng(grp.city, grp.state);
    bounds.push(pt);
    const radius = Math.min(16, 6 + grp.items.length * 2);
    L.circleMarker(pt, {
      radius,
      color: '#4F46E5',
      weight: 2,
      fillColor: '#4F46E5',
      fillOpacity: 0.45
    })
      .addTo(map)
      .bindPopup(
        `<strong>${esc(grp.city)}, ${esc(grp.state)}</strong><br>${grp.items.length} eligible match${grp.items.length > 1 ? 'es' : ''}<br><span style="color:#5A6480">${esc(grp.items.slice(0, 3).map((x) => x.company_name).join(', '))}</span>`
      );
  }

  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [26, 26], maxZoom: 7 });
  }
  setTimeout(() => map.invalidateSize(), 120);
  return map;
}

export function mountRouteLeafletMap(el, { fromCity, fromState, fromLabel, toCity, toState, toLabel }) {
  const L = window.L;
  if (!el || !L) return null;
  if (el._leafletMap) {
    el._leafletMap.remove();
  }

  const p1 = getLatLng(fromCity, fromState);
  const p2 = getLatLng(toCity, toState);
  const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView(p1, 5);
  el._leafletMap = map;
  attachLeafletTiles(map);

  L.circleMarker(p1, {
    radius: 8,
    color: '#0B1B3A',
    weight: 2.5,
    fillColor: '#0B1B3A',
    fillOpacity: 0.9
  })
    .addTo(map)
    .bindPopup(`<strong>${esc(fromLabel || 'Your company')}</strong><br>${esc(fromCity || fromState)}`);

  L.circleMarker(p2, {
    radius: 8,
    color: '#4F46E5',
    weight: 2.5,
    fillColor: '#4F46E5',
    fillOpacity: 0.9
  })
    .addTo(map)
    .bindPopup(`<strong>${esc(toLabel || 'Partner')}</strong><br>${esc(toCity || toState)}`);

  L.polyline([p1, p2], {
    color: '#4F46E5',
    weight: 3,
    dashArray: '6 6',
    opacity: 0.85
  }).addTo(map);

  map.fitBounds([p1, p2], { padding: [36, 36], maxZoom: 8 });
  setTimeout(() => map.invalidateSize(), 120);
  return map;
}

export const DEMO_SCENARIO_STEPS = [
  {
    num: 1,
    title: 'Sharma Foods enters plain-language needs & spare capacity',
    hint: 'Click the Sharma Foods preset on /start and inspect the highlighted spans.',
    path: '/start?preset=sharma'
  },
  {
    num: 2,
    title: 'Structured profile built from free text',
    hint: 'Click "Build profile & find matches" to persist Sharma Foods (c001).',
    path: '/start?preset=sharma'
  },
  {
    num: 3,
    title: 'Top printed-pouch matches + "Why not?" exclusions',
    hint: 'Verify Narmada Flexipack #1 and Coastal Pack excluded with 3 reasons.',
    path: '/matches?direction=need'
  },
  {
    num: 4,
    title: 'Contract manufacturing buyer for 8 tonnes spare capacity',
    hint: 'Switch to "For what you offer" to see Malwa Crunch ("2 of your 8 tonnes").',
    path: '/matches?direction=offer'
  },
  {
    num: 5,
    title: 'Send connection request with editable generated intro',
    hint: 'Open "Send request" on Malwa Crunch (or Narmada), edit if desired, and send.',
    path: '/matches?direction=offer'
  },
  {
    num: 6,
    title: 'Recipient sees request & frozen match reasons',
    hint: 'Switches viewer to Malwa Crunch (c004) and opens Inbox on /requests.',
    path: '/requests?box=in',
    switchViewer: 'c004'
  }
];

export function renderDemoGuideDrawer(router) {
  const existing = document.getElementById('demo-guide-drawer');
  if (existing) existing.remove();
  if (!store.demoGuideOpen) return;

  const doneCount = DEMO_SCENARIO_STEPS.filter((s) => store.demoStepsDone.has(s.num)).length;
  const drawer = document.createElement('aside');
  drawer.id = 'demo-guide-drawer';
  drawer.className = 'demo-guide-drawer';
  drawer.setAttribute('aria-label', 'Guided 6-step judge demo checklist');

  drawer.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
      <div>
        <strong style="color:var(--ink);font-size:0.95rem;">Demo guide (Sharma Foods)</strong>
        <div class="xs muted">${doneCount} of 6 steps completed</div>
      </div>
      <button type="button" class="icon-btn" style="width:34px;height:34px" id="close-demo-guide" aria-label="Close demo guide">${icon('x', 16)}</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
      ${DEMO_SCENARIO_STEPS.map((s) => {
        const done = store.demoStepsDone.has(s.num);
        return `
          <div class="demo-step-item ${done ? 'done' : ''}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="xs" style="font-weight:600;color:${done ? 'var(--success)' : 'var(--ink)'}">
                ${done ? '✓ ' : ''}${s.num}. ${esc(s.title)}
              </span>
            </div>
            <div class="xs muted">${esc(s.hint)}</div>
            <div>
              <button type="button" class="btn btn-secondary btn-sm take-me-btn" data-step="${s.num}" data-path="${esc(s.path)}" data-viewer="${esc(s.switchViewer || '')}">
                Take me there ${icon('arrowRight', 14)}
              </button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid var(--border);padding-top:10px;">
      <button type="button" class="btn btn-ghost btn-sm" id="reset-demo-btn">${icon('reset', 14)} Reset demo</button>
      <a href="/judging" class="xs" style="font-weight:500;">Open /judging trace</a>
    </div>
  `;

  drawer.querySelector('#close-demo-guide').addEventListener('click', () => {
    store.demoGuideOpen = false;
    drawer.remove();
  });

  drawer.querySelectorAll('.take-me-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetPath = btn.getAttribute('data-path');
      const switchViewer = btn.getAttribute('data-viewer');
      const stepNum = Number(btn.getAttribute('data-step'));
      if (switchViewer) {
        await syncSessionCompany(switchViewer);
        showToast('Switched account to Malwa Crunch (c004)');
      } else if (stepNum <= 5 && store.activeCompanyId !== 'c001') {
        await syncSessionCompany('c001');
      }
      if (stepNum === 6) {
        store.demoStepsDone.add(6);
      }
      await router.navigate(targetPath);
    });
  });

  drawer.querySelector('#reset-demo-btn').addEventListener('click', async () => {
    try {
      await apiFetch('/api/demo/reset', { method: 'POST' });
      clearDemoSteps();
      await syncSessionCompany('c001');
      showToast('Demo state reset to baseline (Sharma Foods)', 'success');
      await router.navigate('/start?preset=sharma');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.body.appendChild(drawer);
}

export function renderAppShell({ currentPath, router, pageHtml, onMount }) {
  const app = document.getElementById('app');
  const co = store.activeCompany;
  const coName = co?.name || 'Sharma Foods';
  const coCity = co?.city || 'Bhopal';

  const navPrimary = [
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/matches', label: 'Matches', icon: 'matches' },
    { path: '/explore', label: 'Explore', icon: 'explore' },
    { path: '/requests', label: 'Requests', icon: 'requests', badge: store.unreadInboxCount },
    { path: '/pipeline', label: 'Pipeline', icon: 'pipeline' },
    { path: '/profile', label: 'My profile', icon: 'profile' },
    { path: '/pricing', label: 'Pricing', icon: 'pricing' }
  ];

  const navSecondary = [
    { path: '/start', label: 'Intake wizard', icon: 'start' },
    { path: '/login', label: 'Switch account', icon: 'profile' },
    { path: '/evaluation', label: 'Evaluation', icon: 'evaluation' },
    { path: '/judging', label: 'Judging', icon: 'judging' },
    { path: '/about', label: 'About', icon: 'about' },
    { path: '/api-docs', label: 'API docs', icon: 'docs' }
  ];

  app.innerHTML = `
    <div class="shell-outer">
      <div class="shell-frame">
        <aside class="sidebar" id="app-sidebar" aria-label="Main navigation">
          <div class="sidebar-brand">
            <a href="/" class="brand-link">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;background:var(--ink);color:#fff;">
                ${icon('logo', 18)}
              </span>
              <span>DealFlow</span>
            </a>
            <span class="badge badge-accent xs">Demo mode</span>
          </div>

          <div class="switcher-card">
            <div class="switcher-top">
              <span class="avatar-circle" aria-hidden="true">${esc(initials(coName))}</span>
              <div style="min-width:0;flex:1;">
                <div class="xs muted">Signed in as</div>
                <div class="small" style="font-weight:600;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(coName)}</div>
                <div class="xs muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(coCity)}, ${esc(co?.state || '')}</div>
              </div>
            </div>
            <a href="/login" class="btn btn-secondary btn-sm" style="width:100%;" data-testid="switch-company-link">
              Switch company
            </a>
          </div>

          <div class="sidebar-search">
            <span class="search-icon">${icon('explore', 15)}</span>
            <label for="sidebar-quick-search" class="sr-only">Quick search companies</label>
            <input id="sidebar-quick-search" type="search" placeholder="Search suppliers..." />
            <span class="kbd-hint" aria-hidden="true">/</span>
          </div>

          <nav class="nav-list" aria-label="Primary pages">
            ${navPrimary
              .map((n) => {
                const active = currentPath === n.path || (n.path !== '/' && currentPath.startsWith(n.path));
                return `
                  <a href="${n.path}" class="nav-item ${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''}>
                    ${icon(n.icon, 18)}
                    <span style="flex:1">${esc(n.label)}</span>
                    ${n.badge ? `<span class="badge badge-accent xs">${n.badge}</span>` : ''}
                  </a>
                `;
              })
              .join('')}
          </nav>

          <hr class="nav-divider" />

          <nav class="nav-list" aria-label="Verification & documentation">
            ${navSecondary
              .map((n) => {
                const active = currentPath === n.path;
                return `
                  <a href="${n.path}" class="nav-item ${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''}>
                    ${icon(n.icon, 18)}
                    <span>${esc(n.label)}</span>
                  </a>
                `;
              })
              .join('')}
          </nav>

          <div class="upgrade-box">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <strong class="small" style="color:var(--ink);">Plan: ${esc(store.plan.charAt(0).toUpperCase() + store.plan.slice(1))}</strong>
              <span class="badge xs">Mocked</span>
            </div>
            <p class="xs muted" style="margin:0;">Unlock unlimited active needs, opportunity alerts, and verified badge.</p>
            <a href="/pricing" class="btn btn-primary btn-sm">View plans</a>
          </div>
        </aside>

        <div class="shell-main">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="icon-btn mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="app-sidebar">
                ${icon('menu')}
              </button>
              <div class="topbar-search-wrap">
                ${icon('explore', 16)}
                <label for="topbar-global-search" class="sr-only">Search companies or needs</label>
                <input id="topbar-global-search" type="search" placeholder="Search pouches, BOPP, Bhopal..." />
              </div>
            </div>
            <div class="topbar-right">
              <button type="button" class="btn btn-secondary btn-sm" id="demo-guide-btn" data-testid="demo-guide-button">
                ${icon('judging', 15)} Demo guide (${store.demoStepsDone.size}/6)
              </button>
              <a href="/requests?box=in" class="icon-btn" aria-label="Incoming requests (${store.unreadInboxCount} pending)">
                ${icon('bell')}
                ${store.unreadInboxCount > 0 ? '<span class="notif-dot"></span>' : ''}
              </a>
              <a href="/login" class="chip" style="text-decoration:none;" title="Click to switch company on /login">
                <span class="avatar-circle" style="width:24px;height:24px;font-size:0.7rem;">${esc(initials(coName))}</span>
                <span>${esc(coName)} · Switch</span>
              </a>
            </div>
          </header>

          <main id="main-content" class="main-content" tabindex="-1">
            ${pageHtml}
          </main>

          <footer class="shell-footer">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="badge">Demo data</span>
              <span>All company profiles, verification checks &amp; payments are synthetic/mocked for HackNova 2026.</span>
            </div>
            <div class="footer-links">
              <a href="/about">About</a>
              <a href="/api-docs">API docs</a>
              <a href="/evaluation">Evaluation</a>
              <a href="/judging">Judging</a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  `;

  const handleGlobalSearch = (inputEl) => {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && inputEl.value.trim()) {
        router.navigate(`/explore?q=${encodeURIComponent(inputEl.value.trim())}`);
      }
    });
  };
  handleGlobalSearch(app.querySelector('#sidebar-quick-search'));
  handleGlobalSearch(app.querySelector('#topbar-global-search'));

  const mobileBtn = app.querySelector('#mobile-menu-toggle');
  const sidebar = app.querySelector('#app-sidebar');
  mobileBtn.addEventListener('click', () => {
    const open = sidebar.classList.toggle('open');
    mobileBtn.setAttribute('aria-expanded', String(open));
  });

  app.querySelector('#demo-guide-btn').addEventListener('click', () => {
    store.demoGuideOpen = !store.demoGuideOpen;
    renderDemoGuideDrawer(router);
  });

  renderDemoGuideDrawer(router);
  if (onMount) onMount(app.querySelector('#main-content'));
}
