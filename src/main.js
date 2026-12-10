// Nearby web app: explore nearby, categories, map, details, add/edit listings, account.
import { CATEGORIES, CAT, GROUPS, DAYS, openStatus, fmtTime, distanceKm, matchCategories, CAT_OVERRIDES, isHidden, catIcon } from '../shared/categories.js';
import { cfg, loadConfig, setConfig } from './config.js';
import { countryProfile, COUNTRY_CODES, countryName, isCountry } from '../shared/countries.js';
import { normalizePhone, formatPhone, phoneExample } from '../shared/phone.js';
import { api, API, ApiError, session, setSession, signedIn, loc, setLoc, hasLoc, locate, saved, isSaved, toggleSaved, recent, addRecent, draft, photoUrl, prefs, setPrefs, lang, deviceTz, localeCountry } from './api.js';
import { resultsMap, pinPicker, miniMap, dispose } from './map.js';
import { shrinkImage } from './image.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');
const WORLD = { lat: 20, lng: 10 };
const DAYNAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

// ---------------- country behaviour ----------------
// The app adapts to the country of the chosen location: names of services, currency, distance units,
// 12/24-hour clock, first day of the week and phone number format.
let R = countryProfile(prefs.country);
function setCountry(cc, source) {
  cc = isCountry(cc) ? cc.toUpperCase() : '';
  if (!cc) return false;
  if (source === 'guess' && prefs.countrySource && prefs.countrySource !== 'guess') return false;
  const changed = cc !== R.cc;
  setPrefs({ country: cc, countrySource: source }); R = countryProfile(cc); updateLocLabel();
  return changed;
}
const catName = (id) => CAT_OVERRIDES[id]?.name || R.names[id] || CAT[id]?.name || '';
const S = () => cfg.settings;
const appName = () => S().appName || 'Nearby';
const isAdminUser = () => session.user?.role === 'admin';
const popularIds = () => (S().popular?.length ? S().popular : R.popular).filter((id) => CAT[id] && !isHidden(id));
const visibleCats = () => CATEGORIES.filter((c) => !isHidden(c.id));
const useMiles = () => (prefs.units === 'mi' ? true : prefs.units === 'km' ? false : R.miles);
const KM_PER_MI = 1.609344;
const distText = (km) => {
  if (km == null) return '';
  if (useMiles()) { const mi = km / KM_PER_MI; return mi < 0.1 ? `${Math.round(km * 3280.84)} ft` : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`; }
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
};
const rangeText = (km) => (useMiles() ? `${Math.max(1, Math.round(km / KM_PER_MI))} mi` : `${Math.round(km)} km`);
const radiusSteps = () => (useMiles() ? [1, 2, 5, 10, 15].map((m) => [+(m * KM_PER_MI).toFixed(3), `${m} mi`]) : [1, 3, 5, 10, 25].map((k) => [k, `${k} km`]));
const priceLabels = () => { const s = R.symbol; const one = [...s].length === 1; return ['', `${s} Budget`, `${one ? s.repeat(2) : s} Moderate`, `${one ? s.repeat(3) : s} Premium`]; };
const tfmt = (t) => fmtTime(t, R.hour12);
const weekOrder = () => { const i = (R.firstDay || 1) - 1; return [...DAYS.slice(i), ...DAYS.slice(0, i)]; };
const todayIn = (tz) => { try { if (tz) return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(new Date()).toLowerCase().slice(0, 3); } catch (e) { /* device day */ } return DAYS[(new Date().getDay() + 6) % 7]; };
const phoneHint = (cc) => phoneExample(cc || R.cc || 'US');

let cleanup = [];
const items = new Map(); // id -> item, for opening details from lists
const remember = (list) => list.forEach((x) => items.set(x.id, x));

// ---------------- small UI helpers ----------------
function toast(text, kind = '') {
  const root = $('#toasts'); while (root.children.length > 2) root.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; root.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
const starText = (r, n) => (r ? `<span class="stars">★ ${r.toFixed(1)}</span><span>(${n})</span>` : '');
const telHref = (p) => 'tel:' + p;
const waHref = (p, name) => `https://wa.me/${String(p).replace(/\D/g, '')}?text=${encodeURIComponent((S().whatsappGreeting || 'Hello! I found {name} on {app}.').replace(/\{name\}/g, name).replace(/\{app\}/g, appName()))}`;
const dirHref = (it) => `https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}`;
const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z" fill="currentColor"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4zm2 2v12.3l4-2.7 4 2.7V5z" fill="currentColor"/></svg>',
  saved: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>',
  gps: '<svg viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 3h-2.1A7 7 0 0 0 13 5.1V3h-2v2.1A7 7 0 0 0 5.1 11H3v2h2.1a7 7 0 0 0 5.9 5.9V21h2v-2.1a7 7 0 0 0 5.9-5.9H21z" fill="currentColor"/></svg>',
};

let sheetEl = null; let sheetGuard = false;
function sheet(html, { onAction, onClose } = {}) {
  closeSheet(true);
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button class="x" data-a="close" aria-label="Close">✕</button>${html}</div>`;
  $('#sheet-root').appendChild(bg);
  sheetEl = { bg, onClose };
  bg.addEventListener('click', (e) => {
    if (e.target === bg) return closeSheet();
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'close') return closeSheet();
    onAction && onAction(b.dataset.a, b, e);
  });
  if (!sheetGuard) { history.pushState({ sheet: 1 }, ''); sheetGuard = true; }
  setTimeout(() => { const f = $('input, textarea', bg); if (f && matchMedia('(min-width: 640px)').matches) f.focus(); }, 60);
  return bg;
}
function closeSheet(silent) {
  if (!sheetEl) return;
  const s = sheetEl; sheetEl = null; s.bg.remove(); s.onClose && s.onClose();
  if (!silent && sheetGuard) { sheetGuard = false; skipPop = true; history.back(); }
}
let skipPop = false;
window.addEventListener('popstate', () => {
  if (skipPop) { skipPop = false; return; }
  if (sheetEl) { sheetGuard = false; closeSheet(true); }
});

// ---------------- location ----------------
function updateLocLabel() {
  const el = $('#loclabel'); if (!el) return;
  el.textContent = hasLoc() ? (loc.label || 'Your location') : 'Choose your area';
  const f = $('#locflag'); if (f) { f.textContent = R.cc ? R.flag : '🌍'; f.title = R.cc ? R.name : 'Worldwide'; }
}
// After the location changes, follow its country (re-renders if the country changed).
function followCountry(cc) { if (setCountry(cc, 'location')) { toast(`${R.flag} Showing ${R.name}`, 'ok'); render(); } }
async function useGps() {
  const p = await locate();
  setLoc({ lat: p.lat, lng: p.lng, label: 'Current location', auto: true }); updateLocLabel();
  api(`/api/reverse?lat=${p.lat}&lng=${p.lng}&lang=${lang}`).then((r) => { if (loc.lat === p.lat) { if (r.label) { setLoc({ label: r.label }); updateLocLabel(); } if (r.country) followCountry(r.country); } }).catch(() => {});
}
function locationSheet(first = false) {
  const el = sheet(`<h2>${first ? 'Where are you?' : 'Change your area'}</h2><p class="muted">We show businesses and workers near this place, anywhere in the world.</p>
    <button class="btn primary wide" data-a="gps">${ICON.gps} Use my current location</button>
    <div class="field" style="margin-top:16px"><label for="area-q">Or search a city or area</label><input class="inp" id="area-q" placeholder="${R.cc ? `e.g. a street, area or city in ${esc(R.name)}` : 'e.g. Camden London, Dubai Marina, Gulberg Lahore'}" autocomplete="off"></div>
    <div id="area-res" class="suggest" style="position:static;box-shadow:none;padding:0"></div>
    <button class="countryrow" data-a="country"><span class="fl">${R.cc ? R.flag : '🌍'}</span><span><small>Country</small><b>${R.cc ? esc(R.name) : 'Choose your country'}</b></span><span class="muted">Change ›</span></button>
    ${first ? '<button class="btn wide" data-a="skip" style="margin-top:8px">Not now</button>' : ''}`, {
    onAction: async (a, b) => {
      if (a === 'gps') { b.innerHTML = '<span class="spin"></span> Finding you…'; try { await useGps(); closeSheet(); render(); } catch (e) { toast(e.message, 'bad'); b.innerHTML = `${ICON.gps} Use my current location`; } }
      if (a === 'skip') { closeSheet(); render(); }
      if (a === 'country') { countrySheet(); }
      if (a.startsWith('area:')) { const r = areaResults[+a.slice(5)]; setLoc({ lat: r.lat, lng: r.lng, label: r.label.split(',').slice(0, 2).join(','), auto: false }); updateLocLabel(); closeSheet(); if (!(r.country && setCountry(r.country, 'location'))) render(); else { toast(`${R.flag} Showing ${R.name}`, 'ok'); render(); } }
    },
  });
  let areaResults = []; let t = null;
  $('#area-q', el).addEventListener('input', (e) => {
    clearTimeout(t); const v = e.target.value.trim();
    if (v.length < 3) { $('#area-res', el).innerHTML = ''; return; }
    t = setTimeout(async () => {
      $('#area-res', el).innerHTML = '<p class="muted" style="padding:8px">Searching…</p>';
      try {
        const near = hasLoc() ? `&lat=${loc.lat}&lng=${loc.lng}` : '';
        areaResults = (await api(`/api/geocode?q=${encodeURIComponent(v)}${near}&lang=${lang}`)).results;
        $('#area-res', el).innerHTML = areaResults.length ? areaResults.map((r, i) => `<button data-a="area:${i}"><span class="ic">📍</span><span><b>${esc(r.label.split(',').slice(0, 2).join(','))}</b><small>${esc(r.label)}</small></span></button>`).join('') : '<p class="muted" style="padding:8px">No places found. Try another name.</p>';
      } catch (err) { $('#area-res', el).innerHTML = `<p class="err">${esc(err.message)}</p>`; }
    }, 450);
  });
}
const here = () => (hasLoc() ? { lat: loc.lat, lng: loc.lng } : WORLD);

// Country + units picker.
function countrySheet() {
  const list = COUNTRY_CODES.map((cc) => ({ cc, name: countryName(cc), flag: countryProfile(cc).flag })).sort((a, b) => a.name.localeCompare(b.name));
  const el = sheet(`<h2>Country & units</h2><p class="muted">${esc(appName())} works worldwide. Your country sets service names, currency, phone format and the clock. It changes on its own when you choose a place in another country.</p>
    <div class="field"><label>Distance</label><div class="chips">${[['auto', `Automatic (${R.miles ? 'miles' : 'km'})`], ['km', 'Kilometres'], ['mi', 'Miles']].map(([v, l]) => `<button class="chip ${prefs.units === v ? 'on' : ''}" data-a="u:${v}">${l}</button>`).join('')}</div></div>
    <div class="field"><label for="cq">Country</label><input class="inp" id="cq" placeholder="Search countries" autocomplete="off"></div>
    <div class="clist" id="clist"></div>`, {
    onAction: (a) => {
      if (a.startsWith('u:')) { setPrefs({ units: a.slice(2) }); $$('[data-a^="u:"]', el).forEach((x) => x.classList.toggle('on', x.dataset.a === a)); render(); }
      if (a.startsWith('c:')) {
        setCountry(a.slice(2), 'manual'); closeSheet(); toast(`${R.flag} ${R.name} selected`, 'ok');
        render(); if (!hasLoc()) setTimeout(() => locationSheet(false), 80);
      }
    },
  });
  const draw = () => {
    const q = $('#cq', el).value.trim().toLowerCase();
    $('#clist', el).innerHTML = list.filter((c) => !q || c.name.toLowerCase().includes(q) || c.cc.toLowerCase() === q).map((c) => `<button data-a="c:${c.cc}" class="${c.cc === R.cc ? 'on' : ''}"><span class="fl">${c.flag}</span>${esc(c.name)}</button>`).join('') || '<p class="muted">No country found.</p>';
  };
  $('#cq', el).addEventListener('input', draw); draw();
}

// ---------------- data ----------------
const findCats = (q) => matchCategories(q, R.names);
function merge(own, osm) {
  const out = [...own];
  for (const p of osm) {
    const dup = own.some((o) => o.name.toLowerCase() === p.name.toLowerCase() && distanceKm(o, p) < 0.2);
    if (!dup) out.push(p);
  }
  const boost = (x) => (x.source === 'nearby' ? 0.25 : 0) + (x.featured ? 0.5 : 0) + (x.available ? 0.3 : 0);
  return out.sort((a, b) => (a.distance - boost(a)) - (b.distance - boost(b)));
}
async function fetchNearby({ cat = null, q = '', radius = 10, osm = true, at = here() } = {}) {
  const p = new URLSearchParams({ lat: at.lat, lng: at.lng, radius });
  if (cat) p.set('cat', cat); if (q) p.set('q', q);
  const ownP = api('/api/nearby?' + p).then((r) => r.results).catch((e) => { if (e.code === 'no_api') return []; throw e; });
  const osmP = osm && !q ? api(`/api/places?lat=${at.lat}&lng=${at.lng}&lang=${lang}${cat ? '&cat=' + cat + '&radius=' + Math.min(radius, 8) : ''}`, { timeout: 75000 }).then((r) => { mapBusy = !!r.unavailable; return r.results; }).catch(() => []) : Promise.resolve([]);
  const [own, pub] = await Promise.all([ownP, osmP]);
  const all = merge(own, pub); remember(all); return all;
}

// ---------------- cards ----------------
function statusOf(it) {
  if (it.source === 'nearby') return openStatus(it.hours, { tz: it.tz, hour12: R.hour12 });
  if (it.hoursText === '24/7') return { open: true, label: 'Open 24 hours' };
  return { open: null, label: it.hoursText ? 'Hours: ' + it.hoursText : '' };
}
function cardHtml(it) {
  const c = CAT[it.category] || { icon: '📍', name: '' };
  const st = statusOf(it);
  const photo = it.photos?.[0] || it.photo;
  const href = it.source === 'nearby' ? `#/p/${it.id}` : `#/o/${encodeURIComponent(it.id)}`;
  const phone = it.whatsapp || it.phone;
  return `<article class="card" data-id="${esc(it.id)}">
    <a class="ph" href="${href}" aria-label="${esc(it.name)}">${photo ? `<img src="${esc(photoUrl(photo))}" alt="" loading="lazy">` : catIcon(it.category)}</a>
    <div class="bd"><a href="${href}"><h3>${esc(it.name)}${it.verified ? ' <span class="verified" title="Verified">✔</span>' : ''}</h3></a>${it.available || it.featured ? `<div class="meta">${it.available ? '<span class="badge live">● Available now</span>' : ''}${it.featured ? '<span class="badge feat">⭐ Featured</span>' : ''}</div>` : ''}
      <div class="meta"><b>${esc(catName(it.category) || c.name)}</b>${it.distance != null ? `<span>${distText(it.distance)}</span>` : ''}${starText(it.rating, it.reviews)}</div>
      <div class="meta">${st.open === true ? `<span class="open">${esc(st.label)}</span>` : st.open === false ? `<span class="closed">${esc(st.label)}</span>` : ''}
        ${it.source === 'nearby' ? (it.kind === 'worker' ? `<span class="badge go">Comes to you${it.service_km ? ` · ${rangeText(it.service_km)}` : ''}</span>` : `<span class="badge own">✓ On ${esc(appName())}</span>`) : '<span class="badge osm">Map listing</span>'}</div>
      <div class="acts">${it.phone ? `<a href="${telHref(it.phone)}">📞 Call</a>` : ''}${it.whatsapp ? `<a class="wa" href="${waHref(it.whatsapp, it.name)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<a href="${dirHref(it)}" target="_blank" rel="noopener">🧭 Directions</a></div>
    </div>
    <button class="save ${isSaved(it.id) ? 'on' : ''}" data-save="${esc(it.id)}" aria-label="Save">${isSaved(it.id) ? ICON.saved : ICON.save}</button>
  </article>`;
  void phone;
}
function bindSave(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]'); if (!b) return;
    e.preventDefault(); const it = items.get(b.dataset.save) || saved.list.find((x) => x.id === b.dataset.save); if (!it) return;
    const on = toggleSaved(it); b.classList.toggle('on', on); b.innerHTML = on ? ICON.saved : ICON.save;
    toast(on ? 'Saved' : 'Removed from saved', on ? 'ok' : '');
  });
}
const needLocHtml = () => `<div class="empty"><span class="big">📍</span><b>Where should we look?</b><p>Share your location or search any city or area in the world.</p><button class="btn primary" onclick="NB.pickArea()">Choose your area</button></div>`;
const skeleton = (n = 4) => Array.from({ length: n }, () => '<div class="skel"></div>').join('');
const emptyHtml = (title, text, cta = true) => `<div class="empty"><span class="big">🔎</span><b>${title}</b>${text}${cta ? '<div style="margin-top:14px"><a class="btn primary" href="#/add">+ List a business here</a></div>' : ''}</div>`;

// ---------------- views ----------------
function viewHome() {
  view.innerHTML = `<div class="wrap">
    <section class="hero"><h1>${esc(S().heroTitle)} <em>${esc(S().heroHighlight)}</em></h1><p class="muted" style="margin:6px 0 0">${esc(String(S().heroText || '').replace(/\.\s*$/, ''))}${R.cc ? ` in ${esc(R.name)} ${R.flag}` : ', anywhere in the world'}.</p>
      <div class="search"><svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/></svg>
        <input class="inp" id="q" type="search" placeholder="Search ${esc(catName('electrician').toLowerCase())}, ${esc(catName('hotel').toLowerCase())}, ${esc(catName('car-wash').toLowerCase())}…" autocomplete="off" enterkeyhint="search" aria-label="Search">
        <div class="suggest" id="sug" hidden></div></div></section>
    <a class="helpcard" href="#/help" data-ai><span class="hc-ic">${cfg.ai.photos ? '📷' : '✨'}</span><span style="flex:1;min-width:0"><b>${cfg.ai.photos ? 'Snap or describe your problem' : 'Describe your problem'}</b><small>${cfg.ai.search ? 'AI finds who can fix it, near you' : 'We find who can fix it, near you'}${S().features.requests ? ' · or let pros reply to you' : ''}</small></span><span class="hc-go">›</span></a>
    <div class="section"><h2>Popular</h2><button data-allcats>All categories</button></div>
    <div class="cats">${popularIds().map((id) => `<a class="cat" href="#/c/${id}"><span class="ic">${catIcon(id)}</span>${esc(catName(id))}</a>`).join('')}</div>
    <a class="cta" href="#/add"><span class="big">🏪</span><span style="flex:1"><b>Own a shop or offer a service?</b><small>List it free with your exact location. Customers nearby will find you.</small></span><span class="btn sm">List free</span></a>
    <div id="rails"></div>
    <div class="section"><h2>Near you</h2><a href="#/map">View map</a></div>
    <div class="list grid2" id="near">${skeleton()}</div>
  </div>`;
  bindSearch($('#q'), $('#sug'));
  $('[data-allcats]').onclick = () => allCatsSheet();
  bindSave(view);
  const near = $('#near');
  if (!hasLoc()) { near.innerHTML = needLocHtml(); return; }
  const rv = viewed().map((x) => ({ ...x, distance: distanceKm(here(), x) }));
  remember(rv.filter((x) => !items.has(x.id)));
  fetchNearby({ radius: 10 }).then((list) => {
    const railsEl = $('#rails');
    if (railsEl) railsEl.innerHTML = rail('🟢 Available now', list.filter((x) => x.available).slice(0, 12)) + rail('⭐ Featured', list.filter((x) => x.featured).slice(0, 12))
      + rail('🏆 Top rated near you', list.filter((x) => x.rating >= 4 && x.reviews >= 1).sort((a, b) => b.rating - a.rating || b.reviews - a.reviews).slice(0, 12)) + rail('🕘 Recently viewed', rv.slice(0, 10));
    near.innerHTML = list.length ? list.slice(0, 40).map(cardHtml).join('') : emptyHtml('Nothing listed here yet', '<p>Be the first: add your shop or service, or try another area.</p>');
  }).catch((e) => { near.innerHTML = `<div class="empty"><span class="big">📶</span><b>Couldn't load nearby places</b><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div>`; });
}

function allCatsSheet() {
  sheet(`<h2>All categories</h2>${GROUPS.map((g) => { const list = visibleCats().filter((c) => c.group === g.id); return list.length ? `<div class="grp">${g.icon} ${g.name}</div><div class="cats">${list.map((c) => `<a class="cat" href="#/c/${c.id}" data-a="go"><span class="ic">${catIcon(c.id)}</span>${esc(catName(c.id))}</a>`).join('')}</div>` : ''; }).join('')}`, {
    onAction: (a) => { if (a === 'go') { sheetGuard = false; closeSheet(true); } },
  });
}

function bindSearch(input, box) {
  const show = () => {
    const v = input.value.trim();
    let html = '';
    if (!v) {
      html = recent.list.length ? recent.list.map((r) => `<button data-q="${esc(r)}"><span class="ic">🕘</span><span><b>${esc(r)}</b></span></button>`).join('') : '';
    } else {
      const cats = findCats(v).slice(0, 6);
      html = cats.map((c) => `<button data-cat="${c.id}"><span class="ic">${catIcon(c.id)}</span><span><b>${esc(catName(c.id))}</b><small>Category · near you</small></span></button>`).join('');
      html += `<button data-q="${esc(v)}"><span class="ic">${ICON.search}</span><span><b>Search “${esc(v)}”</b><small>Names, services and areas</small></span></button>`;
    }
    box.innerHTML = html; box.hidden = !html;
  };
  input.addEventListener('input', show); input.addEventListener('focus', show);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { const v = input.value.trim(); addRecent(v); location.hash = '#/s/' + encodeURIComponent(v); } if (e.key === 'Escape') box.hidden = true; });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cat) { addRecent(catName(b.dataset.cat)); location.hash = '#/c/' + b.dataset.cat; }
    else { addRecent(b.dataset.q); location.hash = '#/s/' + encodeURIComponent(b.dataset.q); }
  });
  const off = (e) => { if (!box.contains(e.target) && e.target !== input) box.hidden = true; };
  document.addEventListener('pointerdown', off); cleanup.push(() => document.removeEventListener('pointerdown', off));
}

