export class Router {
  constructor(routes, onNavigate) {
    this.routes = routes;
    this.onNavigate = onNavigate;
  }

  match(pathname) {
    const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    for (const r of this.routes) {
      const paramNames = [];
      const regexStr =
        '^' +
        r.path.replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
          paramNames.push(key);
          return '([^/]+)';
        }) +
        '$';
      const m = clean.match(new RegExp(regexStr));
      if (m) {
        const params = {};
        paramNames.forEach((name, idx) => {
          params[name] = decodeURIComponent(m[idx + 1]);
        });
        return { route: r, params };
      }
    }
    return null;
  }

  async navigate(url, replace = false) {
    const target = new URL(url, window.location.origin);
    if (replace) {
      window.history.replaceState({}, '', target.pathname + target.search);
    } else if (target.pathname + target.search !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', target.pathname + target.search);
    }
    await this.resolveCurrent();
  }

  async resolveCurrent() {
    const pathname = window.location.pathname;
    const searchParams = new URLSearchParams(window.location.search);
    const matched = this.match(pathname);
    await this.onNavigate(matched, searchParams, pathname);
  }

  start() {
    window.addEventListener('popstate', () => {
      this.resolveCurrent();
    });
    document.addEventListener('click', (e) => {
      const anchor = e.target.closest('a[href]');
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.target === '_blank') return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) return;
      e.preventDefault();
      this.navigate(href);
    });
    return this.resolveCurrent();
  }
}
