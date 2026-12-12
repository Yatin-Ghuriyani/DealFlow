import { cachedFetch } from '../api.js';
import { icon } from '../icons.js';
import { esc, renderAppShell, setPageMeta } from '../ui.js';

export async function renderApiDocs({ router }) {
  setPageMeta('API Documentation', 'Complete REST JSON API reference with example requests and responses.');
  const docs = await cachedFetch('/api/docs');

  const pageHtml = `
    <div class="page-header">
      <div class="page-header-row">
        <div class="page-header-left">
          <a href="/dashboard" class="icon-btn" aria-label="Back to dashboard">${icon('arrowLeft')}</a>
          <div>
            <h1>${esc(docs.product)} (${esc(docs.version)})</h1>
            <p class="muted small" style="margin:2px 0 0;">All endpoints return JSON and validate payloads with Zod. Errors use <code>{ error: { code, message } }</code>.</p>
          </div>
        </div>
        <a href="/api/docs" target="_blank" class="btn btn-secondary btn-sm">Raw JSON</a>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${(docs.endpoints || [])
        .map(
          (ep) => `
          <article class="card">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="badge ${ep.method === 'GET' ? 'badge-success' : 'badge-accent'}">${esc(ep.method)}</span>
              <code style="font-weight:600;color:var(--ink);">${esc(ep.path)}</code>
            </div>
            <p class="small muted" style="margin-bottom:10px;">${esc(ep.description)}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              ${
                ep.example_request
                  ? `<div class="card card-flat" style="padding:10px;background:var(--bg);"><div class="xs muted" style="margin-bottom:4px;">Example request</div><pre style="margin:0;font-size:0.78rem;overflow:auto;">${esc(typeof ep.example_request === 'string' ? ep.example_request : JSON.stringify(ep.example_request, null, 2))}</pre></div>`
                  : ''
              }
              <div class="card card-flat" style="padding:10px;background:var(--bg);"><div class="xs muted" style="margin-bottom:4px;">Example response</div><pre style="margin:0;font-size:0.78rem;overflow:auto;">${esc(JSON.stringify(ep.example_response, null, 2))}</pre></div>
            </div>
          </article>`
        )
        .join('')}
    </div>
  `;

  renderAppShell({ currentPath: '/api-docs', router, pageHtml });
}