// Category or text search results, with filters and an optional map.
function viewResults({ cat = null, q = '', params = new URLSearchParams() }) {
  const c = cat ? CAT[cat] : null;
  if (cat && !c) { location.hash = '#/'; return; }
  const steps = radiusSteps();
  const st = { radius: steps[c?.mobile ? 3 : 2][0], open: params.get('open') === '1', avail: false, rated: false, kind: params.get('worker') === '1' && c?.mobile ? 'worker' : 'all', map: matchMedia('(min-width: 900px)').matches };
  const qCats = q ? findCats(q).slice(0, 8) : [];
  view.innerHTML = `<div class="wrap">
    <div class="pagehead"><a class="back" href="#/" aria-label="Back">${ICON.back}</a><h1>${c ? `${catIcon(cat)} ${esc(catName(cat))}` : `“${esc(q)}”`}</h1></div>
    ${qCats.length ? `<div class="chips">${qCats.map((x) => `<a class="chip" href="#/c/${x.id}">${catIcon(x.id)} ${esc(catName(x.id))}</a>`).join('')}</div>` : ''}
    <div class="chips" id="filters"></div>
    <div class="split" id="split"><div class="list" id="res">${skeleton()}</div><div class="mapbox" id="rmap" hidden></div></div></div>`;
  bindSave(view);
  let all = []; let rmap = null;
  const draw = () => {
    $('#filters').innerHTML = steps.map(([r, l]) => `<button class="chip ${st.radius === r ? 'on' : ''}" data-r="${r}">${l}</button>`).join('')
      + `<button class="chip ${st.open ? 'on' : ''}" data-f="open">Open now</button><button class="chip ${st.rated ? 'on' : ''}" data-f="rated">★ Top rated</button>`
      + (c?.mobile ? `<button class="chip ${st.kind === 'worker' ? 'on' : ''}" data-f="worker">Comes to you</button>` : '')
      + (S().features.availableNow ? `<button class="chip ${st.avail ? 'on' : ''}" data-f="avail">🟢 Available now</button>` : '')
      + `<button class="chip ${st.map ? 'on' : ''}" data-f="map">🗺️ Map</button>`;
    let list = all.filter((x) => x.distance == null || x.distance <= st.radius || (x.kind === 'worker' && x.distance <= (x.service_km || 0)));
    if (st.open) list = list.filter((x) => statusOf(x).open === true);
    if (st.kind === 'worker') list = list.filter((x) => x.kind === 'worker');
    if (st.avail) list = list.filter((x) => x.available);
    if (st.rated) list = list.filter((x) => x.rating).sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    $('#res').innerHTML = list.length ? list.map(cardHtml).join('') : emptyHtml(c ? `No ${esc(catName(cat).toLowerCase())} found within ${rangeText(st.radius)}` : 'No results', `<p>${st.radius < steps[steps.length - 1][0] ? 'Try a bigger distance, or ' : ''}try a nearby area. If you offer this service, list it free.</p>`);
    $('#split').classList.toggle('withmap', st.map); $('#rmap').hidden = !st.map;
    if (st.map) {
      if (!rmap) { rmap = resultsMap($('#rmap'), here(), list, (it) => { location.hash = it.source === 'nearby' ? `#/p/${it.id}` : `#/o/${encodeURIComponent(it.id)}`; }); cleanup.push(() => dispose(rmap.map)); }
      else { rmap.setItems(list); setTimeout(() => { if (!rmap.map._nbGone) rmap.map.invalidateSize(); }, 50); }
    }
  };
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.r) { const r = +b.dataset.r; const grow = r > st.radius; st.radius = r; if (grow) load(); else draw(); return; }
    const f = b.dataset.f; if (f === 'open') st.open = !st.open; if (f === 'rated') st.rated = !st.rated; if (f === 'worker') st.kind = st.kind === 'worker' ? 'all' : 'worker'; if (f === 'map') st.map = !st.map; if (f === 'avail') st.avail = !st.avail;
    draw();
  });
  const seq = renderSeq;
  const load = async () => {
    if (!hasLoc()) { $('#res').innerHTML = needLocHtml(); return; }
    $('#res').innerHTML = skeleton();
    try {
      if (cat) all = await fetchNearby({ cat, radius: Math.max(st.radius, 10) });
      else {
        const parts = await Promise.all([fetchNearby({ q, radius: 40, osm: false }), ...qCats.slice(0, 2).map((x) => fetchNearby({ cat: x.id, radius: 10 }))]);
        const seen = new Set(); all = parts.flat().filter((x) => !seen.has(x.id) && seen.add(x.id)).sort((a, b) => a.distance - b.distance);
      }
      if (seq !== renderSeq) return; // the user has moved on to another page
      draw();
    } catch (e) { if (seq !== renderSeq) return; $('#res').innerHTML = `<div class="empty"><span class="big">📶</span><b>Couldn't load results</b><p>${esc(e.message)}</p></div>`; }
  };
  draw(); load();
}

