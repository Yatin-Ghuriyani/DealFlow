import { renderAppShell, setPageMeta } from '../ui.js';

export async function renderNotFound({ router, pathname }) {
  setPageMeta('Page Not Found', 'The requested DealFlow route was not found.');
  renderAppShell({
    currentPath: pathname,
    router,
    pageHtml: `
      <div class="empty-state" style="max-width:560px;margin:24px auto;">
        <h1>Page not found (404)</h1>
        <p class="muted">We could not find <code>${pathname}</code>. Jump to one of the main views below:</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <a href="/dashboard" class="btn btn-primary btn-sm">Dashboard</a>
          <a href="/start?preset=sharma" class="btn btn-secondary btn-sm">Intake wizard</a>
          <a href="/matches" class="btn btn-secondary btn-sm">Matches</a>
          <a href="/judging" class="btn btn-secondary btn-sm">Judging guide</a>
        </div>
      </div>
    `
  });
}
