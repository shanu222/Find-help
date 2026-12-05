// Separate admin page (/admin). It is not part of the user app: the website's menus never link to it,
// and the Android build leaves it out. Only accounts with the admin role can use it.
import { api, session } from './api.js';
import { cfg, loadConfig, setConfig } from './config.js';
import { CAT, CAT_OVERRIDES } from '../shared/categories.js';
import { viewAdmin } from './admin.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');
function toast(text, kind = '') {
  const root = $('#toasts'); while (root.children.length > 2) root.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; root.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
let current = null;
function sheet(html, { onAction } = {}) {
  closeSheet();
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button class="x" data-a="close" aria-label="Close">✕</button>${html}</div>`;
  $('#sheet-root').appendChild(bg); current = bg;
  bg.addEventListener('click', (e) => {
    if (e.target === bg) return closeSheet();
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'close') return closeSheet();
    onAction && onAction(b.dataset.a, b, e);
  });
  return bg;
}
function closeSheet() { if (current) { current.remove(); current = null; } }
const catName = (id) => CAT_OVERRIDES[id]?.name || CAT[id]?.name || id;
const render = () => { closeSheet(); viewAdmin({ view, esc, toast, sheet, closeSheet, api, session, render, setConfig, cfg, catName }); document.title = `Admin · ${cfg.settings.appName || 'Nearby'}`; };
window.addEventListener('hashchange', render);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
// Any unexpected error is shown on the page (instead of a blank screen), so it can be reported.
const showError = (msg) => { const box = document.querySelector('#adbody') || view; if (box && !box.querySelector('.aderr')) box.insertAdjacentHTML('afterbegin', `<div class="box aderr"><h2>⚠️ Something went wrong</h2><p>${esc(msg)}</p><button class="btn primary" onclick="location.reload()">Reload</button></div>`); };
window.addEventListener('error', (e) => showError(e.message || 'Script error'));
window.addEventListener('unhandledrejection', (e) => showError((e.reason && e.reason.message) || String(e.reason)));
// Wait briefly for the latest settings (name, colours), then draw once.
Promise.race([loadConfig(() => {}), new Promise((r) => setTimeout(r, 3000))]).finally(render);