function viewMap() {
  if (!hasLoc()) { view.innerHTML = `<div class="wrap">${needLocHtml()}</div>`; return; }
  const st = { cat: null, at: here() };
  view.innerHTML = `<div class="fullmap" id="fmap"></div><div class="fullmap" style="pointer-events:none;z-index:6"><div class="mapbar" id="mbar" style="pointer-events:auto"></div>
    <button class="btn sm primary areabtn" id="area" hidden style="pointer-events:auto">Search this area</button><div class="mapcard" id="mcard" style="pointer-events:auto"></div></div>`;
  $('#mbar').innerHTML = `<button class="chip on" data-cat="">All nearby</button>` + popularIds().concat(['hospital', 'fuel', 'bank', 'hotel'].filter((id) => !isHidden(id))).filter((v, i, a) => a.indexOf(v) === i).map((id) => `<button class="chip" data-cat="${id}">${catIcon(id)} ${esc(catName(id))}</button>`).join('');
  const rm = resultsMap($('#fmap'), st.at, [], (it) => { $('#mcard').innerHTML = cardHtml(it); });
  cleanup.push(() => dispose(rm.map));
  bindSave(view);
  let moved = false;
  rm.map.on('dragend', () => { moved = true; $('#area').hidden = false; });
  const load = async () => {
    $('#mcard').innerHTML = '<div class="card"><span class="spin"></span><span style="margin-left:10px">Loading…</span></div>';
    try {
      const list = await fetchNearby({ cat: st.cat, radius: st.cat ? 10 : 5, at: st.at });
      if (rm.map._nbGone) return;
      rm.setItems(list.slice(0, 150));
      $('#mcard').innerHTML = list.length ? '' : `<div class="card"><span>${mapBusy ? 'The map service is busy right now. Please try again in a minute.' : 'Nothing found here yet. Try another category, zoom out, or move the map and tap “Search this area”.'}</span></div>`;
    } catch (e) { $('#mcard').innerHTML = `<div class="card">${esc(e.message)}</div>`; }
  };
  $('#mbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#mbar .chip').forEach((x) => x.classList.toggle('on', x === b)); st.cat = b.dataset.cat || null; load();
  });
  $('#area').onclick = () => { const c = rm.map.getCenter(); st.at = { lat: c.lat, lng: c.lng }; $('#area').hidden = true; moved = false; load(); };
  void moved;
  load();
}

async function viewDetail(id) {
  view.innerHTML = `<div class="wrap"><div class="pagehead"><button class="back" data-back aria-label="Back">${ICON.back}</button><h1></h1></div>${skeleton(2)}</div>`;
  $('[data-back]').onclick = goBack;
  let data; const seq = renderSeq;
  try { data = await api('/api/businesses/' + id); if (seq !== renderSeq) return; } catch (e) {
    if (seq !== renderSeq) return;
    view.innerHTML = `<div class="wrap"><div class="pagehead"><a class="back" href="#/">${ICON.back}</a><h1>Not available</h1></div><div class="empty"><span class="big">🚫</span><b>${esc(e.message)}</b><a class="btn" href="#/">Back to explore</a></div></div>`;
    return;
  }
  const it = data.business; it.distance = distanceKm(here(), it); items.set(it.id, it);
  renderDetail(it, data.reviews);
}

