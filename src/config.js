// Live app settings from the admin panel. Loaded from the server on every start (and cached on the
// device for offline / instant start), so admin changes reach the website and the Android app at once.
import { DEFAULT_SETTINGS } from '../shared/settings.js';
import { applyCategorySettings } from '../shared/categories.js';
import { api } from './api.js';

const KEY = 'nearby.config';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
export const cfg = { settings: structuredCloneSafe(DEFAULT_SETTINGS), ai: { search: false, write: false }, auth: { google: false, verify: false, reset: false }, loaded: false };
function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }

function merge(s) {
  const d = DEFAULT_SETTINGS; const x = s || {};
  return { ...d, ...x, banner: { ...d.banner, ...(x.banner || {}) }, maintenance: { ...d.maintenance, ...(x.maintenance || {}) }, features: { ...d.features, ...(x.features || {}) }, limits: { ...d.limits, ...(x.limits || {}) }, categories: { overrides: {}, custom: [], ...(x.categories || {}) }, pages: { ...d.pages, ...(x.pages || {}) }, firebase: { ...d.firebase, ...(x.firebase || {}) }, map: { ...d.map, ...(x.map || {}) }, ads: { ...d.ads, ...(x.ads || {}) } };
}

function shade(hex, f) { // f < 0 darker, f > 0 lighter (mix with white)
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r = Math.round(r * (1 + f)); g = Math.round(g * (1 + f)); b = Math.round(b * (1 + f)); } else { r = Math.round(r + (255 - r) * f); g = Math.round(g + (255 - g) * f); b = Math.round(b + (255 - b) * f); }
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function applyConfig() {
  const s = cfg.settings;
  applyCategorySettings(s.categories);
  const root = document.documentElement.style; const c = /^#[0-9a-f]{6}$/i.test(s.brandColor) ? s.brandColor : DEFAULT_SETTINGS.brandColor;
  root.setProperty('--brand', c); root.setProperty('--brand-shade', shade(c, -0.22)); root.setProperty('--brand-tint', shade(c, 0.9));
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = c;
  document.querySelectorAll('[data-appname]').forEach((el) => { el.textContent = s.appName; });
  const brand = document.querySelector('.brand'); if (brand) brand.setAttribute('aria-label', `${s.appName} home`);
  const bar = document.getElementById('banner');
  if (bar) {
    const on = s.banner.on && s.banner.text && !sessionStorage.getItem('nearby.banner.closed.' + s.banner.text);
    bar.hidden = !on; bar.className = 'banner ' + (s.banner.tone || 'info');
    if (on) {
      bar.innerHTML = '';
      const t = document.createElement(s.banner.link ? 'a' : 'span'); t.textContent = s.banner.text; if (s.banner.link) { t.href = s.banner.link; if (/^https?:/.test(s.banner.link)) { t.target = '_blank'; t.rel = 'noopener'; } }
      const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.textContent = '✕';
      x.onclick = () => { try { sessionStorage.setItem('nearby.banner.closed.' + s.banner.text, '1'); } catch (e) { /* private mode */ } bar.hidden = true; };
      bar.append(t, x);
    }
  }
}

/** Uses the cached copy right away, then fetches the latest. Calls onChange if anything changed. */
export function loadConfig(onChange) {
  const cached = read();
  if (cached) { cfg.settings = merge(cached.settings); cfg.ai = cached.ai || cfg.ai; cfg.auth = cached.auth || cfg.auth; }
  applyConfig();
  return api('/api/config').then((j) => {
    const before = JSON.stringify({ s: cfg.settings, a: cfg.ai, u: cfg.auth });
    cfg.settings = merge(j.settings); cfg.ai = j.ai || { search: false, write: false }; cfg.auth = j.auth || cfg.auth; cfg.loaded = true;
    try { localStorage.setItem(KEY, JSON.stringify({ settings: j.settings, ai: cfg.ai, auth: cfg.auth })); } catch (e) { /* full */ }
    applyConfig();
    if (JSON.stringify({ s: cfg.settings, a: cfg.ai, u: cfg.auth }) !== before && onChange) onChange();
  }).catch(() => { /* offline: keep cached settings */ });
}
export function setConfig(settings) { cfg.settings = merge(settings); try { const c = read() || {}; localStorage.setItem(KEY, JSON.stringify({ ...c, settings })); } catch (e) { /* full */ } applyConfig(); }
