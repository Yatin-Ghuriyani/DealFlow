import { icon } from './icons.js';
import { DEMO_VIEWERS, store, syncSessionCompany, apiFetch, clearDemoSteps } from './api.js';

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

// Stylised dotted India SVG map with city coordinates
const CITY_COORDS = {
  'Bhopal': [140, 152],
  'Indore': [114, 156],
  'Jabalpur': [166, 150],
  'Ujjain': [112, 146],
  'Dewas': [120, 154],
  'Pithampur': [110, 160],
  'Mandideep': [144, 158],
  'Gwalior': [144, 114],
  'Mumbai': [88, 200],
  'Pune': [98, 210],
  'Nagpur': [156, 176],
  'Nashik': [98, 190],
  'Aurangabad': [116, 196],
  'Ahmedabad': [82, 146],
  'Vadodara': [88, 158],
  'Surat': [86, 174],
  'Vapi': [86, 186],
  'Jaipur': [120, 108],
  'Raipur': [190, 168],
  'Hyderabad': [152, 224],
  'Bengaluru': [136, 276],
  'Chennai': [166, 278],
  'Coimbatore': [132, 298],
  'Delhi': [134, 86],
  'Noida': [142, 88],
  'Gurugram': [130, 92],
  'Kolkata': [242, 162],
  'Ludhiana': [120, 62]
};

const STATE_FALLBACK_COORDS = {
  'Madhya Pradesh': [140, 152],
  'Maharashtra': [112, 202],
  'Gujarat': [84, 154],
  'Rajasthan': [108, 112],
  'Chhattisgarh': [190, 168],
  'Telangana': [152, 224],
  'Andhra Pradesh': [168, 248],
  'Karnataka': [130, 266],
  'Tamil Nadu': [152, 292],
  'Kerala': [126, 304],
  'Delhi': [134, 86],
  'Uttar Pradesh': [166, 104],
  'Haryana': [126, 84],
  'Punjab': [118, 62],
  'West Bengal': [242, 162],
  'Pan India': [148, 172]
};

export function getMapPoint(city, state) {
  return CITY_COORDS[city] || STATE_FALLBACK_COORDS[state] || [148, 172];
}

export function renderIndiaRouteSvg({ fromCity, fromState, toCity, toState }) {
  const p1 = getMapPoint(fromCity, fromState);
  const p2 = getMapPoint(toCity, toState);
  const mx = (p1[0] + p2[0]) / 2;
  const my = Math.min(p1[1], p2[1]) - 22;

  return `
    <svg viewBox="0 0 320 340" width="100%" style="max-height:230px;background:var(--bg);border-radius:10px;border:1px solid var(--border)" role="img" aria-label="Route map between ${esc(fromCity || fromState)} and ${esc(toCity || toState)}">
      <path d="M122 24 L152 34 L168 62 L198 76 L240 108 L286 112 L272 152 L248 174 L224 206 L190 236 L172 284 L144 324 L120 296 L104 252 L82 204 L74 166 L52 148 L72 114 L96 88 L112 48 Z"
        fill="#ECEEF7" stroke="#CBD0DE" stroke-width="1.5" stroke-dasharray="3 3" />
      <path d="M ${p1[0]} ${p1[1]} Q ${mx} ${my} ${p2[0]} ${p2[1]}"
        fill="none" stroke="#4F46E5" stroke-width="2" stroke-dasharray="5 4" />
      <circle cx="${p1[0]}" cy="${p1[1]}" r="6" fill="#0B1B3A" stroke="#FFFFFF" stroke-width="2" />
      <circle cx="${p2[0]}" cy="${p2[1]}" r="6" fill="#4F46E5" stroke="#FFFFFF" stroke-width="2" />
      <rect x="${Math.max(8, p1[0] - 42)}" y="${Math.max(8, p1[1] - 28)}" width="94" height="20" rx="6" fill="#0B1B3A" />
      <text x="${Math.max(8, p1[0] - 42) + 47}" y="${Math.max(8, p1[1] - 28) + 14}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-family="Inter, sans-serif">${esc(fromCity || fromState)}</text>
      <rect x="${Math.min(212, Math.max(8, p2[0] - 42))}" y="${Math.min(312, p2[1] + 10)}" width="98" height="20" rx="6" fill="#4F46E5" />
      <text x="${Math.min(212, Math.max(8, p2[0] - 42)) + 49}" y="${Math.min(312, p2[1] + 10) + 14}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-family="Inter, sans-serif">${esc(toCity || toState)}</text>
    </svg>
  `;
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
        showToast('Switched viewer to Malwa Crunch (c004)');
      } else if (stepNum <= 5 && store.activeCompanyId !== 'c001') {
        await syncSessionCompany('c001');
      }
      if (stepNum === 6) {
        // Mark step 6 when viewing recipient inbox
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
    { path: '/evaluation', label: 'Evaluation', icon: 'evaluation' },
    { path: '/judging', label: 'Judging', icon: 'judging' },
    { path: '/about', label: 'About', icon: 'about' },
    { path: '/api-docs', label: 'API docs', icon: 'docs' }
  ];

  const viewerOptions = [...DEMO_VIEWERS];
  if (co && !viewerOptions.some((v) => v.id === co.id)) {
    viewerOptions.unshift({ id: co.id, name: co.name, city: co.city, state: co.state });
  }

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
              <div style="min-width:0;">
                <div class="xs muted">Viewing as</div>
                <div class="small" style="font-weight:600;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(coName)}</div>
              </div>
            </div>
            <label for="viewer-switcher" class="sr-only">Switch demo company</label>
            <select id="viewer-switcher" class="switcher-select" data-testid="viewer-switcher">
              ${viewerOptions
                .map((v) => `<option value="${esc(v.id)}" ${v.id === store.activeCompanyId ? 'selected' : ''}>${esc(v.name)} (${esc(v.city)})</option>`)
                .join('')}
            </select>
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
              <a href="/profile" class="chip" style="text-decoration:none;">
                <span class="avatar-circle" style="width:24px;height:24px;font-size:0.7rem;">${esc(initials(coName))}</span>
                <span>${esc(coName)} · ${esc(coCity)}</span>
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

  // Bind shell interactions
  const switcher = app.querySelector('#viewer-switcher');
  switcher.addEventListener('change', async () => {
    try {
      await syncSessionCompany(switcher.value);
      showToast(`Viewing as ${store.activeCompany.name}`);
      await router.resolveCurrent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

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