function renderDetail(it, reviews = []) {
  addViewed(it);
  const c = CAT[it.category] || { icon: '📍', name: 'Place' };
  const own = it.source === 'nearby'; const st = statusOf(it);
  const todayKey = todayIn(it.tz);
  const tzNote = own && it.tz && it.tz !== deviceTz && it.hours && !it.hours.always ? `<p class="muted" style="font-size:12.5px;margin:8px 0 0">Times are local to this business (${esc(it.tz.replace(/_/g, ' '))}).</p>` : '';
  const hoursHtml = own && it.hours ? (it.hours.always ? '<p class="open">Open 24 hours, 7 days</p>' : `<table class="hours">${weekOrder().map((d) => `<tr class="${d === todayKey ? 'today' : ''}"><td>${DAYNAME[d]}</td><td>${(it.hours[d] || []).length ? it.hours[d].map(([o, cl]) => `${tfmt(o)} – ${tfmt(cl)}`).join(', ') : 'Closed'}</td></tr>`).join('')}</table>${tzNote}`) : it.hoursText ? `<p>${esc(it.hoursText)}</p>` : '<p class="muted">Hours not listed. Call before you go.</p>';
  const cname = catName(it.category) || c.name; const price = priceLabels()[it.price_level];
  view.innerHTML = `<div class="wrap" style="max-width:760px">
    <div class="pagehead"><button class="back" data-back aria-label="Back">${ICON.back}</button><h1>${esc(it.name)}</h1>
      <button class="back ${isSaved(it.id) ? 'on' : ''}" data-save="${esc(it.id)}" aria-label="Save" style="color:${isSaved(it.id) ? 'var(--brand)' : 'inherit'}">${isSaved(it.id) ? ICON.saved : ICON.save}</button></div>
    ${it.photos?.length ? `<div class="gallery">${it.photos.map((p) => `<img src="${esc(photoUrl(p))}" alt="${esc(it.name)}" loading="lazy">`).join('')}</div>` : `<div class="dhero">${catIcon(it.category)}</div>`}
    <div class="dhead"><h1>${esc(it.name)}</h1>
      <div class="meta"><b style="color:var(--ink2)">${catIcon(it.category)} ${esc(cname)}</b>${it.verified ? '<span class="verified">✔ Verified</span>' : ''}${it.distance != null ? `<span>${distText(it.distance)} away</span>` : ''}${starText(it.rating, it.reviews)}${price ? `<span>${esc(price)}</span>` : ''}</div>
      <div class="meta">${st.open === true ? `<span class="open">● ${esc(st.label)}</span>` : st.open === false ? `<span class="closed">● ${esc(st.label)}</span>` : ''}
        ${own ? (it.kind === 'worker' ? `<span class="badge go">🛵 Comes to you within ${rangeText(it.service_km || 10)}</span>` : '<span class="badge own">✓ Listed by owner</span>') : '<span class="badge osm">From OpenStreetMap</span>'}${it.available ? '<span class="badge live">● Available now</span>' : ''}${it.featured ? '<span class="badge feat">⭐ Featured</span>' : ''}</div></div>
    <div class="dacts">
      <a class="${it.phone ? '' : 'off'}" href="${it.phone ? telHref(it.phone) : '#'}"><span class="ico">📞</span>Call</a>
      <a class="wa ${it.whatsapp ? '' : 'off'}" href="${it.whatsapp ? waHref(it.whatsapp, it.name) : '#'}" target="_blank" rel="noopener"><span class="ico">💬</span>WhatsApp</a>
      <a href="${dirHref(it)}" target="_blank" rel="noopener"><span class="ico">🧭</span>Directions</a>
      <button data-share><span class="ico">↗</span>Share</button></div>
    ${it.mine ? `<div class="box" style="display:flex;gap:10px;align-items:center;background:var(--brand-l)"><span style="flex:1"><b>This is your listing</b><br><small class="muted">${it.views ?? 0} views · ${it.status === 'paused' ? 'Paused (hidden from search)' : 'Live'}</small></span><a class="btn sm primary" href="#/edit/${it.id}">Edit</a></div>${S().features.availableNow && it.status === 'active' ? `<div class="box availbox"><span style="flex:1"><b>${it.available ? '🟢 You are available now' : 'Available right now?'}</b><br><small class="muted">${it.available ? 'Customers see a green badge and find you first.' : 'Show a green "Available now" badge and appear first for the next hours.'}</small></span>${it.available ? '<button class="btn sm" data-avail="0">Turn off</button>' : '<button class="btn sm" data-avail="2">2 h</button><button class="btn sm" data-avail="4">4 h</button><button class="btn sm primary" data-avail="8">8 h</button>'}</div>` : ''}` : ''}
    ${it.description ? `<div class="box"><h2>About</h2><p style="margin:0;white-space:pre-line">${esc(it.description)}</p></div>` : ''}
    <div class="box"><h2>Details</h2>
      ${it.address ? `<div class="info"><span class="k">📍</span><span>${esc(it.address)}${it.city ? ', ' + esc(it.city) : ''}</span></div>` : ''}
      ${it.phone ? `<div class="info"><span class="k">📞</span><a href="${telHref(it.phone)}">${esc(formatPhone(it.phone))}</a></div>` : ''}
      ${it.whatsapp && it.whatsapp !== it.phone ? `<div class="info"><span class="k">💬</span><a href="${waHref(it.whatsapp, it.name)}" target="_blank" rel="noopener">${esc(formatPhone(it.whatsapp))}</a></div>` : ''}
      ${own && it.country && isCountry(it.country) ? `<div class="info"><span class="k">${countryProfile(it.country).flag}</span><span>${esc(countryName(it.country))}</span></div>` : ''}
      ${it.website ? `<div class="info"><span class="k">🌐</span><a href="${esc(it.website)}" target="_blank" rel="noopener nofollow">${esc(it.website.replace(/^https?:\/\//, ''))}</a></div>` : ''}
      <div class="minimap" id="mini"></div></div>
    <div class="box"><h2>Opening hours</h2>${hoursHtml}</div>
    ${own ? `<div class="box"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1;margin:0">Reviews ${it.reviews ? `<span class="stars">★ ${it.rating.toFixed(1)}</span> <small class="muted">(${it.reviews})</small>` : ''}</h2>${it.mine || !S().features.reviews ? '' : '<button class="btn sm" data-review>Write a review</button>'}</div>
      <div style="margin-top:8px">${reviews.length ? reviews.map((r) => `<div class="review"><b>${esc(r.name)}</b> <span class="stars">${'★'.repeat(r.rating)}</span><small class="muted"> · ${new Date(r.created_at).toLocaleDateString()}</small>${r.text ? `<p>${esc(r.text)}</p>` : ''}</div>`).join('') : '<p class="muted">No reviews yet. Be the first to share your experience.</p>'}</div></div>`
    : `<div class="claim"><span style="font-size:30px">🏪</span><span style="flex:1"><b>Is this your business?</b><br><small class="muted">Add photos, hours and WhatsApp, and get found by more customers.</small></span><a class="btn sm primary" href="#/add?claim=${encodeURIComponent(it.id)}">List it</a></div>`}
    ${own && !it.mine ? '<p style="text-align:center"><button class="btn sm" data-report style="color:var(--muted)">⚑ Report this listing</button></p>' : ''}
  </div>`;
  $('[data-back]').onclick = goBack;
  bindSave(view);
  const mm = miniMap($('#mini'), it); cleanup.push(() => dispose(mm));
  $('[data-share]').onclick = async () => {
    const url = `${(window.NB_PUBLIC_URL || location.origin + location.pathname).replace(/\/$/, '')}/#/${own ? 'p/' + it.id : 'o/' + encodeURIComponent(it.id)}`;
    const text = `${it.name} (${cname}) on ${appName()}${it.phone ? ' · ' + formatPhone(it.phone) : ''}`;
    if (navigator.share) { try { await navigator.share({ title: it.name, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Link copied', 'ok'); } catch (e) { toast(url); }
  };
  const rv = $('[data-review]'); if (rv) rv.onclick = () => reviewSheet(it);
  $$('[data-avail]').forEach((b) => (b.onclick = async () => { b.disabled = true; try { await api('/api/businesses/' + it.id, { method: 'PATCH', body: { available_hours: +b.dataset.avail } }); toast(+b.dataset.avail ? `You're shown as available for ${b.dataset.avail} hours` : 'Available now is off', 'ok'); viewDetail(it.id); } catch (e) { toast(e.message, 'bad'); b.disabled = false; } }));
  const rp = $('[data-report]'); if (rp) rp.onclick = () => reportSheet(it);
}

function reviewSheet(it) {
  if (!signedIn() || needsVerify()) { whenVerified('Sign in to write a review', () => reviewSheet(it)); return; }
  let rating = 0;
  const el = sheet(`<h2>Review ${esc(it.name)}</h2><div class="rate" id="rate">${[1, 2, 3, 4, 5].map((n) => `<button data-a="r${n}" aria-label="${n} stars">★</button>`).join('')}</div>
    <div class="field"><label for="rv-t">Your experience (optional)</label><textarea class="inp" id="rv-t" maxlength="500" placeholder="Were they on time? Fair price? Good work?"></textarea></div>
    <p class="err" id="rv-e" hidden></p><button class="btn primary wide" data-a="send">Post review</button>`, {
    onAction: async (a, b) => {
      if (a.startsWith('r')) { rating = +a.slice(1); $$('#rate button', el).forEach((x, i) => x.classList.toggle('on', i < rating)); return; }
      if (a === 'send') {
        if (!rating) { const e = $('#rv-e', el); e.hidden = false; e.textContent = 'Choose 1 to 5 stars.'; return; }
        b.disabled = true;
        try { await api(`/api/businesses/${it.id}/reviews`, { method: 'POST', body: { rating, text: $('#rv-t', el).value } }); closeSheet(); toast('Thanks for your review!', 'ok'); viewDetail(it.id); }
        catch (e) { b.disabled = false; const er = $('#rv-e', el); er.hidden = false; er.textContent = e.message; }
      }
    },
  });
}
function reportSheet(it) {
  const reasons = ['Wrong phone number', 'Wrong location', 'Business is closed', 'Fake or spam listing', 'Offensive content'];
  const el = sheet(`<h2>Report this listing</h2><p class="muted">Tell us what's wrong. We review every report.</p>${reasons.map((r, i) => `<button class="btn wide" style="margin:6px 0;justify-content:flex-start" data-a="x${i}">${r}</button>`).join('')}`, {
    onAction: async (a) => {
      if (!a.startsWith('x')) return;
      try { await api(`/api/businesses/${it.id}/report`, { method: 'POST', body: { reason: reasons[+a.slice(1)] } }); closeSheet(); toast('Thanks. We will review this listing.', 'ok'); } catch (e) { toast(e.message, 'bad'); }
    },
  });
  void el;
}

function viewPlace(rawId) {
  const id = decodeURIComponent(rawId);
  const it = items.get(id) || saved.list.find((x) => x.id === id);
  if (!it) { view.innerHTML = `<div class="wrap"><div class="pagehead"><a class="back" href="#/">${ICON.back}</a><h1>Place</h1></div><div class="empty"><span class="big">🗺️</span><b>Open this place from a list</b><p>Map listings come from OpenStreetMap and load with your search.</p><a class="btn" href="#/">Explore nearby</a></div></div>`; return; }
  it.source = 'osm'; it.distance = distanceKm(here(), it);
  renderDetail(it, []);
}

let navCount = 0;
function goBack() { if (navCount > 0) history.back(); else location.hash = '#/'; }

// ---------------- auth ----------------
function authForm(mode, title, done) {
  return {
    html: `<h1>${esc(title)}</h1>${googleAvailable() ? `<button type="button" class="btn wide gbtn" data-google><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Continue with Google</button><div class="ordiv"><span>or with email</span></div>` : ''}<div class="tabs"><button type="button" data-mode="login" class="${mode === 'login' ? 'on' : ''}">Sign in</button><button type="button" data-mode="register" class="${mode === 'register' ? 'on' : ''}">Create account</button></div>
      <form id="authf" novalidate>
        ${mode === 'register' ? '<div class="field"><label for="a-n">Your name</label><input class="inp" id="a-n" autocomplete="name" required maxlength="40"></div>' : ''}
        <div class="field"><label for="a-e">Email</label><input class="inp" id="a-e" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="a-p">Password</label><input class="inp" id="a-p" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" minlength="8" required>${mode === 'register' ? '<small>At least 8 characters.</small>' : ''}</div>
        ${mode === 'register' ? `<div class="field"><label for="a-ph">Phone (optional)</label><input class="inp" id="a-ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="${esc(phoneHint())}"></div>` : ''}
        <p class="err" id="a-err" hidden></p>
        <button class="btn primary wide" type="submit">${mode === 'login' ? 'Sign in' : 'Create account'}</button>
        ${mode === 'login' && cfg.auth?.reset ? '<p style="text-align:center;margin:12px 0 0"><button type="button" class="linkbtn" data-forgot>Forgot password?</button></p>' : ''}
        ${mode === 'register' ? '<p class="muted" style="font-size:12px;margin-top:10px">By continuing you agree to the <a href="#/terms" style="color:var(--brand)">terms</a> and <a href="#/privacy" style="color:var(--brand)">privacy policy</a>.</p>' : ''}
      </form>`,
    bind(root, rerender) {
      $$('[data-mode]', root).forEach((b) => (b.onclick = () => rerender(b.dataset.mode)));
      const g = $('[data-google]', root); if (g) g.onclick = () => googleSignIn(g, () => { if (needsVerify()) verifyPanel(root, done, {}); else done(); });
      const fg = $('[data-forgot]', root); if (fg) fg.onclick = () => resetPanel(root, done, $('#a-e', root).value);
      $('#authf', root).onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', root); const err = $('#a-err', root); err.hidden = true; btn.disabled = true;
        try {
          const body = { email: $('#a-e', root).value, password: $('#a-p', root).value };
          if (mode === 'register') { body.name = $('#a-n', root).value; body.phone = $('#a-ph', root).value; body.country = R.cc; }
          const r = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body });
          setSession(r.token, r.user); refreshCounts(); toast(mode === 'login' ? `Welcome back, ${r.user.name}` : `Welcome to ${appName()}, ${r.user.name}!`, 'ok');
          if (needsVerify()) verifyPanel(root, done, { sent: mode === 'register' && r.codeSent }); else done();
        } catch (ex) { btn.disabled = false; err.hidden = false; err.textContent = ex.message; }
      };
    },
  };
}
// ---------------- email verification, password reset, Google ----------------
// In the Android app Google sign-in needs the native plugin (see docs/ANDROID.md); hide the button without it.
const googleAvailable = () => !!cfg.auth?.google && (!window.Capacitor?.isNativePlatform?.() || !!window.Capacitor?.Plugins?.FirebaseAuthentication);
const needsVerify = () => !!(cfg.auth?.verify && session.user && !session.user.emailVerified && session.user.role !== 'admin');
const codeInput = (id) => `<input class="inp codein" id="${id}" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="••••••" aria-label="6-digit code">`;
function verifyPanel(root, done, { sent = false } = {}) {
  const box = root.classList?.contains('sheet-bg') ? root.querySelector('.sheet') : root.querySelector('.auth') || root;
  const keep = box.querySelector('.x'); // sheet close button
  box.innerHTML = `${keep ? keep.outerHTML : ''}<h1>📧 Check your email</h1><p class="muted">We ${sent ? 'sent' : 'will send'} a 6-digit code to <b>${esc(session.user.email)}</b>. Enter it to verify your email. Check spam if you don't see it.</p>
    <div class="field">${codeInput('v-code')}</div><p class="err" id="v-err" hidden></p>
    <button class="btn primary wide" data-v="ok">Verify</button>
    <div class="row" style="justify-content:space-between;margin-top:12px;gap:10px"><button type="button" class="linkbtn" data-v="resend">Send a new code</button><button type="button" class="linkbtn" data-v="later">Later</button></div>`;
  const err = (m) => { const e = box.querySelector('#v-err'); e.hidden = !m; e.textContent = m || ''; };
  let wait = 0; const resend = box.querySelector('[data-v=resend]');
  const tick = () => { if (wait > 0) { resend.disabled = true; resend.textContent = `Send a new code (${wait}s)`; wait--; setTimeout(tick, 1000); } else { resend.disabled = false; resend.textContent = 'Send a new code'; } };
  const send = async () => { try { await api('/api/auth/verify/send', { method: 'POST' }); wait = 60; tick(); toast('Code sent', 'ok'); } catch (e) { err(e.message); } };
  if (!sent) send(); else { wait = 60; tick(); }
  const code = box.querySelector('#v-code'); setTimeout(() => code.focus(), 50);
  const submit = async (b) => {
    err(''); if (code.value.replace(/\D/g, '').length !== 6) { err('Enter the 6-digit code from the email.'); return; }
    b.disabled = true;
    try { const r = await api('/api/auth/verify', { method: 'POST', body: { code: code.value } }); setSession(session.token, r.user); toast('Email verified ✓', 'ok'); done(); }
    catch (e) { b.disabled = false; err(e.message); }
  };
  code.addEventListener('input', () => { if (code.value.replace(/\D/g, '').length === 6) submit(box.querySelector('[data-v=ok]')); });
  box.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; if (b.dataset.v === 'ok') submit(b); if (b.dataset.v === 'resend') send(); if (b.dataset.v === 'later') { if (sheetEl) closeSheet(); else render(); } };
}
function resetPanel(root, done, email = '') {
  const box = root.classList?.contains('sheet-bg') ? root.querySelector('.sheet') : root.querySelector('.auth') || root;
  const keep = box.querySelector('.x');
  box.innerHTML = `${keep ? keep.outerHTML : ''}<h1>🔑 Reset your password</h1><p class="muted">We'll email you a 6-digit code.</p>
    <div class="field"><label for="r-e">Email</label><input class="inp" id="r-e" type="email" autocomplete="email" value="${esc(email)}"></div>
    <div id="r-step2" hidden><div class="field"><label for="r-c">Code from the email</label>${codeInput('r-c')}</div><div class="field"><label for="r-p">New password</label><input class="inp" id="r-p" type="password" autocomplete="new-password" minlength="8"><small>At least 8 characters.</small></div></div>
    <p class="err" id="r-err" hidden></p><button class="btn primary wide" data-r="send">Send code</button>`;
  const err = (m) => { const e = box.querySelector('#r-err'); e.hidden = !m; e.textContent = m || ''; };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return; err(''); b.disabled = true;
    try {
      if (b.dataset.r === 'send') { await api('/api/auth/reset/send', { method: 'POST', body: { email: box.querySelector('#r-e').value } }); box.querySelector('#r-step2').hidden = false; b.dataset.r = 'save'; b.textContent = 'Save new password'; toast('If that email has an account, a code is on its way', 'ok'); }
      else { const r = await api('/api/auth/reset', { method: 'POST', body: { email: box.querySelector('#r-e').value, code: box.querySelector('#r-c').value, password: box.querySelector('#r-p').value } }); setSession(r.token, r.user); refreshCounts(); toast('Password changed. You are signed in.', 'ok'); done(); }
    } catch (ex) { err(ex.message); }
    b.disabled = false;
  };
}
// Google sign-in with Firebase: the SDK loads only when someone taps the button (keeps the app fast).
const FB_VER = '10.14.1';
let fbAuth = null;
async function firebaseAuth() {
  if (fbAuth) return fbAuth;
  const f = S().firebase; const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
  const appMod = await import(/* external */ base + 'firebase-app.js'); const authMod = await import(/* external */ base + 'firebase-auth.js');
  const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp({ apiKey: f.apiKey, authDomain: f.authDomain, projectId: f.projectId, appId: f.appId });
  fbAuth = { auth: authMod.getAuth(app), m: authMod }; return fbAuth;
}
async function finishGoogle(idToken, after) {
  const r = await api('/api/auth/google', { method: 'POST', body: { idToken, country: R.cc } });
  setSession(r.token, r.user); refreshCounts(); toast(`Welcome, ${r.user.name}!`, 'ok'); after && after();
}
async function googleSignIn(btn, after) {
  const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Opening Google…';
  try {
    const native = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.FirebaseAuthentication;
    if (native) { // Android app: native Google sign-in (Google blocks sign-in pages inside app web views)
      await native.signInWithGoogle(); const t = await native.getIdToken(); await finishGoogle(t.token, after); return;
    }
    if (window.Capacitor?.isNativePlatform?.()) throw new Error('Google sign-in needs the app update. Please use email for now.');
    const { auth, m } = await firebaseAuth(); const provider = new m.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' });
    let cred;
    try { cred = await m.signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') { sessionStorage.setItem('nearby.googleRedirect', location.hash || '#/'); await m.signInWithRedirect(auth, provider); return; }
      throw e;
    }
    await finishGoogle(await cred.user.getIdToken(), after);
  } catch (e) {
    const c = e.code || '';
    if (c !== 'auth/popup-closed-by-user' && c !== 'auth/cancelled-popup-request') toast(c === 'auth/unauthorized-domain' ? 'Google sign-in is not allowed on this website yet (add it in Firebase → Authentication → Settings → Authorized domains).' : e.message || 'Google sign-in failed.', 'bad');
  } finally { btn.disabled = false; btn.innerHTML = label; }
}
// Coming back from a Google redirect sign-in (when pop-ups were blocked).
async function googleRedirectResult() {
  if (!sessionStorage.getItem('nearby.googleRedirect')) return;
  const back = sessionStorage.getItem('nearby.googleRedirect'); sessionStorage.removeItem('nearby.googleRedirect');
  try { const { auth, m } = await firebaseAuth(); const res = await m.getRedirectResult(auth); if (res?.user) await finishGoogle(await res.user.getIdToken(), () => { location.hash = back; render(); }); } catch (e) { toast(e.message || 'Google sign-in failed.', 'bad'); }
}
/** Runs next() once the user is signed in and (if required) has a verified email. */
function whenVerified(title, next) {
  if (!signedIn()) { authSheet(title, () => whenVerified(title, next)); return; }
  if (!needsVerify()) { next(); return; }
  const el = sheet('<div></div>'); verifyPanel(el, () => { closeSheet(true); next(); if (!sheetEl && sheetGuard) { sheetGuard = false; skipPop = true; history.back(); } }, {});
}

function authSheet(title, done) {
  const open = (mode) => {
    const f = authForm(mode, title, () => {
      // close quietly so a follow-up sheet (review, request) can reuse the back-button entry
      closeSheet(true); if (done) done();
      if (!sheetEl && sheetGuard) { sheetGuard = false; skipPop = true; history.back(); }
    });
    const el = sheet(f.html); f.bind(el, open);
  };
  open('register');
}
function authPage(title, done, mode = 'login') {
  const f = authForm(mode, title, done);
  view.innerHTML = `<div class="wrap"><div class="auth">${f.html}</div></div>`;
  f.bind(view, (m) => authPage(title, done, m));
}

// ---------------- add / edit listing ----------------
function tzOptions(sel) {
  let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch (e) { /* older browsers */ }
  if (sel && !zones.includes(sel)) zones = [sel, ...zones];
  if (!zones.length) zones = [sel || 'UTC'];
  return zones.map((z) => `<option value="${esc(z)}" ${z === sel ? 'selected' : ''}>${esc(z.replace(/_/g, ' '))}</option>`).join('');
}
const EMPTY_HOURS = () => Object.fromEntries(DAYS.map((d) => [d, d === 'sun' ? [] : [['09:00', '21:00']]]));
async function viewAdd(editId, claimId) {
  if (!signedIn()) { authPage('Sign in to list your business', () => render(), S().features.signups ? 'register' : 'login'); return; }
  if (needsVerify()) { view.innerHTML = '<div class="wrap"><div class="auth"></div></div>'; verifyPanel(view, () => render(), {}); return; }
  if (!editId && !S().features.listings && !isAdminUser()) { view.innerHTML = `<div class="wrap"><div class="empty"><span class="big">⏸</span><b>Adding new listings is paused</b><p>Please check back soon.</p><a class="btn" href="#/">Explore</a></div></div>`; return; }
  const maxPhotos = S().limits.maxPhotos || 6;
  let W;
  if (editId) {
    view.innerHTML = `<div class="wrap">${skeleton(3)}</div>`;
    try {
      const { business: b } = await api('/api/businesses/' + editId);
      if (!b.mine) { toast('Only the owner can edit this listing', 'bad'); location.hash = '#/p/' + editId; return; }
      W = { step: 1, editId, kind: b.kind, category: b.category, name: b.name, description: b.description, phone: b.phone, whatsapp: b.whatsapp || '', sameWa: b.whatsapp === b.phone, website: b.website || '', price_level: b.price_level, lat: b.lat, lng: b.lng, address: b.address, city: b.city, service_km: b.service_km || 10, hoursMode: !b.hours ? 'none' : b.hours.always ? 'always' : 'custom', hours: b.hours && !b.hours.always ? b.hours : EMPTY_HOURS(), photos: b.photos || [], status: b.status, country: b.country || R.cc, tz: b.tz || deviceTz };
    } catch (e) { view.innerHTML = `<div class="wrap"><div class="empty"><b>${esc(e.message)}</b></div></div>`; return; }
  } else {
    W = draft.get() || { step: 1, kind: null, category: null, name: '', description: '', phone: session.user?.phone || '', whatsapp: '', sameWa: true, website: '', price_level: 0, lat: null, lng: null, address: '', city: '', service_km: 10, hoursMode: 'custom', hours: EMPTY_HOURS(), photos: [], country: R.cc, tz: deviceTz };
    if (claimId) {
      const p = items.get(claimId) || saved.list.find((x) => x.id === claimId);
      if (p) Object.assign(W, { step: 1, kind: CAT[p.category]?.mobile ? 'worker' : 'shop', category: p.category, name: p.name, phone: p.phone || W.phone, lat: p.lat, lng: p.lng, address: p.address || '', website: p.website || '' });
    }
  }
  const save = () => { if (!W.editId) draft.set(W); };
  const total = 6;
  let pin = null;
  const steps = () => `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i < W.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const foot = (next = 'Next') => `<div class="wizfoot">${W.step > 1 ? '<button class="btn" data-w="prev">Back</button>' : ''}<button class="btn primary" data-w="next">${next}</button></div>`;
  const err = (m) => { const e = $('#w-err'); if (e) { e.hidden = !m; e.textContent = m || ''; if (m) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };

  const draw = () => {
    cleanup.forEach((f) => f()); cleanup = []; pin = null;
    let body = '';
    if (W.step === 1) {
      body = `<h1>${W.editId ? 'Edit your listing' : 'What are you listing?'}</h1><p>Choose what fits best. You can change this later.</p>
        <div class="choice"><button data-kind="shop" class="${W.kind === 'shop' ? 'on' : ''}"><span class="big">🏪</span><span><b>A shop or place</b><small>Customers come to you: shop, restaurant, hotel, clinic…</small></span></button>
        <button data-kind="worker" class="${W.kind === 'worker' ? 'on' : ''}"><span class="big">🧑‍🔧</span><span><b>My service</b><small>You go to customers: electrician, plumber, tutor, cleaner…</small></span></button></div>
        <div class="field" style="margin-top:18px"><label for="w-cs">Category</label><input class="inp" id="w-cs" placeholder="Search categories" autocomplete="off"></div>
        <div class="catpick" id="w-cats"></div>`;
    } else if (W.step === 2) {
      body = `<h1>Business details</h1><p>This is what customers will see.</p>
        <div class="field"><label for="w-name">${W.kind === 'worker' ? 'Your name or business name' : 'Business name'}</label><input class="inp" id="w-name" maxlength="60" value="${esc(W.name)}" placeholder="${W.kind === 'worker' ? 'e.g. Ali Electric Works' : 'e.g. Sparkle Car Wash'}"></div>
        <div class="field"><label for="w-phone">Phone number</label><input class="inp" id="w-phone" type="tel" inputmode="tel" value="${esc(W.phone)}" placeholder="${esc(phoneHint(W.country))}"><small>${W.country ? `${countryProfile(W.country).flag} Local ${esc(countryName(W.country))} numbers work. For other countries start with + and the country code.` : 'Start with + and the country code, e.g. +44 7400 123456.'}</small></div>
        <div class="field"><div class="row" style="justify-content:space-between"><label style="margin:0;font-weight:700;font-size:13px;color:var(--ink2)">WhatsApp is the same number</label><button class="switch ${W.sameWa ? 'on' : ''}" id="w-same" role="switch" aria-checked="${W.sameWa}" aria-label="WhatsApp is the same number" style="flex:none"></button></div>
          <input class="inp" id="w-wa" type="tel" inputmode="tel" value="${esc(W.whatsapp)}" placeholder="WhatsApp number, e.g. ${esc(phoneHint(W.country))}" style="margin-top:8px" ${W.sameWa ? 'hidden' : ''}></div>
        <div class="field"><label for="w-desc">What do you offer? <span class="muted">(optional)</span></label>${cfg.ai.write ? '<button class="btn sm" data-w="aiwrite" type="button" style="margin-bottom:8px">✨ Write it for me with AI</button>' : ''}<textarea class="inp" id="w-desc" maxlength="600" placeholder="Services, specialities, brands, experience…">${esc(W.description)}</textarea></div>
        <div class="field"><label>Price range <span class="muted">(optional)</span></label><div class="chips">${['Not set', ...priceLabels().slice(1)].map((l, i) => `<button class="chip ${W.price_level === i ? 'on' : ''}" data-price="${i}">${l}</button>`).join('')}</div></div>
        <div class="field"><label for="w-web">Website or Facebook page <span class="muted">(optional)</span></label><input class="inp" id="w-web" type="url" inputmode="url" value="${esc(W.website)}" placeholder="https://"></div>`;
    } else if (W.step === 3) {
      body = `<h1>${W.kind === 'worker' ? 'Where are you based?' : 'Where is your business?'}</h1><p>Move the map so the pin sits exactly on ${W.kind === 'worker' ? 'your base (home or shop)' : 'your shop'}.</p>
        <div class="search" style="margin:0 0 10px"><svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/></svg><input class="inp" id="w-addrq" placeholder="Search street, area or landmark" autocomplete="off"><div class="suggest" id="w-addrs" hidden></div></div>
        <div class="pinwrap"><div id="w-map" style="position:absolute;inset:0"></div><div class="center-dot"></div><div class="center-pin">${ICON.pin}</div><button class="btn sm locate" data-w="gps">${ICON.gps} My location</button><div class="pinhint">Drag the map to move the pin</div></div>
        <div class="addrline">📍 <span id="w-addrl">${esc(W.address || 'Finding address…')}</span></div>
        <div class="field"><label for="w-addr">Address shown to customers</label><input class="inp" id="w-addr" maxlength="160" value="${esc(W.address)}" placeholder="Shop #, street, area"></div>
        ${W.kind === 'worker' ? `<div class="field"><label for="w-km">How far will you travel? <b id="w-kmv">${rangeText(W.service_km)}</b></label><input type="range" id="w-km" min="1" max="50" value="${W.service_km}" style="width:100%"><small>Customers within this distance will see you.</small></div>` : ''}`;
    } else if (W.step === 4) {
      body = `<h1>Opening hours</h1><p>Customers see if you're open right now.</p>
        <div class="chips"><button class="chip ${W.hoursMode === 'custom' ? 'on' : ''}" data-hm="custom">Set hours</button><button class="chip ${W.hoursMode === 'always' ? 'on' : ''}" data-hm="always">Open 24/7</button><button class="chip ${W.hoursMode === 'none' ? 'on' : ''}" data-hm="none">Don't show hours</button></div>
        ${W.hoursMode === 'custom' ? `<div class="box">${weekOrder().map((d) => { const r = W.hours[d] || []; const on = r.length > 0; return `<div class="dayrow"><b>${DAYNAME[d].slice(0, 3)}</b><button class="switch ${on ? 'on' : ''}" data-day="${d}" role="switch" aria-checked="${on}" aria-label="${DAYNAME[d]} open"></button>
          <div class="t">${on ? `<input class="inp" type="time" data-o="${d}" value="${r[0][0]}" aria-label="${DAYNAME[d]} opens"><span>–</span><input class="inp" type="time" data-c="${d}" value="${r[0][1]}" aria-label="${DAYNAME[d]} closes">` : '<span class="muted">Closed</span>'}</div></div>`; }).join('')}
          <button class="btn sm" data-w="copy" style="margin-top:10px">Copy ${DAYNAME[weekOrder()[0]]}'s hours to all open days</button></div>` : ''}
        ${W.hoursMode === 'custom' ? `<div class="field" style="margin-top:14px"><label for="w-tz">Time zone of your business</label><select class="inp" id="w-tz">${tzOptions(W.tz)}</select><small>Customers anywhere see if you're open in your local time.</small></div>` : ''}`;
    } else if (W.step === 5) {
      body = `<h1>Photos</h1><p>Listings with photos get far more calls. Add up to ${maxPhotos}: your shop front, work you've done, your team.</p>
        <div class="photos" id="w-ph">${W.photos.map((p, i) => `<div class="p"><img src="${esc(photoUrl(p))}" alt=""><button data-del="${i}" aria-label="Remove photo">✕</button></div>`).join('')}
        ${W.photos.length < maxPhotos ? '<label class="p" for="w-file"><span style="font-size:28px">📷</span>Add photo</label>' : ''}</div>
        <input type="file" id="w-file" accept="image/*" multiple hidden>`;
    } else {
      const c = CAT[W.category];
      body = `<h1>Check and ${W.editId ? 'save' : 'publish'}</h1><p>Make sure everything is right.</p>
        <div class="card"><div class="ph">${W.photos[0] ? `<img src="${esc(photoUrl(W.photos[0]))}" alt="">` : catIcon(W.category)}</div><div class="bd"><h3>${esc(W.name)}</h3><div class="meta"><b>${esc(catName(W.category))}</b><span>${W.kind === 'worker' ? `Comes to you · ${rangeText(W.service_km)}` : 'Shop / place'}</span></div><div class="meta"><span>📞 ${esc(formatPhone(normalizePhone(W.phone, W.country) || W.phone))}</span></div></div></div>
        <div class="box review-sum"><div class="info"><span class="k">📍</span><span>${esc(W.address || 'Pin on map')}</span></div><div class="info"><span class="k">🕘</span><span>${W.hoursMode === 'always' ? 'Open 24/7' : W.hoursMode === 'none' ? 'Hours not shown' : `Custom hours${W.tz ? ` · ${esc(W.tz.replace(/_/g, ' '))}` : ''}`}</span></div>${W.country ? `<div class="info"><span class="k">${countryProfile(W.country).flag}</span><span>${esc(countryName(W.country))}</span></div>` : ''}<div class="info"><span class="k">🖼️</span><span>${W.photos.length} photo${W.photos.length === 1 ? '' : 's'}</span></div></div>
        ${W.editId ? `<div class="field"><div class="row" style="justify-content:space-between"><span><b>Show in search</b><br><small class="muted">Pause to hide your listing for a while.</small></span><button class="switch ${W.status !== 'paused' ? 'on' : ''}" id="w-live" role="switch" style="flex:none" aria-label="Show in search"></button></div></div>` : ''}
        <p class="muted" style="font-size:13px">By publishing you confirm the details are true and you're allowed to list this business.</p>`;
    }
    view.innerHTML = `<div class="wrap wiz" style="max-width:720px"><div class="pagehead"><button class="back" data-w="exit" aria-label="Close">${ICON.back}</button><h1 style="font-size:16px;color:var(--muted)">Step ${W.step} of ${total}</h1></div>${steps()}${body}<p class="err" id="w-err" hidden></p>${foot(W.step === total ? (W.editId ? 'Save changes' : 'Publish listing') : 'Next')}</div>`;
    bindStep();
  };

  const drawCats = () => {
    const s = ($('#w-cs')?.value || '').trim().toLowerCase();
    let list = visibleCats();
    if (W.kind === 'worker') list = [...list.filter((c) => c.mobile), ...list.filter((c) => !c.mobile)];
    if (s) list = findCats(s);
    $('#w-cats').innerHTML = list.map((c) => `<button data-cat="${c.id}" class="${W.category === c.id ? 'on' : ''}"><span class="ic">${catIcon(c.id)}</span>${esc(catName(c.id))}</button>`).join('') || '<p class="muted">No category matches. Try another word.</p>';
  };

  const bindStep = () => {
    view.onclick = async (e) => {
      const t = e.target.closest('[data-w],[data-kind],[data-cat],[data-price],[data-hm],[data-day],[data-del]'); if (!t) return;
      if (t.dataset.kind) { W.kind = t.dataset.kind; $$('[data-kind]').forEach((x) => x.classList.toggle('on', x === t)); drawCats(); save(); }
      if (t.dataset.cat) { W.category = t.dataset.cat; $$('#w-cats button').forEach((x) => x.classList.toggle('on', x === t)); if (!W.kind) W.kind = CAT[W.category].mobile ? 'worker' : 'shop'; save(); }
      if (t.dataset.price) { W.price_level = +t.dataset.price; $$('[data-price]').forEach((x) => x.classList.toggle('on', x === t)); save(); }
      if (t.dataset.hm) { W.hoursMode = t.dataset.hm; save(); draw(); }
      if (t.dataset.day) { const d = t.dataset.day; W.hours[d] = (W.hours[d] || []).length ? [] : [['09:00', '21:00']]; save(); draw(); }
      if (t.dataset.del !== undefined) { W.photos.splice(+t.dataset.del, 1); save(); draw(); }
      const w = t.dataset.w; if (!w) return;
      if (w === 'exit') { if (W.editId) location.hash = '#/p/' + W.editId; else { location.hash = '#/'; } return; }
      if (w === 'prev') { collect(); W.step--; save(); draw(); window.scrollTo(0, 0); return; }
      if (w === 'gps') { t.innerHTML = '<span class="spin"></span>'; try { const p = await locate(); pin.moveTo(p, 18); } catch (ex) { toast(ex.message, 'bad'); } t.innerHTML = `${ICON.gps} My location`; return; }
      if (w === 'aiwrite') {
        collect(); t.disabled = true; t.innerHTML = '<span class="spin"></span> Writing…';
        try { const r = await api('/api/ai/describe', { method: 'POST', body: { name: W.name, category: W.category, kind: W.kind, notes: W.description } }); if (r.text) { $('#w-desc').value = r.text; W.description = r.text; save(); toast('Check the text and edit anything that is not right', 'ok'); } }
        catch (ex) { toast(ex.message, 'bad'); }
        t.disabled = false; t.textContent = '✨ Write it for me with AI'; return;
      }
      if (w === 'copy') { collect(); const m = W.hours[weekOrder()[0]]?.[0] || ['09:00', '21:00']; for (const d of DAYS) if ((W.hours[d] || []).length) W.hours[d] = [[m[0], m[1]]]; save(); draw(); return; }
      if (w === 'next') {
        collect(); const m = validate(); if (m) { err(m); return; }
        if (W.step < total) { W.step++; save(); draw(); window.scrollTo(0, 0); return; }
        publish(t);
      }
    };
    if (W.step === 1) { drawCats(); $('#w-cs').addEventListener('input', drawCats); }
    if (W.step === 2) {
      const sw = $('#w-same'); sw.onclick = () => { W.sameWa = !W.sameWa; sw.classList.toggle('on', W.sameWa); $('#w-wa').hidden = W.sameWa; save(); };
      $$('#w-name, #w-phone, #w-wa, #w-desc, #w-web').forEach((i) => i.addEventListener('input', () => { collect(); save(); }));
    }
    if (W.step === 3) {
      const start = W.lat != null ? { lat: W.lat, lng: W.lng } : here();
      const unknown = W.lat == null && !hasLoc();
      let revT = null;
      pin = pinPicker($('#w-map'), { lat: start.lat, lng: start.lng, zoom: unknown ? 3 : 17, radiusKm: W.kind === 'worker' ? W.service_km : 0, onMove: (p) => {
        W.lat = p.lat; W.lng = p.lng; save();
        clearTimeout(revT); $('#w-addrl').textContent = 'Finding address…';
        revT = setTimeout(async () => { try { const r = await api(`/api/reverse?lat=${p.lat}&lng=${p.lng}&lang=${lang}`); $('#w-addrl').textContent = r.address || r.label || 'Pin placed'; if (r.city) W.city = r.city; if (r.country) W.country = r.country; if (!$('#w-addr').value && r.label) { $('#w-addr').value = r.label; W.address = r.label; } save(); } catch (e) { $('#w-addrl').textContent = 'Pin placed'; } }, 600);
      } });
      if (!unknown) { W.lat = W.lat ?? start.lat; W.lng = W.lng ?? start.lng; }
      cleanup.push(() => dispose(pin.map));
      if ((unknown || W.lat === here().lat) && !W.editId && navigator.geolocation && !W.triedGps) { W.triedGps = true; locate(8000).then((p) => pin && pin.moveTo(p, 18)).catch(() => {}); }
      const km = $('#w-km'); if (km) km.oninput = () => { W.service_km = +km.value; $('#w-kmv').textContent = rangeText(W.service_km); pin.setRadius(W.service_km); save(); };
      $('#w-addr').addEventListener('input', () => { W.address = $('#w-addr').value; save(); });
      const q = $('#w-addrq'); const box = $('#w-addrs'); let t = null; let res = [];
      q.addEventListener('input', () => {
        clearTimeout(t); const v = q.value.trim(); if (v.length < 3) { box.hidden = true; return; }
        t = setTimeout(async () => {
          try { res = (await api(`/api/geocode?q=${encodeURIComponent(v)}${W.lat != null ? `&lat=${W.lat}&lng=${W.lng}` : ''}&lang=${lang}`)).results; box.innerHTML = res.length ? res.map((r, i) => `<button data-g="${i}"><span class="ic">📍</span><span><b>${esc(r.label.split(',').slice(0, 2).join(','))}</b><small>${esc(r.label)}</small></span></button>`).join('') : '<p class="muted" style="padding:8px">Not found. Move the map by hand.</p>'; box.hidden = false; } catch (e) { box.hidden = true; }
        }, 450);
      });
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; const r = res[+b.dataset.g]; pin.moveTo(r, 17); box.hidden = true; q.value = ''; });
    }
    if (W.step === 4) { $$('input[type=time]').forEach((i) => i.addEventListener('change', () => { collect(); save(); })); const tz = $('#w-tz'); if (tz) tz.onchange = () => { W.tz = tz.value; save(); }; }
    if (W.step === 5) {
      $('#w-file').onchange = async (e) => {
        const files = [...e.target.files].slice(0, maxPhotos - W.photos.length); e.target.value = '';
        for (const f of files) {
          const box = document.createElement('div'); box.className = 'p'; box.innerHTML = '<div class="prog"><span class="spin"></span></div>';
          $('#w-ph').insertBefore(box, $('#w-ph label'));
          try {
            const blob = await shrinkImage(f);
            const r = await api('/api/uploads', { method: 'POST', raw: blob });
            W.photos.push(r.url); save();
          } catch (ex) { toast(ex.message, 'bad'); }
        }
        draw();
      };
    }
    if (W.step === 6 && W.editId) { const sw = $('#w-live'); sw.onclick = () => { W.status = W.status === 'paused' ? 'active' : 'paused'; sw.classList.toggle('on', W.status !== 'paused'); }; }
  };

  const collect = () => {
    if (W.step === 2) {
      W.name = $('#w-name').value; W.phone = $('#w-phone').value; W.whatsapp = $('#w-wa').value; W.description = $('#w-desc').value; W.website = $('#w-web').value.trim();
      if (W.website && !/^https?:\/\//i.test(W.website)) W.website = 'https://' + W.website;
    }
    if (W.step === 3) W.address = $('#w-addr').value;
    if (W.step === 4 && W.hoursMode === 'custom') for (const d of DAYS) { const o = $(`[data-o="${d}"]`); const c = $(`[data-c="${d}"]`); if (o && c) W.hours[d] = [[o.value || '09:00', c.value || '21:00']]; }
  };
  const validate = () => {
    if (W.step === 1) { if (!W.kind) return 'Choose a shop or a service.'; if (!W.category) return 'Choose a category.'; }
    if (W.step === 2) {
      if (W.name.trim().length < 2) return 'Enter a name (at least 2 letters).';
      const ph = normalizePhone(W.phone, W.country); if (!ph) return `Enter a valid phone number, for example ${phoneHint(W.country)}, or start with + and the country code.`;
      const wa = !W.sameWa && W.whatsapp ? normalizePhone(W.whatsapp, W.country) : ''; if (wa === null) return 'Enter a valid WhatsApp number or leave it empty.';
      // store numbers in full international form, so they stay right whatever country the pin is in
      W.phone = ph; if (wa) W.whatsapp = wa;
    }
    if (W.step === 3 && (W.lat == null || W.lng == null || (pin && pin.map.getZoom() < 12))) return 'Zoom in and place the pin exactly on your location (or tap "My location").';
    if (W.step === 4 && W.hoursMode === 'custom' && !DAYS.some((d) => (W.hours[d] || []).length)) return 'Turn on at least one day, or choose "Open 24/7" or "Don\'t show hours".';
    return '';
  };
  const publish = async (btn) => {
    btn.disabled = true; btn.innerHTML = '<span class="spin" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span> Saving…';
    const body = {
      kind: W.kind, category: W.category, name: W.name, description: W.description, phone: W.phone, whatsapp: W.sameWa ? W.phone : (W.whatsapp || null),
      website: W.website || null, price_level: W.price_level, lat: W.lat, lng: W.lng, address: W.address, city: W.city || '', service_km: W.kind === 'worker' ? W.service_km : 0,
      hours: W.hoursMode === 'always' ? { always: true } : W.hoursMode === 'none' ? null : W.hours, photos: W.photos,
      country: W.country || R.cc || '', tz: W.tz || deviceTz || null,
    };
    if (W.editId) body.status = W.status === 'paused' ? 'paused' : 'active';
    try {
      const r = W.editId ? await api('/api/businesses/' + W.editId, { method: 'PATCH', body }) : await api('/api/businesses', { method: 'POST', body });
      if (!W.editId) draft.clear();
      toast(W.editId ? 'Changes saved' : 'Your listing is live! 🎉', 'ok');
      location.hash = '#/p/' + r.business.id;
    } catch (e) { btn.disabled = false; btn.textContent = W.editId ? 'Save changes' : 'Publish listing'; err(e.message); }
  };
  draw();
}

// ---------------- account ----------------
async function viewMe() {
  if (!signedIn()) { authPage(`Sign in to ${appName()}`, () => render()); return; }
  const u = session.user;
  view.innerHTML = `<div class="wrap" style="max-width:760px">
    <div class="me-head"><span class="avatar">${esc(u.name[0] || '?').toUpperCase()}</span><div style="flex:1;min-width:0"><h1 style="font-size:20px">${esc(u.name)}</h1><small class="muted">${esc(u.email)}</small></div><button class="btn sm" data-edit>Edit</button></div>
    ${needsVerify() ? `<div class="box vbanner"><span style="flex:1"><b>📧 Verify your email</b><br><small class="muted">Needed to list a business, post requests and write reviews.</small></span><button class="btn sm primary" data-verify>Verify</button></div>` : ''}
    <div class="section"><h2>My listings</h2><a href="#/add">+ Add</a></div>
    <div class="list mine" id="mine">${skeleton(2)}</div>
    <div class="box menu" style="margin-top:18px">${S().features.requests ? '<a href="#/requests">📣 My requests <small class="cnt" data-cnt="replies"></small></a><a href="#/requests?tab=jobs">🧰 Jobs near me <small class="cnt" data-cnt="jobs"></small></a>' : ''}<a href="#/help">✨ Get help with a problem</a><a href="#/saved">🔖 Saved places</a><button data-appearance>🌓 Appearance <small class="muted">${{ auto: 'Automatic', light: 'Light', dark: 'Dark' }[theme()]}</small></button><button data-country>${R.cc ? R.flag : '🌍'} Country & units <small class="muted">${R.cc ? esc(R.name) : 'Not set'} · ${useMiles() ? 'miles' : 'km'}</small></button><a href="#/about">ℹ️ About ${esc(appName())}</a><a href="#/privacy">🔒 Privacy policy</a><a href="#/terms">📄 Terms of use</a><button data-out>↩ Sign out</button><button data-del style="color:var(--danger)">🗑 Delete my account</button></div></div>`;
  $('[data-country]').onclick = () => countrySheet();
  const vb = $('[data-verify]'); if (vb) vb.onclick = () => whenVerified('', () => viewMe());
  $('[data-appearance]').onclick = () => { const t = THEMES[(THEMES.indexOf(theme()) + 1) % 3]; try { localStorage.setItem('nearby.theme', t); } catch (e) { /* private mode */ } applyTheme(); const sm = $('[data-appearance] small'); if (sm) sm.textContent = { auto: 'Automatic', light: 'Light', dark: 'Dark' }[t]; };
  refreshCounts(); paintCounts();
  $('[data-out]').onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* signing out locally anyway */ } setSession(null, null); toast('Signed out'); render(); };
  $('[data-del]').onclick = () => sheet(`<h2>Delete your account?</h2><p class="muted">Your account, listings and reviews will be permanently deleted.</p><button class="btn wide" style="color:#fff;background:var(--danger);border:0" data-a="yes">Delete everything</button>`, {
    onAction: async (a) => { if (a !== 'yes') return; try { await api('/api/me', { method: 'DELETE' }); setSession(null, null); closeSheet(); toast('Account deleted'); location.hash = '#/'; } catch (e) { toast(e.message, 'bad'); } },
  });
  $('[data-edit]').onclick = () => {
    const el = sheet(`<h2>Your profile</h2><div class="field"><label for="p-n">Name</label><input class="inp" id="p-n" value="${esc(u.name)}" maxlength="40"></div><div class="field"><label for="p-p">Phone</label><input class="inp" id="p-p" type="tel" value="${esc(u.phone ? formatPhone(u.phone) : '')}" placeholder="${esc(phoneHint())}"></div><p class="err" id="p-e" hidden></p><button class="btn primary wide" data-a="save">Save</button>`, {
      onAction: async (a) => { if (a !== 'save') return; try { const r = await api('/api/me', { method: 'PATCH', body: { name: $('#p-n', el).value, phone: $('#p-p', el).value, country: R.cc } }); setSession(session.token, r.user); closeSheet(); toast('Saved', 'ok'); viewMe(); } catch (e) { const x = $('#p-e', el); x.hidden = false; x.textContent = e.message; } },
    });
  };
  const mineEl = $('#mine'); // kept, so a slow answer can't write into another page
  try {
    const { results } = await api('/api/businesses/mine');
    remember(results);
    mineEl.innerHTML = results.length ? results.map((b) => `<div class="card"><a class="ph" href="#/p/${b.id}">${b.photos[0] ? `<img src="${esc(photoUrl(b.photos[0]))}" alt="">` : catIcon(b.category)}</a>
      <div class="bd"><a href="#/p/${b.id}"><h3>${esc(b.name)}</h3></a><div class="meta"><b>${esc(catName(b.category))}</b><span class="${b.status === 'active' ? 'open' : 'closed'}">${b.status === 'active' ? '● Live' : b.status === 'paused' ? '● Paused' : '● Under review'}</span>${starText(b.rating, b.reviews)}</div>
      <div class="acts"><a href="#/edit/${b.id}">✏️ Edit</a>${b.status !== 'hidden' ? `<a href="#" data-toggle="${b.id}" data-st="${b.status}">${b.status === 'active' ? '⏸ Pause' : '▶ Go live'}</a>` : ''}<a href="#" data-rm="${b.id}" style="background:#fdecec;color:var(--danger)">🗑</a></div></div></div>`).join('')
      : `<div class="empty"><span class="big">🏪</span><b>No listings yet</b><p>Add your shop or service so people nearby can find you.</p><a class="btn primary" href="#/add">+ List your business</a></div>`;
    mineEl.onclick = async (e) => {
      const tg = e.target.closest('[data-toggle]'); const rm = e.target.closest('[data-rm]');
      if (tg) { e.preventDefault(); try { await api('/api/businesses/' + tg.dataset.toggle, { method: 'PATCH', body: { status: tg.dataset.st === 'active' ? 'paused' : 'active' } }); viewMe(); } catch (ex) { toast(ex.message, 'bad'); } }
      if (rm) { e.preventDefault(); sheet('<h2>Delete this listing?</h2><p class="muted">This cannot be undone.</p><button class="btn wide" style="color:#fff;background:var(--danger);border:0" data-a="yes">Delete listing</button>', { onAction: async (a) => { if (a !== 'yes') return; try { await api('/api/businesses/' + rm.dataset.rm, { method: 'DELETE' }); closeSheet(); toast('Listing deleted'); viewMe(); } catch (ex) { toast(ex.message, 'bad'); } } }); }
    };
  } catch (e) { mineEl.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

function viewSaved() {
  const list = saved.list.map((x) => ({ ...x, photos: x.photo ? [x.photo] : [], distance: distanceKm(here(), x) }));
  remember(list.filter((x) => !items.has(x.id)));
  view.innerHTML = `<div class="wrap"><div class="pagehead"><h1>🔖 Saved</h1></div><div class="list grid2" id="sv">${list.length ? list.map(cardHtml).join('') : '<div class="empty"><span class="big">🔖</span><b>Nothing saved yet</b><p>Tap the bookmark on any place to keep it here for later.</p><a class="btn" href="#/">Explore nearby</a></div>'}</div></div>`;
  bindSave(view);
  view.addEventListener('click', (e) => { if (e.target.closest('[data-save]')) setTimeout(viewSaved, 50); }, { once: true });
}

function viewPage(which) {
  const P = {
    about: `<h1>About Nearby</h1><p>Nearby helps you find anything around you, in any country: electricians, plumbers, mechanics, hotels, car washes, clinics, tutors and much more.</p><p>It adapts to the country you're in: local names for services, your currency, kilometres or miles, the 12- or 24-hour clock and local phone numbers.</p><p>Shop owners and skilled workers can list themselves free with their exact location, phone and WhatsApp, so customers nearby can reach them directly.</p><p>Places marked <b>Map listing</b> come from <a href="https://www.openstreetmap.org" target="_blank" rel="noopener" style="color:var(--brand)">OpenStreetMap</a> contributors. Places marked <b>On Nearby</b> were added by their owners.</p><p>Made by Resilience Technologies Labs.</p>`,
    privacy: `<h1>Privacy policy</h1><p>We keep only what is needed to run Nearby.</p><h2>What we store</h2><ul><li>Your account: name, email, an encrypted password and optional phone number.</li><li>Listings you publish: the details, location and photos you add are public.</li><li>Reviews you write are public with your name.</li></ul><h2>Your location</h2><p>Your location is used on your device to show nearby places. It is sent to our server only to search nearby and is not stored with your account.</p><h2>Your choices</h2><p>You can edit or delete your listings anytime, and delete your account (and everything in it) from the Account page.</p><h2>Contact</h2><p>Email us at shahnawaz@sustainablesolution360.com.</p>`,
    terms: `<h1>Terms of use</h1><ul><li>List only real businesses or services that you own or are allowed to represent.</li><li>Keep details true: name, phone, location and hours.</li><li>No offensive, misleading or illegal listings or reviews. We remove listings that are reported and found to break these rules.</li><li>Deals happen directly between customers and businesses. Check prices, licences and quality before you hire or buy.</li><li>Follow the laws of the country where your business operates, including any licence your trade needs.</li></ul>`,
  };
  const custom = S().pages?.[which];
  view.innerHTML = `<div class="wrap page" style="max-width:720px"><div class="pagehead"><button class="back" data-back aria-label="Back">${ICON.back}</button><h1></h1></div>${custom ? miniMarkdown(custom) : P[which].replace(/Nearby/g, esc(appName())).replace('shahnawaz@sustainablesolution360.com', esc(S().contactEmail || 'shahnawaz@sustainablesolution360.com'))}</div>`;
  $('[data-back]').onclick = goBack;
}

/** Safe tiny markdown for admin-written pages: # headings, - lists, **bold**, [text](https://link), paragraphs. */
function miniMarkdown(md) {
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener" style="color:var(--brand)">$1</a>');
  const out = []; let list = false;
  for (const raw of String(md).split(/\r?\n/)) {
    const line = raw.trim();
    if (/^[-*] /.test(line)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(line.slice(2))}</li>`); continue; }
    if (list) { out.push('</ul>'); list = false; }
    if (!line) continue;
    const h = /^(#{1,3}) (.+)/.exec(line);
    out.push(h ? `<h${h[1].length === 1 ? 1 : 2}>${inline(h[2])}</h${h[1].length === 1 ? 1 : 2}>` : `<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('');
}

// ---------------- Get help: photo, voice or text -> the right people nearby ----------------
const fileToB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Could not read the photo.')); r.readAsDataURL(blob); });
const helpState = { text: '', photo: null, result: null };
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const spinW = '<span class="spin" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>';

function viewHelp() {
  const canAi = cfg.ai.search; const canPhoto = cfg.ai.photos;
  view.innerHTML = `<div class="wrap" style="max-width:820px">
    <div class="pagehead"><a class="back" href="#/" aria-label="Back">${ICON.back}</a><h1>✨ Get help with a problem</h1></div>
    <div class="helpbox">
      <p class="muted" style="margin-top:0">${canPhoto ? 'Snap a photo, speak or type' : Speech ? 'Speak or type' : 'Type'} what's wrong, in any language. ${canAi ? 'AI works out who can fix it' : 'We find the right service'} and shows the nearest people.</p>
      <div class="helpphoto" id="hp" ${helpState.photo ? '' : 'hidden'}>${helpState.photo ? `<img src="${helpState.photo.url}" alt="Your photo"><button type="button" data-rmphoto aria-label="Remove photo">✕</button>` : ''}</div>
      <div class="helpinput"><textarea class="inp" id="ai-q" maxlength="600" placeholder="e.g. Water is leaking under my kitchen sink and I need someone tonight">${esc(helpState.text)}</textarea>
        ${Speech ? `<button type="button" class="mic" data-mic aria-label="Speak">🎤</button>` : ''}</div>
      <div class="helpacts">${canPhoto ? '<label class="btn" for="hp-cam">📷 Take photo</label><input type="file" id="hp-cam" accept="image/*" capture="environment" hidden><label class="btn" for="hp-file">🖼️ Gallery</label><input type="file" id="hp-file" accept="image/*" hidden>' : ''}
        <button class="btn primary" data-ask>Find help</button></div>
    </div>
    <div id="ai-r"></div></div>`;
  const q = $('#ai-q'); q.oninput = () => { helpState.text = q.value; };
  const setPhoto = async (f) => {
    if (!f) return;
    try { const blob = await shrinkImage(f, 1024, 0.8); if (helpState.photo) URL.revokeObjectURL(helpState.photo.url); helpState.photo = { blob, url: URL.createObjectURL(blob) }; viewHelp(); } catch (e) { toast(e.message, 'bad'); }
  };
  $$('#hp-cam, #hp-file').forEach((i) => (i.onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; setPhoto(f); }));
  const rm = $('[data-rmphoto]'); if (rm) rm.onclick = () => { URL.revokeObjectURL(helpState.photo.url); helpState.photo = null; viewHelp(); };
  const mic = $('[data-mic]');
  if (mic) {
    let rec = null;
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new Speech(); rec.lang = navigator.language || 'en-US'; rec.interimResults = false;
      rec.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(' '); q.value = (q.value ? q.value + ' ' : '') + t; helpState.text = q.value; };
      rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Allow the microphone to speak your problem.' : 'Could not hear that. Try again or type.', 'bad');
      rec.onend = () => { rec = null; mic.classList.remove('on'); };
      mic.classList.add('on'); try { rec.start(); } catch (e) { rec = null; mic.classList.remove('on'); }
    };
  }
  $('[data-ask]').onclick = async (e) => {
    const b = e.currentTarget; const text = q.value.trim();
    if (text.length < 3 && !helpState.photo) { q.focus(); toast(canPhoto ? 'Describe the problem or add a photo' : 'Describe the problem', 'bad'); return; }
    b.disabled = true; b.innerHTML = `${spinW} ${helpState.photo ? 'Looking at your photo…' : 'Finding help…'}`;
    try {
      let r;
      if (canAi) r = await api('/api/ai/search', { method: 'POST', body: { q: text, country: R.cc, lang, ...(helpState.photo && canPhoto ? { image: { data: await fileToB64(helpState.photo.blob) } } : {}) } });
      else { const cats = findCats(text).slice(0, 3).map((c) => c.id); r = { categories: cats, reply: cats.length ? '' : 'Try a simple word like plumber, mechanic or doctor.', tips: [], urgency: 'normal', problem: '' }; }
      helpState.result = r; showHelpResult(r);
    } catch (ex) { $('#ai-r').innerHTML = `<div class="box"><p class="err" style="margin:0">${esc(ex.message)}</p></div>`; }
    b.disabled = false; b.textContent = 'Find help';
  };
  if (helpState.result) showHelpResult(helpState.result);
}

function showHelpResult(r) {
  const box = $('#ai-r'); if (!box) return;
  const qs = `${r.openNow ? 'open=1&' : ''}${r.comesToYou ? 'worker=1' : ''}`.replace(/&$/, '');
  const top = r.categories[0];
  box.innerHTML = `${r.urgency === 'emergency' ? '<div class="alert">⚠️ <span><b>This could be dangerous.</b> If anyone is at risk, move to a safe place and call your local emergency number first.</span></div>' : ''}
    ${r.photoSkipped ? '<p class="muted" style="font-size:13px">Photo help isn\'t available right now, so we used your words.</p>' : ''}
    ${r.reply || r.problem ? `<div class="reply">${r.problem ? `<b>${esc(r.problem)}</b>` : ''}${r.problem && r.reply ? '<br>' : ''}${esc(r.reply || '')}</div>` : ''}
    ${r.tips?.length ? `<div class="box tips"><h2>While you wait</h2><ul>${r.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    ${r.categories.length ? `<div class="cats">${r.categories.map((id) => `<a class="cat" href="#/c/${id}${qs ? '?' + qs : ''}"><span class="ic">${catIcon(id)}</span>${esc(catName(id))}</a>`).join('')}</div>` : (r.search ? `<p class="muted">Try searching <a href="#/s/${encodeURIComponent(r.search)}" style="color:var(--brand)">${esc(r.search)}</a>.</p>` : '')}
    ${top ? `${S().features.requests ? `<div class="cta2"><span style="flex:1"><b>📣 Let ${esc(catName(top).toLowerCase())}s come to you</b><small>Send your problem to nearby pros. They reply with a time and price.</small></span><button class="btn sm primary" data-post>Ask nearby pros</button></div>` : ''}
      <div class="section"><h2>${catIcon(top)} ${esc(catName(top))} near you</h2><a href="#/c/${top}${qs ? '?' + qs : ''}">See all</a></div><div class="list grid2" id="ai-near">${hasLoc() ? skeleton(2) : needLocHtml()}</div>` : ''}`;
  const post = $('[data-post]', box); if (post) post.onclick = () => requestSheet({ category: top, title: r.problem || helpState.text.slice(0, 80), details: helpState.text, photo: helpState.photo, urgency: r.urgency });
  bindSave(box);
  if (top && hasLoc()) {
    const seq = renderSeq;
    fetchNearby({ cat: top, radius: 15 }).then((list) => {
      if (seq !== renderSeq) return;
      const sorted = list.sort((a, b) => (b.available - a.available) || ((statusOf(b).open === true) - (statusOf(a).open === true)) || (a.distance - b.distance)).slice(0, 8);
      $('#ai-near').innerHTML = sorted.length ? sorted.map(cardHtml).join('') : emptyHtml(`No ${esc(catName(top).toLowerCase())} listed nearby yet`, '<p>Ask nearby pros above, or try a bigger area.</p>', false);
    }).catch(() => { if ($('#ai-near')) $('#ai-near').innerHTML = ''; });
  }
}

// ---------------- requests: post a problem, nearby pros reply ----------------
function requestSheet(pre = {}) {
  if (!signedIn() || needsVerify()) { whenVerified('Sign in to ask nearby pros', () => requestSheet(pre)); return; }
  if (!hasLoc()) { toast('Choose your area first', 'bad'); locationSheet(false); return; }
  let urgency = pre.urgency || 'normal'; let photo = pre.photo || null;
  const el = sheet(`<h2>📣 Ask nearby pros</h2><p class="muted">Pros near ${esc(loc.label || 'you')} who offer this service will see it and reply. Your phone number is not shown; you choose whom to contact.</p>
    <div class="field"><label for="rq-c">What kind of help?</label><select class="inp" id="rq-c">${visibleCats().map((c) => `<option value="${c.id}" ${c.id === pre.category ? 'selected' : ''}>${catIcon(c.id)} ${esc(catName(c.id))}</option>`).join('')}</select></div>
    <div class="field"><label for="rq-t">Title</label><input class="inp" id="rq-t" maxlength="80" value="${esc(pre.title || '')}" placeholder="e.g. Kitchen sink leaking"></div>
    <div class="field"><label for="rq-d">Details <span class="muted">(optional)</span></label><textarea class="inp" id="rq-d" maxlength="800" placeholder="When do you need it? Anything they should know?">${esc(pre.details || '')}</textarea></div>
    <div class="field"><label>How soon?</label><div class="chips" id="rq-u">${[['emergency', '🚨 Emergency'], ['soon', '⏱ Today'], ['normal', '📅 This week']].map(([v, l]) => `<button type="button" class="chip ${urgency === v ? 'on' : ''}" data-a="u:${v}">${l}</button>`).join('')}</div></div>
    <div class="field"><label>Photo <span class="muted">(optional)</span></label><div class="row" style="gap:10px;align-items:center"><div class="rqph" id="rq-ph">${photo ? `<img src="${photo.url}" alt="">` : '📷'}</div><label class="btn sm" for="rq-f">${photo ? 'Change' : 'Add photo'}</label><input type="file" id="rq-f" accept="image/*" hidden></div></div>
    <p class="err" id="rq-e" hidden></p><button class="btn primary wide" data-a="send">Send to nearby pros</button>`, {
    onAction: async (a, b) => {
      if (a.startsWith('u:')) { urgency = a.slice(2); $$('#rq-u .chip', el).forEach((x) => x.classList.toggle('on', x.dataset.a === a)); return; }
      if (a !== 'send') return;
      const err = $('#rq-e', el); err.hidden = true; b.disabled = true; b.innerHTML = `${spinW} Sending…`;
      try {
        const photos = photo ? [(await api('/api/uploads', { method: 'POST', raw: photo.blob })).url] : [];
        const r = await api('/api/requests', { method: 'POST', body: { category: $('#rq-c', el).value, title: $('#rq-t', el).value, details: $('#rq-d', el).value, urgency, photos, lat: loc.lat, lng: loc.lng, area: loc.label || '', country: R.cc } });
        // close the sheet and replace its back-button entry, so going back doesn't undo the navigation
        if (sheetGuard) { sheetGuard = false; closeSheet(true); location.replace('#/requests'); } else { closeSheet(true); location.hash = '#/requests'; }
        toast(r.pros ? `Sent to ${r.pros} nearby pro${r.pros === 1 ? '' : 's'}. Replies appear in My requests.` : 'Posted. Pros who join nearby will see it.', 'ok');
      } catch (e) { err.hidden = false; err.textContent = e.message; b.disabled = false; b.textContent = 'Send to nearby pros'; }
    },
  });
  $('#rq-f', el).onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const blob = await shrinkImage(f); photo = { blob, url: URL.createObjectURL(blob) }; $('#rq-ph', el).innerHTML = `<img src="${photo.url}" alt="">`; } catch (ex) { toast(ex.message, 'bad'); } };
}

const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
const urgBadge = (u) => (u === 'emergency' ? '<span class="badge urg">🚨 Emergency</span>' : u === 'soon' ? '<span class="badge soon">⏱ Today</span>' : '');

async function viewRequests() {
  if (!signedIn()) { authPage('Sign in to see your requests', () => render()); return; }
  const tab = new URLSearchParams(location.hash.split('?')[1] || '').get('tab') === 'jobs' ? 'jobs' : 'mine';
  view.innerHTML = `<div class="wrap" style="max-width:820px"><div class="pagehead"><a class="back" href="#/me" aria-label="Back">${ICON.back}</a><h1>📣 Requests</h1>${S().features.requests ? '<button class="btn sm primary" data-new style="margin-left:auto">+ New</button>' : ''}</div>
    <div class="tabs"><a href="#/requests" class="${tab === 'mine' ? 'on' : ''}">My requests</a><a href="#/requests?tab=jobs" class="${tab === 'jobs' ? 'on' : ''}">Jobs near me</a></div><div id="rq">${skeleton(2)}</div></div>`;
  const nb = $('[data-new]'); if (nb) nb.onclick = () => requestSheet({});
  const seq = renderSeq; const box = $('#rq');
  try {
    if (tab === 'mine') {
      const { results } = await api('/api/requests/mine'); if (seq !== renderSeq) return; refreshCounts();
      box.innerHTML = results.length ? results.map((r) => `<div class="box rqcard" data-id="${r.id}"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><b style="flex:1;min-width:60%">${catIcon(r.category)} ${esc(r.title)}</b>${urgBadge(r.urgency)}<span class="badge ${r.status === 'open' ? 'own' : 'osm'}">${r.status === 'open' ? 'Open' : r.status === 'closed' ? 'Closed' : 'Removed'}</span></div>
        <small class="muted">${esc(catName(r.category))} · ${esc(r.area)} · ${ago(r.created_at)}</small>${r.details ? `<p style="margin:8px 0 0">${esc(r.details)}</p>` : ''}${r.photos.length ? `<div class="thumbs">${r.photos.map((p) => `<img src="${esc(photoUrl(p))}" alt="">`).join('')}</div>` : ''}
        <h3 class="rqh">${r.replies.length ? `${r.replies.length} repl${r.replies.length === 1 ? 'y' : 'ies'}` : 'No replies yet'}</h3>
        ${r.replies.map((x) => `<div class="reply-card ${x.new ? 'new' : ''}"><div class="row" style="gap:10px;align-items:center"><a href="#/p/${x.business.id}" class="rph">${x.business.photo ? `<img src="${esc(photoUrl(x.business.photo))}" alt="">` : catIcon(x.business.category)}</a><span style="flex:1;min-width:0"><a href="#/p/${x.business.id}"><b>${esc(x.business.name)}</b>${x.business.verified ? ' <span class="verified">✔</span>' : ''}</a><br><small class="muted">${x.business.rating ? `★ ${x.business.rating} (${x.business.reviews}) · ` : ''}${distText(x.business.distance)} away · ${ago(x.created_at)}</small></span>${x.new ? '<span class="badge own">New</span>' : ''}</div>
          <p style="margin:8px 0">${esc(x.message)}</p>${x.price ? `<p style="margin:0 0 8px"><b>Price: ${esc(x.price)}</b></p>` : ''}<div class="acts"><a href="${telHref(x.business.phone)}">📞 Call</a>${x.business.whatsapp ? `<a class="wa" href="${waHref(x.business.whatsapp, x.business.name)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div></div>`).join('')}
        ${r.status !== 'hidden' ? `<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" data-act="${r.status === 'open' ? 'closed' : 'open'}">${r.status === 'open' ? '✓ Mark as solved' : 'Reopen'}</button><button class="btn sm" data-act="delete" style="color:var(--danger)">Delete</button></div>` : ''}</div>`).join('')
        : `<div class="empty"><span class="big">📣</span><b>No requests yet</b><p>Describe a problem and nearby pros reply with a time and price.</p><a class="btn primary" href="#/help">✨ Get help with a problem</a></div>`;
      box.onclick = async (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('[data-id]').dataset.id;
        try { if (b.dataset.act === 'delete') await api('/api/requests/' + id, { method: 'DELETE' }); else await api('/api/requests/' + id, { method: 'PATCH', body: { status: b.dataset.act } }); viewRequests(); } catch (ex) { toast(ex.message, 'bad'); }
      };
    } else {
      const { results, businesses } = await api('/api/requests/nearby'); if (seq !== renderSeq) return;
      if (!businesses.length) { box.innerHTML = `<div class="empty"><span class="big">🧰</span><b>Get jobs from people nearby</b><p>List your shop or service. When someone near you needs it, the request shows up here.</p><a class="btn primary" href="#/add">+ List your business</a></div>`; return; }
      box.innerHTML = results.length ? results.map((r) => `<div class="box rqcard" data-id="${r.id}" data-biz="${r.business_id}"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><b style="flex:1;min-width:60%">${catIcon(r.category)} ${esc(r.title)}</b>${urgBadge(r.urgency)}</div>
        <small class="muted">${esc(r.area || 'Nearby')} · ${distText(r.distance)} from ${esc(r.business_name)} · ${ago(r.created_at)}</small>${r.details ? `<p style="margin:8px 0 0">${esc(r.details)}</p>` : ''}${r.photos.length ? `<div class="thumbs">${r.photos.map((p) => `<img src="${esc(photoUrl(p))}" alt="">`).join('')}</div>` : ''}
        ${r.replied ? '<p class="open" style="margin:10px 0 0">✓ You replied. The customer will contact you.</p>' : `<div class="replyform"><textarea class="inp" data-msg maxlength="500" placeholder="e.g. I can come today at 5 pm. 10 years experience."></textarea><div class="row" style="gap:8px"><input class="inp" data-price maxlength="60" placeholder="Price (optional), e.g. ${esc(R.symbol)} 1500"><button class="btn primary" data-reply>Send</button></div></div>`}</div>`).join('')
        : `<div class="empty"><span class="big">🧰</span><b>No open requests near you right now</b><p>We'll show new ones here. Turn on "Available now" on your listing to get more calls.</p></div>`;
      box.onclick = async (e) => {
        const b = e.target.closest('[data-reply]'); if (!b) return; const card = b.closest('[data-id]');
        b.disabled = true;
        try { await api(`/api/requests/${card.dataset.id}/replies`, { method: 'POST', body: { business_id: card.dataset.biz, message: $('[data-msg]', card).value, price: $('[data-price]', card).value } }); toast('Reply sent', 'ok'); viewRequests(); refreshCounts(); }
        catch (ex) { b.disabled = false; if (ex.code === 'verify_email') { session.user.emailVerified = false; whenVerified('', () => viewRequests()); } else toast(ex.message, 'bad'); }
      };
    }
  } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

// New replies / new jobs: a dot on Account and counts in the menu.
const counts = { replies: 0, jobs: 0 };
function refreshCounts() {
  if (!signedIn()) { counts.replies = counts.jobs = 0; paintCounts(); return; }
  api('/api/requests/counts').then((c) => { Object.assign(counts, c); paintCounts(); }).catch(() => {});
}
function paintCounts() {
  const n = counts.replies + counts.jobs;
  $$('[data-nav="me"]').forEach((a) => { let d = a.querySelector('.dot'); if (n && !d) { d = document.createElement('i'); d.className = 'dot'; a.appendChild(d); } if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : String(n); } });
  const mr = $('[data-cnt=replies]'); if (mr) mr.textContent = counts.replies ? `${counts.replies} new` : '';
  const mj = $('[data-cnt=jobs]'); if (mj) mj.textContent = counts.jobs ? `${counts.jobs} new` : '';
}

// Recently viewed places (on this device).
const RV_KEY = 'nearby.viewed';
const viewed = () => { try { return JSON.parse(localStorage.getItem(RV_KEY) || '[]'); } catch (e) { return []; } };
function addViewed(it) {
  const x = { id: it.id, source: it.source, name: it.name, category: it.category, lat: it.lat, lng: it.lng, address: it.address || '', phone: it.phone || null, whatsapp: it.whatsapp || null, hoursText: it.hoursText || null, photos: it.photos?.slice(0, 1) || [], rating: it.rating || null, reviews: it.reviews || 0, verified: !!it.verified, kind: it.kind };
  try { localStorage.setItem(RV_KEY, JSON.stringify([x, ...viewed().filter((v) => v.id !== it.id)].slice(0, 12))); } catch (e) { /* full */ }
}
const miniCard = (it) => { const ph = it.photos?.[0] || it.photo; const href = it.source === 'nearby' ? `#/p/${it.id}` : `#/o/${encodeURIComponent(it.id)}`; return `<a class="mini" href="${href}"><span class="mph">${ph ? `<img src="${esc(photoUrl(ph))}" alt="" loading="lazy">` : catIcon(it.category)}${it.available ? '<i class="live">● Available</i>' : ''}</span><b>${esc(it.name)}${it.verified ? ' <span class="verified">✔</span>' : ''}</b><small>${esc(catName(it.category))}${it.distance != null ? ' · ' + distText(it.distance) : ''}</small>${it.rating ? `<small class="stars">★ ${it.rating.toFixed ? it.rating.toFixed(1) : it.rating} (${it.reviews})</small>` : ''}</a>`; };
const rail = (title, list, more = '') => (list.length ? `<div class="section"><h2>${title}</h2>${more}</div><div class="hscroll">${list.map(miniCard).join('')}</div>` : '');

// Appearance: automatic, light or dark.
const THEMES = ['auto', 'light', 'dark'];
const theme = () => { try { return localStorage.getItem('nearby.theme') || 'auto'; } catch (e) { return 'auto'; } };
function applyTheme() { const t = theme(); if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }
applyTheme();

// ---------------- router ----------------
let renderSeq = 0; let mapBusy = false;
function render() {
  renderSeq++;
  cleanup.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); cleanup = [];
  view.onclick = null;
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?'); const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  const nav = parts[0] === 'map' ? 'map' : parts[0] === 'saved' ? 'saved' : parts[0] === 'me' || parts[0] === 'requests' ? 'me' : parts[0] === 'add' || parts[0] === 'edit' ? 'add' : !parts[0] ? 'home' : '';
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === nav));
  window.scrollTo(0, 0);
  try {
    if (parts[0] === 'admin') { location.replace('/admin/'); return; } // the admin panel is a separate page
    if (S().maintenance.on && !isAdminUser() && parts[0] !== 'me') { view.innerHTML = `<div class="wrap"><div class="empty" style="margin-top:40px"><span class="big">🛠️</span><b>We'll be right back</b><p>${esc(S().maintenance.text)}</p></div></div>`; return; }
    if (!parts[0]) viewHome();
    else if (parts[0] === 'c') viewResults({ cat: parts[1], params });
    else if (parts[0] === 's') viewResults({ q: decodeURIComponent(parts.slice(1).join('/')) });
    else if (parts[0] === 'map') viewMap();
    else if (parts[0] === 'p') viewDetail(parts[1]);
    else if (parts[0] === 'o') viewPlace(parts.slice(1).join('/'));
    else if (parts[0] === 'add') viewAdd(null, params.get('claim'));
    else if (parts[0] === 'edit') viewAdd(parts[1]);
    else if (parts[0] === 'me') viewMe();
    else if (parts[0] === 'saved') viewSaved();
    else if (parts[0] === 'help') viewHelp();
    else if (parts[0] === 'requests') viewRequests();
    else if (['about', 'privacy', 'terms'].includes(parts[0])) viewPage(parts[0]);
    else location.hash = '#/';
  } catch (e) { console.error(e); view.innerHTML = `<div class="wrap"><div class="empty"><b>Something went wrong</b><p>${esc(e.message)}</p><a class="btn" href="#/">Home</a></div></div>`; }
  document.title = `${appName()}: ${S().tagline || 'find anything near you'}`;
}

window.addEventListener('hashchange', () => { navCount++; render(); });
$('#locbtn').onclick = () => locationSheet(false);
// First open: guess the country from the device language, then from the network (Vercel edge),
// and finally from the real location once the user shares or picks it.
if (!prefs.country) setCountry(localeCountry(), 'guess');
if (!prefs.countrySource || prefs.countrySource === 'guess') {
  const base = (window.NB_PUBLIC_URL || (location.protocol === 'https:' ? location.origin : '')).replace(/\/$/, '');
  if (base) fetch(base + '/api/where', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((j) => { if (j.country && (!prefs.countrySource || prefs.countrySource === 'guess') && setCountry(j.country, 'guess')) render(); }).catch(() => {});
}
updateLocLabel();
googleRedirectResult();
refreshCounts(); setInterval(() => { if (document.visibilityState === 'visible') refreshCounts(); }, 120000);
const onConfigChange = () => { if (!location.hash.startsWith('#/admin') && !location.hash.startsWith('#/add') && !location.hash.startsWith('#/edit')) render(); };
loadConfig(onConfigChange);
// Admin changes reach open pages too: check every minute and whenever the tab comes back.
setInterval(() => { if (document.visibilityState === 'visible') loadConfig(onConfigChange); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadConfig(onConfigChange); });
if (!API) console.warn('NB_API not set: build with API_URL to connect to the server.');
window.NB = { cfg, CATEGORIES, loc, setLoc, render, items, session, api, ApiError, pickArea: () => locationSheet(false), setCountry, get country() { return R; }, prefs };
render();
if (!hasLoc() && !location.hash.startsWith('#/admin')) {
  if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') useGps().then(render).catch(() => locationSheet(true)); else locationSheet(true); }).catch(() => locationSheet(true));
  else locationSheet(true);
} else if (loc.auto) useGps().then(() => { /* refreshed silently */ }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|usercontent/.test(location.host)) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
