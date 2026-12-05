// Qareeb web app: explore nearby, categories, map, details, add/edit listings, account.
import { CATEGORIES, CAT, GROUPS, POPULAR, DAYS, openStatus, fmt12, distanceKm, normalizePhone } from '../shared/categories.js';
import { api, API, ApiError, session, setSession, signedIn, loc, setLoc, hasLoc, locate, saved, isSaved, toggleSaved, recent, addRecent, draft, photoUrl } from './api.js';
import { resultsMap, pinPicker, miniMap, dispose } from './map.js';
import { shrinkImage } from './image.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');
const DEFAULT_LOC = { lat: 33.6844, lng: 73.0479, label: 'Islamabad' };
const DAYNAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const PRICE = ['', '₨ Budget', '₨₨ Moderate', '₨₨₨ Premium'];
const SYN = {
  electrician: ['bijli', 'electric', 'wiring', 'ups', 'light', 'fan'], plumber: ['nalka', 'pipe', 'water', 'tap', 'leak', 'sanitary'], 'ac-repair': ['ac', 'fridge', 'air condition', 'cooling', 'freezer'],
  carpenter: ['wood', 'door', 'furniture repair', 'tarkhan'], painter: ['paint', 'rang'], mason: ['mistri', 'construction', 'builder', 'raj', 'contractor'], cleaner: ['maid', 'maasi', 'safai', 'cleaning', 'sofa'],
  restaurant: ['food', 'khana', 'dhaba', 'biryani', 'karahi', 'dinner', 'lunch'], 'fast-food': ['burger', 'pizza', 'shawarma', 'fries'], cafe: ['tea', 'chai', 'coffee'], bakery: ['cake', 'mithai', 'sweets', 'bread'],
  hotel: ['stay', 'room', 'lodge', 'motel'], 'guest-house': ['hostel', 'rooms'], 'car-wash': ['wash', 'service station', 'car cleaning'], mechanic: ['garage', 'workshop', 'car repair', 'mistri'], fuel: ['petrol', 'diesel', 'pump', 'cng'],
  pharmacy: ['medical store', 'medicine', 'chemist', 'dawai'], clinic: ['doctor', 'gp', 'physician'], hospital: ['emergency', 'er'], lab: ['test', 'blood test', 'x-ray', 'chughtai'], barber: ['nai', 'hair', 'haircut', 'salon'],
  beauty: ['parlour', 'makeup', 'bridal', 'mehndi'], tailor: ['darzi', 'stitching', 'silai'], laundry: ['dhobi', 'dry clean', 'washing'], tuition: ['teacher', 'tutor', 'academy', 'coaching', 'quran'], grocery: ['kiryana', 'store', 'mart', 'general store'],
  butcher: ['qasai', 'meat', 'chicken', 'gosht'], 'mobile-repair': ['phone', 'mobile', 'screen'], movers: ['shifting', 'truck', 'loader'], courier: ['tcs', 'leopards', 'post', 'parcel'], bank: ['atm', 'cash'], property: ['estate', 'rent', 'house for rent', 'plot'],
};

let cleanup = [];
const items = new Map(); // id -> item, for opening details from lists
const remember = (list) => list.forEach((x) => items.set(x.id, x));

// ---------------- small UI helpers ----------------
function toast(text, kind = '') {
  const root = $('#toasts'); while (root.children.length > 2) root.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; root.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
const kmText = (d) => (d == null ? '' : d < 1 ? `${Math.round(d * 1000)} m` : `${d < 10 ? d.toFixed(1) : Math.round(d)} km`);
const starText = (r, n) => (r ? `<span class="stars">★ ${r.toFixed(1)}</span><span>(${n})</span>` : '');
const telHref = (p) => 'tel:' + p;
const waHref = (p, name) => `https://wa.me/${String(p).replace(/\D/g, '')}?text=${encodeURIComponent(`Assalam o Alaikum! I found ${name} on Qareeb.`)}`;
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
function updateLocLabel() { $('#loclabel').textContent = hasLoc() ? (loc.label || 'Your location') : 'Choose your area'; }
async function useGps() {
  const p = await locate();
  setLoc({ lat: p.lat, lng: p.lng, label: 'Current location', auto: true }); updateLocLabel();
  api(`/api/reverse?lat=${p.lat}&lng=${p.lng}`).then((r) => { if (r.label && loc.lat === p.lat) { setLoc({ label: r.label }); updateLocLabel(); } }).catch(() => {});
}
function locationSheet(first = false) {
  const el = sheet(`<h2>${first ? 'Where are you?' : 'Change your area'}</h2><p class="muted">We show businesses and workers near this place.</p>
    <button class="btn primary wide" data-a="gps">${ICON.gps} Use my current location</button>
    <div class="field" style="margin-top:16px"><label for="area-q">Or search an area</label><input class="inp" id="area-q" placeholder="e.g. Saddar Rawalpindi, DHA Lahore" autocomplete="off"></div>
    <div id="area-res" class="suggest" style="position:static;box-shadow:none;padding:0"></div>
    ${first ? '<button class="btn wide" data-a="skip" style="margin-top:8px">Skip for now (Islamabad)</button>' : ''}`, {
    onAction: async (a, b) => {
      if (a === 'gps') { b.innerHTML = '<span class="spin"></span> Finding you…'; try { await useGps(); closeSheet(); render(); } catch (e) { toast(e.message, 'bad'); b.innerHTML = `${ICON.gps} Use my current location`; } }
      if (a === 'skip') { setLoc({ ...DEFAULT_LOC, auto: false }); updateLocLabel(); closeSheet(); render(); }
      if (a.startsWith('area:')) { const r = areaResults[+a.slice(5)]; setLoc({ lat: r.lat, lng: r.lng, label: r.label.split(',').slice(0, 2).join(','), auto: false }); updateLocLabel(); closeSheet(); render(); }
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
        areaResults = (await api(`/api/geocode?q=${encodeURIComponent(v)}${near}`)).results;
        $('#area-res', el).innerHTML = areaResults.length ? areaResults.map((r, i) => `<button data-a="area:${i}"><span class="ic">📍</span><span><b>${esc(r.label.split(',').slice(0, 2).join(','))}</b><small>${esc(r.label)}</small></span></button>`).join('') : '<p class="muted" style="padding:8px">No places found. Try another name.</p>';
      } catch (err) { $('#area-res', el).innerHTML = `<p class="err">${esc(err.message)}</p>`; }
    }, 450);
  });
}
const here = () => (hasLoc() ? { lat: loc.lat, lng: loc.lng } : DEFAULT_LOC);

// ---------------- data ----------------
function matchCategories(q) {
  const s = q.trim().toLowerCase(); if (!s) return [];
  return CATEGORIES.filter((c) => c.name.toLowerCase().includes(s) || c.id.includes(s) || (SYN[c.id] || []).some((w) => w.includes(s) || s.includes(w)));
}
function merge(own, osm) {
  const out = [...own];
  for (const p of osm) {
    const dup = own.some((o) => o.name.toLowerCase() === p.name.toLowerCase() && distanceKm(o, p) < 0.2);
    if (!dup) out.push(p);
  }
  return out.sort((a, b) => (a.distance - (a.source === 'qareeb' ? 0.25 : 0)) - (b.distance - (b.source === 'qareeb' ? 0.25 : 0)));
}
async function fetchNearby({ cat = null, q = '', radius = 10, osm = true, at = here() } = {}) {
  const p = new URLSearchParams({ lat: at.lat, lng: at.lng, radius });
  if (cat) p.set('cat', cat); if (q) p.set('q', q);
  const ownP = api('/api/nearby?' + p).then((r) => r.results).catch((e) => { if (e.code === 'no_api') return []; throw e; });
  const osmP = osm && !q ? api(`/api/places?lat=${at.lat}&lng=${at.lng}${cat ? '&cat=' + cat + '&radius=' + Math.min(radius, 8) : ''}`).then((r) => r.results).catch(() => []) : Promise.resolve([]);
  const [own, pub] = await Promise.all([ownP, osmP]);
  const all = merge(own, pub); remember(all); return all;
}

// ---------------- cards ----------------
function statusOf(it) {
  if (it.source === 'qareeb') return openStatus(it.hours);
  if (it.hoursText === '24/7') return { open: true, label: 'Open 24 hours' };
  return { open: null, label: it.hoursText ? 'Hours: ' + it.hoursText : '' };
}
function cardHtml(it) {
  const c = CAT[it.category] || { icon: '📍', name: '' };
  const st = statusOf(it);
  const photo = it.photos?.[0] || it.photo;
  const href = it.source === 'qareeb' ? `#/p/${it.id}` : `#/o/${encodeURIComponent(it.id)}`;
  const phone = it.whatsapp || it.phone;
  return `<article class="card" data-id="${esc(it.id)}">
    <a class="ph" href="${href}" aria-label="${esc(it.name)}">${photo ? `<img src="${esc(photoUrl(photo))}" alt="" loading="lazy">` : c.icon}</a>
    <div class="bd"><a href="${href}"><h3>${esc(it.name)}</h3></a>
      <div class="meta"><b>${esc(c.name)}</b>${it.distance != null ? `<span>${kmText(it.distance)}</span>` : ''}${starText(it.rating, it.reviews)}</div>
      <div class="meta">${st.open === true ? `<span class="open">${esc(st.label)}</span>` : st.open === false ? `<span class="closed">${esc(st.label)}</span>` : ''}
        ${it.source === 'qareeb' ? (it.kind === 'worker' ? `<span class="badge go">Comes to you${it.service_km ? ` · ${Math.round(it.service_km)} km` : ''}</span>` : '<span class="badge own">✓ On Qareeb</span>') : '<span class="badge osm">Map listing</span>'}</div>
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
const skeleton = (n = 4) => Array.from({ length: n }, () => '<div class="skel"></div>').join('');
const emptyHtml = (title, text, cta = true) => `<div class="empty"><span class="big">🔎</span><b>${title}</b>${text}${cta ? '<div style="margin-top:14px"><a class="btn primary" href="#/add">+ List a business here</a></div>' : ''}</div>`;

// ---------------- views ----------------
function viewHome() {
  view.innerHTML = `<div class="wrap">
    <section class="hero"><h1>Find anything <em>near you</em></h1><p class="muted" style="margin:6px 0 0">Electricians, plumbers, hotels, car washes, clinics and more.</p>
      <div class="search"><svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/></svg>
        <input class="inp" id="q" type="search" placeholder="Search electrician, hotel, car wash…" autocomplete="off" enterkeyhint="search" aria-label="Search">
        <div class="suggest" id="sug" hidden></div></div></section>
    <div class="section"><h2>Popular</h2><button data-allcats>All categories</button></div>
    <div class="cats">${POPULAR.map((id) => { const c = CAT[id]; return `<a class="cat" href="#/c/${id}"><span class="ic">${c.icon}</span>${esc(c.name)}</a>`; }).join('')}</div>
    <a class="cta" href="#/add"><span class="big">🏪</span><span style="flex:1"><b>Own a shop or offer a service?</b><small>List it free with your exact location. Customers nearby will find you.</small></span><span class="btn sm">List free</span></a>
    <div class="section"><h2>Near you</h2><a href="#/map">View map</a></div>
    <div class="list grid2" id="near">${skeleton()}</div>
  </div>`;
  bindSearch($('#q'), $('#sug'));
  $('[data-allcats]').onclick = () => allCatsSheet();
  bindSave(view);
  const near = $('#near');
  fetchNearby({ radius: 10 }).then((list) => {
    near.innerHTML = list.length ? list.slice(0, 40).map(cardHtml).join('') : emptyHtml('Nothing listed here yet', '<p>Be the first: add your shop or service, or try another area.</p>');
  }).catch((e) => { near.innerHTML = `<div class="empty"><span class="big">📶</span><b>Couldn't load nearby places</b><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div>`; });
}

function allCatsSheet() {
  sheet(`<h2>All categories</h2>${GROUPS.map((g) => `<div class="grp">${g.icon} ${g.name}</div><div class="cats">${CATEGORIES.filter((c) => c.group === g.id).map((c) => `<a class="cat" href="#/c/${c.id}" data-a="go"><span class="ic">${c.icon}</span>${esc(c.name)}</a>`).join('')}</div>`).join('')}`, {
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
      const cats = matchCategories(v).slice(0, 6);
      html = cats.map((c) => `<button data-cat="${c.id}"><span class="ic">${c.icon}</span><span><b>${esc(c.name)}</b><small>Category · near you</small></span></button>`).join('');
      html += `<button data-q="${esc(v)}"><span class="ic">${ICON.search}</span><span><b>Search “${esc(v)}”</b><small>Names, services and areas</small></span></button>`;
    }
    box.innerHTML = html; box.hidden = !html;
  };
  input.addEventListener('input', show); input.addEventListener('focus', show);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { const v = input.value.trim(); addRecent(v); location.hash = '#/s/' + encodeURIComponent(v); } if (e.key === 'Escape') box.hidden = true; });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cat) { addRecent(CAT[b.dataset.cat].name); location.hash = '#/c/' + b.dataset.cat; }
    else { addRecent(b.dataset.q); location.hash = '#/s/' + encodeURIComponent(b.dataset.q); }
  });
  const off = (e) => { if (!box.contains(e.target) && e.target !== input) box.hidden = true; };
  document.addEventListener('pointerdown', off); cleanup.push(() => document.removeEventListener('pointerdown', off));
}

// Category or text search results, with filters and an optional map.
function viewResults({ cat = null, q = '' }) {
  const c = cat ? CAT[cat] : null;
  if (cat && !c) { location.hash = '#/'; return; }
  const st = { radius: c?.mobile ? 15 : 5, open: false, rated: false, kind: 'all', map: matchMedia('(min-width: 900px)').matches };
  const qCats = q ? matchCategories(q).slice(0, 8) : [];
  view.innerHTML = `<div class="wrap">
    <div class="pagehead"><a class="back" href="#/" aria-label="Back">${ICON.back}</a><h1>${c ? `${c.icon} ${esc(c.name)}` : `“${esc(q)}”`}</h1></div>
    ${qCats.length ? `<div class="chips">${qCats.map((x) => `<a class="chip" href="#/c/${x.id}">${x.icon} ${esc(x.name)}</a>`).join('')}</div>` : ''}
    <div class="chips" id="filters"></div>
    <div class="split" id="split"><div class="list" id="res">${skeleton()}</div><div class="mapbox" id="rmap" hidden></div></div></div>`;
  bindSave(view);
  let all = []; let rmap = null;
  const draw = () => {
    $('#filters').innerHTML = [[1, '1 km'], [3, '3 km'], [5, '5 km'], [10, '10 km'], [25, '25 km']].map(([r, l]) => `<button class="chip ${st.radius === r ? 'on' : ''}" data-r="${r}">${l}</button>`).join('')
      + `<button class="chip ${st.open ? 'on' : ''}" data-f="open">Open now</button><button class="chip ${st.rated ? 'on' : ''}" data-f="rated">★ Top rated</button>`
      + (c?.mobile ? `<button class="chip ${st.kind === 'worker' ? 'on' : ''}" data-f="worker">Comes to you</button>` : '')
      + `<button class="chip ${st.map ? 'on' : ''}" data-f="map">🗺️ Map</button>`;
    let list = all.filter((x) => x.distance == null || x.distance <= st.radius || (x.kind === 'worker' && x.distance <= (x.service_km || 0)));
    if (st.open) list = list.filter((x) => statusOf(x).open === true);
    if (st.kind === 'worker') list = list.filter((x) => x.kind === 'worker');
    if (st.rated) list = list.filter((x) => x.rating).sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    $('#res').innerHTML = list.length ? list.map(cardHtml).join('') : emptyHtml(c ? `No ${c.name.toLowerCase()} found within ${st.radius} km` : 'No results', `<p>${st.radius < 25 ? 'Try a bigger distance, or ' : ''}try a nearby area. If you offer this service, list it free.</p>`);
    $('#split').classList.toggle('withmap', st.map); $('#rmap').hidden = !st.map;
    if (st.map) {
      if (!rmap) { rmap = resultsMap($('#rmap'), here(), list, (it) => { location.hash = it.source === 'qareeb' ? `#/p/${it.id}` : `#/o/${encodeURIComponent(it.id)}`; }); cleanup.push(() => dispose(rmap.map)); }
      else { rmap.setItems(list); setTimeout(() => { if (!rmap.map._qrGone) rmap.map.invalidateSize(); }, 50); }
    }
  };
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.r) { const r = +b.dataset.r; const grow = r > st.radius; st.radius = r; if (grow) load(); else draw(); return; }
    const f = b.dataset.f; if (f === 'open') st.open = !st.open; if (f === 'rated') st.rated = !st.rated; if (f === 'worker') st.kind = st.kind === 'worker' ? 'all' : 'worker'; if (f === 'map') st.map = !st.map;
    draw();
  });
  const load = async () => {
    $('#res').innerHTML = skeleton();
    try {
      if (cat) all = await fetchNearby({ cat, radius: Math.max(st.radius, 10) });
      else {
        const parts = await Promise.all([fetchNearby({ q, radius: 25, osm: false }), ...qCats.slice(0, 2).map((x) => fetchNearby({ cat: x.id, radius: 10 }))]);
        const seen = new Set(); all = parts.flat().filter((x) => !seen.has(x.id) && seen.add(x.id)).sort((a, b) => a.distance - b.distance);
      }
      draw();
    } catch (e) { $('#res').innerHTML = `<div class="empty"><span class="big">📶</span><b>Couldn't load results</b><p>${esc(e.message)}</p></div>`; }
  };
  draw(); load();
}

function viewMap() {
  const st = { cat: null, at: here() };
  view.innerHTML = `<div class="fullmap" id="fmap"></div><div class="fullmap" style="pointer-events:none;z-index:6"><div class="mapbar" id="mbar" style="pointer-events:auto"></div>
    <button class="btn sm primary areabtn" id="area" hidden style="pointer-events:auto">Search this area</button><div class="mapcard" id="mcard" style="pointer-events:auto"></div></div>`;
  $('#mbar').innerHTML = `<button class="chip on" data-cat="">All nearby</button>` + POPULAR.concat(['hospital', 'fuel', 'bank', 'hotel']).filter((v, i, a) => a.indexOf(v) === i).map((id) => `<button class="chip" data-cat="${id}">${CAT[id].icon} ${esc(CAT[id].name)}</button>`).join('');
  const rm = resultsMap($('#fmap'), st.at, [], (it) => { $('#mcard').innerHTML = cardHtml(it); });
  cleanup.push(() => dispose(rm.map));
  bindSave(view);
  let moved = false;
  rm.map.on('dragend', () => { moved = true; $('#area').hidden = false; });
  const load = async () => {
    $('#mcard').innerHTML = '<div class="card"><span class="spin"></span><span style="margin-left:10px">Loading…</span></div>';
    try {
      const list = await fetchNearby({ cat: st.cat, radius: st.cat ? 10 : 5, at: st.at });
      rm.setItems(list.slice(0, 150));
      $('#mcard').innerHTML = list.length ? '' : `<div class="card"><span>Nothing found here. Try another category or area.</span></div>`;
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
  let data;
  try { data = await api('/api/businesses/' + id); } catch (e) {
    view.innerHTML = `<div class="wrap"><div class="pagehead"><a class="back" href="#/">${ICON.back}</a><h1>Not available</h1></div><div class="empty"><span class="big">🚫</span><b>${esc(e.message)}</b><a class="btn" href="#/">Back to explore</a></div></div>`;
    return;
  }
  const it = data.business; it.distance = distanceKm(here(), it); items.set(it.id, it);
  renderDetail(it, data.reviews);
}

function renderDetail(it, reviews = []) {
  const c = CAT[it.category] || { icon: '📍', name: 'Place' };
  const own = it.source === 'qareeb'; const st = statusOf(it);
  const todayKey = DAYS[(new Date().getDay() + 6) % 7];
  const hoursHtml = own && it.hours ? (it.hours.always ? '<p class="open">Open 24 hours, 7 days</p>' : `<table class="hours">${DAYS.map((d) => `<tr class="${d === todayKey ? 'today' : ''}"><td>${DAYNAME[d]}</td><td>${(it.hours[d] || []).length ? it.hours[d].map(([o, cl]) => `${fmt12(o)} – ${fmt12(cl)}`).join(', ') : 'Closed'}</td></tr>`).join('')}</table>`) : it.hoursText ? `<p>${esc(it.hoursText)}</p>` : '<p class="muted">Hours not listed. Call before you go.</p>';
  view.innerHTML = `<div class="wrap" style="max-width:760px">
    <div class="pagehead"><button class="back" data-back aria-label="Back">${ICON.back}</button><h1>${esc(it.name)}</h1>
      <button class="back ${isSaved(it.id) ? 'on' : ''}" data-save="${esc(it.id)}" aria-label="Save" style="color:${isSaved(it.id) ? 'var(--brand)' : 'inherit'}">${isSaved(it.id) ? ICON.saved : ICON.save}</button></div>
    ${it.photos?.length ? `<div class="gallery">${it.photos.map((p) => `<img src="${esc(photoUrl(p))}" alt="${esc(it.name)}" loading="lazy">`).join('')}</div>` : `<div class="dhero">${c.icon}</div>`}
    <div class="dhead"><h1>${esc(it.name)}</h1>
      <div class="meta"><b style="color:var(--ink2)">${c.icon} ${esc(c.name)}</b>${it.distance != null ? `<span>${kmText(it.distance)} away</span>` : ''}${starText(it.rating, it.reviews)}${PRICE[it.price_level] ? `<span>${PRICE[it.price_level]}</span>` : ''}</div>
      <div class="meta">${st.open === true ? `<span class="open">● ${esc(st.label)}</span>` : st.open === false ? `<span class="closed">● ${esc(st.label)}</span>` : ''}
        ${own ? (it.kind === 'worker' ? `<span class="badge go">🛵 Comes to you within ${Math.round(it.service_km || 10)} km</span>` : '<span class="badge own">✓ Listed by owner</span>') : '<span class="badge osm">From OpenStreetMap</span>'}</div></div>
    <div class="dacts">
      <a class="${it.phone ? '' : 'off'}" href="${it.phone ? telHref(it.phone) : '#'}"><span class="ico">📞</span>Call</a>
      <a class="wa ${it.whatsapp ? '' : 'off'}" href="${it.whatsapp ? waHref(it.whatsapp, it.name) : '#'}" target="_blank" rel="noopener"><span class="ico">💬</span>WhatsApp</a>
      <a href="${dirHref(it)}" target="_blank" rel="noopener"><span class="ico">🧭</span>Directions</a>
      <button data-share><span class="ico">↗</span>Share</button></div>
    ${it.mine ? `<div class="box" style="display:flex;gap:10px;align-items:center;background:var(--brand-l)"><span style="flex:1"><b>This is your listing</b><br><small class="muted">${it.views ?? 0} views · ${it.status === 'paused' ? 'Paused (hidden from search)' : 'Live'}</small></span><a class="btn sm primary" href="#/edit/${it.id}">Edit</a></div>` : ''}
    ${it.description ? `<div class="box"><h2>About</h2><p style="margin:0;white-space:pre-line">${esc(it.description)}</p></div>` : ''}
    <div class="box"><h2>Details</h2>
      ${it.address ? `<div class="info"><span class="k">📍</span><span>${esc(it.address)}${it.city ? ', ' + esc(it.city) : ''}</span></div>` : ''}
      ${it.phone ? `<div class="info"><span class="k">📞</span><a href="${telHref(it.phone)}">${esc(it.phone)}</a></div>` : ''}
      ${it.whatsapp && it.whatsapp !== it.phone ? `<div class="info"><span class="k">💬</span><a href="${waHref(it.whatsapp, it.name)}" target="_blank" rel="noopener">${esc(it.whatsapp)}</a></div>` : ''}
      ${it.website ? `<div class="info"><span class="k">🌐</span><a href="${esc(it.website)}" target="_blank" rel="noopener nofollow">${esc(it.website.replace(/^https?:\/\//, ''))}</a></div>` : ''}
      <div class="minimap" id="mini"></div></div>
    <div class="box"><h2>Opening hours</h2>${hoursHtml}</div>
    ${own ? `<div class="box"><div style="display:flex;align-items:center;gap:10px"><h2 style="flex:1;margin:0">Reviews ${it.reviews ? `<span class="stars">★ ${it.rating.toFixed(1)}</span> <small class="muted">(${it.reviews})</small>` : ''}</h2>${it.mine ? '' : '<button class="btn sm" data-review>Write a review</button>'}</div>
      <div style="margin-top:8px">${reviews.length ? reviews.map((r) => `<div class="review"><b>${esc(r.name)}</b> <span class="stars">${'★'.repeat(r.rating)}</span><small class="muted"> · ${new Date(r.created_at).toLocaleDateString()}</small>${r.text ? `<p>${esc(r.text)}</p>` : ''}</div>`).join('') : '<p class="muted">No reviews yet. Be the first to share your experience.</p>'}</div></div>`
    : `<div class="claim"><span style="font-size:30px">🏪</span><span style="flex:1"><b>Is this your business?</b><br><small class="muted">Add photos, hours and WhatsApp, and get found by more customers.</small></span><a class="btn sm primary" href="#/add?claim=${encodeURIComponent(it.id)}">List it</a></div>`}
    ${own && !it.mine ? '<p style="text-align:center"><button class="btn sm" data-report style="color:var(--muted)">⚑ Report this listing</button></p>' : ''}
  </div>`;
  $('[data-back]').onclick = goBack;
  bindSave(view);
  const mm = miniMap($('#mini'), it); cleanup.push(() => dispose(mm));
  $('[data-share]').onclick = async () => {
    const url = `${(window.QR_PUBLIC_URL || location.origin + location.pathname).replace(/\/$/, '')}/#/${own ? 'p/' + it.id : 'o/' + encodeURIComponent(it.id)}`;
    const text = `${it.name} (${c.name}) on Qareeb${it.phone ? ' · ' + it.phone : ''}`;
    if (navigator.share) { try { await navigator.share({ title: it.name, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Link copied', 'ok'); } catch (e) { toast(url); }
  };
  const rv = $('[data-review]'); if (rv) rv.onclick = () => reviewSheet(it);
  const rp = $('[data-report]'); if (rp) rp.onclick = () => reportSheet(it);
}

function reviewSheet(it) {
  if (!signedIn()) { authSheet('Sign in to write a review', () => reviewSheet(it)); return; }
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
    html: `<h1>${esc(title)}</h1><div class="tabs"><button type="button" data-mode="login" class="${mode === 'login' ? 'on' : ''}">Sign in</button><button type="button" data-mode="register" class="${mode === 'register' ? 'on' : ''}">Create account</button></div>
      <form id="authf" novalidate>
        ${mode === 'register' ? '<div class="field"><label for="a-n">Your name</label><input class="inp" id="a-n" autocomplete="name" required maxlength="40"></div>' : ''}
        <div class="field"><label for="a-e">Email</label><input class="inp" id="a-e" type="email" autocomplete="email" inputmode="email" required></div>
        <div class="field"><label for="a-p">Password</label><input class="inp" id="a-p" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" minlength="8" required>${mode === 'register' ? '<small>At least 8 characters.</small>' : ''}</div>
        ${mode === 'register' ? '<div class="field"><label for="a-ph">Phone (optional)</label><input class="inp" id="a-ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="0300 1234567"></div>' : ''}
        <p class="err" id="a-err" hidden></p>
        <button class="btn primary wide" type="submit">${mode === 'login' ? 'Sign in' : 'Create account'}</button>
        ${mode === 'register' ? '<p class="muted" style="font-size:12px;margin-top:10px">By continuing you agree to the <a href="#/terms" style="color:var(--brand)">terms</a> and <a href="#/privacy" style="color:var(--brand)">privacy policy</a>.</p>' : ''}
      </form>`,
    bind(root, rerender) {
      $$('[data-mode]', root).forEach((b) => (b.onclick = () => rerender(b.dataset.mode)));
      $('#authf', root).onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', root); const err = $('#a-err', root); err.hidden = true; btn.disabled = true;
        try {
          const body = { email: $('#a-e', root).value, password: $('#a-p', root).value };
          if (mode === 'register') { body.name = $('#a-n', root).value; body.phone = $('#a-ph', root).value; }
          const r = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body });
          setSession(r.token, r.user); toast(mode === 'login' ? `Welcome back, ${r.user.name}` : `Welcome to Qareeb, ${r.user.name}!`, 'ok');
          done();
        } catch (ex) { btn.disabled = false; err.hidden = false; err.textContent = ex.message; }
      };
    },
  };
}
function authSheet(title, done) {
  const open = (mode) => {
    const f = authForm(mode, title, () => { closeSheet(); done && done(); });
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
const EMPTY_HOURS = () => Object.fromEntries(DAYS.map((d) => [d, d === 'sun' ? [] : [['09:00', '21:00']]]));
async function viewAdd(editId, claimId) {
  if (!signedIn()) { authPage('Sign in to list your business', () => render(), 'register'); return; }
  let W;
  if (editId) {
    view.innerHTML = `<div class="wrap">${skeleton(3)}</div>`;
    try {
      const { business: b } = await api('/api/businesses/' + editId);
      if (!b.mine) { toast('Only the owner can edit this listing', 'bad'); location.hash = '#/p/' + editId; return; }
      W = { step: 1, editId, kind: b.kind, category: b.category, name: b.name, description: b.description, phone: b.phone, whatsapp: b.whatsapp || '', sameWa: b.whatsapp === b.phone, website: b.website || '', price_level: b.price_level, lat: b.lat, lng: b.lng, address: b.address, city: b.city, service_km: b.service_km || 10, hoursMode: !b.hours ? 'none' : b.hours.always ? 'always' : 'custom', hours: b.hours && !b.hours.always ? b.hours : EMPTY_HOURS(), photos: b.photos || [], status: b.status };
    } catch (e) { view.innerHTML = `<div class="wrap"><div class="empty"><b>${esc(e.message)}</b></div></div>`; return; }
  } else {
    W = draft.get() || { step: 1, kind: null, category: null, name: '', description: '', phone: session.user?.phone || '', whatsapp: '', sameWa: true, website: '', price_level: 0, lat: null, lng: null, address: '', city: '', service_km: 10, hoursMode: 'custom', hours: EMPTY_HOURS(), photos: [] };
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
        <div class="field"><label for="w-phone">Phone number</label><input class="inp" id="w-phone" type="tel" inputmode="tel" value="${esc(W.phone)}" placeholder="0300 1234567"></div>
        <div class="field"><div class="row" style="justify-content:space-between"><label style="margin:0;font-weight:700;font-size:13px;color:var(--ink2)">WhatsApp is the same number</label><button class="switch ${W.sameWa ? 'on' : ''}" id="w-same" role="switch" aria-checked="${W.sameWa}" aria-label="WhatsApp is the same number" style="flex:none"></button></div>
          <input class="inp" id="w-wa" type="tel" inputmode="tel" value="${esc(W.whatsapp)}" placeholder="WhatsApp number" style="margin-top:8px" ${W.sameWa ? 'hidden' : ''}></div>
        <div class="field"><label for="w-desc">What do you offer? <span class="muted">(optional)</span></label><textarea class="inp" id="w-desc" maxlength="600" placeholder="Services, specialities, brands, experience…">${esc(W.description)}</textarea></div>
        <div class="field"><label>Price range <span class="muted">(optional)</span></label><div class="chips">${['Not set', '₨ Budget', '₨₨ Moderate', '₨₨₨ Premium'].map((l, i) => `<button class="chip ${W.price_level === i ? 'on' : ''}" data-price="${i}">${l}</button>`).join('')}</div></div>
        <div class="field"><label for="w-web">Website or Facebook page <span class="muted">(optional)</span></label><input class="inp" id="w-web" type="url" inputmode="url" value="${esc(W.website)}" placeholder="https://"></div>`;
    } else if (W.step === 3) {
      body = `<h1>${W.kind === 'worker' ? 'Where are you based?' : 'Where is your business?'}</h1><p>Move the map so the pin sits exactly on ${W.kind === 'worker' ? 'your base (home or shop)' : 'your shop'}.</p>
        <div class="search" style="margin:0 0 10px"><svg viewBox="0 0 24 24"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/></svg><input class="inp" id="w-addrq" placeholder="Search street, area or landmark" autocomplete="off"><div class="suggest" id="w-addrs" hidden></div></div>
        <div class="pinwrap"><div id="w-map" style="position:absolute;inset:0"></div><div class="center-dot"></div><div class="center-pin">${ICON.pin}</div><button class="btn sm locate" data-w="gps">${ICON.gps} My location</button><div class="pinhint">Drag the map to move the pin</div></div>
        <div class="addrline">📍 <span id="w-addrl">${esc(W.address || 'Finding address…')}</span></div>
        <div class="field"><label for="w-addr">Address shown to customers</label><input class="inp" id="w-addr" maxlength="160" value="${esc(W.address)}" placeholder="Shop #, street, area"></div>
        ${W.kind === 'worker' ? `<div class="field"><label for="w-km">How far will you travel? <b id="w-kmv">${W.service_km} km</b></label><input type="range" id="w-km" min="1" max="50" value="${W.service_km}" style="width:100%"><small>Customers within this distance will see you.</small></div>` : ''}`;
    } else if (W.step === 4) {
      body = `<h1>Opening hours</h1><p>Customers see if you're open right now.</p>
        <div class="chips"><button class="chip ${W.hoursMode === 'custom' ? 'on' : ''}" data-hm="custom">Set hours</button><button class="chip ${W.hoursMode === 'always' ? 'on' : ''}" data-hm="always">Open 24/7</button><button class="chip ${W.hoursMode === 'none' ? 'on' : ''}" data-hm="none">Don't show hours</button></div>
        ${W.hoursMode === 'custom' ? `<div class="box">${DAYS.map((d) => { const r = W.hours[d] || []; const on = r.length > 0; return `<div class="dayrow"><b>${DAYNAME[d].slice(0, 3)}</b><button class="switch ${on ? 'on' : ''}" data-day="${d}" role="switch" aria-checked="${on}" aria-label="${DAYNAME[d]} open"></button>
          <div class="t">${on ? `<input class="inp" type="time" data-o="${d}" value="${r[0][0]}" aria-label="${DAYNAME[d]} opens"><span>–</span><input class="inp" type="time" data-c="${d}" value="${r[0][1]}" aria-label="${DAYNAME[d]} closes">` : '<span class="muted">Closed</span>'}</div></div>`; }).join('')}
          <button class="btn sm" data-w="copy" style="margin-top:10px">Copy Monday's hours to all open days</button></div>` : ''}`;
    } else if (W.step === 5) {
      body = `<h1>Photos</h1><p>Listings with photos get far more calls. Add up to 6: your shop front, work you've done, your team.</p>
        <div class="photos" id="w-ph">${W.photos.map((p, i) => `<div class="p"><img src="${esc(photoUrl(p))}" alt=""><button data-del="${i}" aria-label="Remove photo">✕</button></div>`).join('')}
        ${W.photos.length < 6 ? '<label class="p" for="w-file"><span style="font-size:28px">📷</span>Add photo</label>' : ''}</div>
        <input type="file" id="w-file" accept="image/*" multiple hidden>`;
    } else {
      const c = CAT[W.category];
      body = `<h1>Check and ${W.editId ? 'save' : 'publish'}</h1><p>Make sure everything is right.</p>
        <div class="card"><div class="ph">${W.photos[0] ? `<img src="${esc(photoUrl(W.photos[0]))}" alt="">` : c.icon}</div><div class="bd"><h3>${esc(W.name)}</h3><div class="meta"><b>${esc(c.name)}</b><span>${W.kind === 'worker' ? `Comes to you · ${W.service_km} km` : 'Shop / place'}</span></div><div class="meta"><span>📞 ${esc(normalizePhone(W.phone) || W.phone)}</span></div></div></div>
        <div class="box review-sum"><div class="info"><span class="k">📍</span><span>${esc(W.address || 'Pin on map')}</span></div><div class="info"><span class="k">🕘</span><span>${W.hoursMode === 'always' ? 'Open 24/7' : W.hoursMode === 'none' ? 'Hours not shown' : 'Custom hours'}</span></div><div class="info"><span class="k">🖼️</span><span>${W.photos.length} photo${W.photos.length === 1 ? '' : 's'}</span></div></div>
        ${W.editId ? `<div class="field"><div class="row" style="justify-content:space-between"><span><b>Show in search</b><br><small class="muted">Pause to hide your listing for a while.</small></span><button class="switch ${W.status !== 'paused' ? 'on' : ''}" id="w-live" role="switch" style="flex:none" aria-label="Show in search"></button></div></div>` : ''}
        <p class="muted" style="font-size:13px">By publishing you confirm the details are true and you're allowed to list this business.</p>`;
    }
    view.innerHTML = `<div class="wrap wiz" style="max-width:720px"><div class="pagehead"><button class="back" data-w="exit" aria-label="Close">${ICON.back}</button><h1 style="font-size:16px;color:var(--muted)">Step ${W.step} of ${total}</h1></div>${steps()}${body}<p class="err" id="w-err" hidden></p>${foot(W.step === total ? (W.editId ? 'Save changes' : 'Publish listing') : 'Next')}</div>`;
    bindStep();
  };

  const drawCats = () => {
    const s = ($('#w-cs')?.value || '').trim().toLowerCase();
    let list = CATEGORIES;
    if (W.kind === 'worker') list = [...list.filter((c) => c.mobile), ...list.filter((c) => !c.mobile)];
    if (s) list = matchCategories(s);
    $('#w-cats').innerHTML = list.map((c) => `<button data-cat="${c.id}" class="${W.category === c.id ? 'on' : ''}"><span class="ic">${c.icon}</span>${esc(c.name)}</button>`).join('') || '<p class="muted">No category matches. Try another word.</p>';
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
      if (w === 'copy') { collect(); const m = W.hours.mon?.[0] || ['09:00', '21:00']; for (const d of DAYS) if ((W.hours[d] || []).length) W.hours[d] = [[m[0], m[1]]]; save(); draw(); return; }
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
      let revT = null;
      pin = pinPicker($('#w-map'), { lat: start.lat, lng: start.lng, radiusKm: W.kind === 'worker' ? W.service_km : 0, onMove: (p) => {
        W.lat = p.lat; W.lng = p.lng; save();
        clearTimeout(revT); $('#w-addrl').textContent = 'Finding address…';
        revT = setTimeout(async () => { try { const r = await api(`/api/reverse?lat=${p.lat}&lng=${p.lng}`); $('#w-addrl').textContent = r.address || r.label || 'Pin placed'; if (r.city) W.city = r.city; if (!$('#w-addr').value && r.label) { $('#w-addr').value = r.label; W.address = r.label; } save(); } catch (e) { $('#w-addrl').textContent = 'Pin placed'; } }, 600);
      } });
      W.lat = W.lat ?? start.lat; W.lng = W.lng ?? start.lng;
      cleanup.push(() => dispose(pin.map));
      if (W.lat === here().lat && !W.editId && navigator.geolocation && !W.triedGps) { W.triedGps = true; locate(8000).then((p) => pin && pin.moveTo(p, 18)).catch(() => {}); }
      const km = $('#w-km'); if (km) km.oninput = () => { W.service_km = +km.value; $('#w-kmv').textContent = km.value + ' km'; pin.setRadius(W.service_km); save(); };
      $('#w-addr').addEventListener('input', () => { W.address = $('#w-addr').value; save(); });
      const q = $('#w-addrq'); const box = $('#w-addrs'); let t = null; let res = [];
      q.addEventListener('input', () => {
        clearTimeout(t); const v = q.value.trim(); if (v.length < 3) { box.hidden = true; return; }
        t = setTimeout(async () => {
          try { res = (await api(`/api/geocode?q=${encodeURIComponent(v)}&lat=${W.lat}&lng=${W.lng}`)).results; box.innerHTML = res.length ? res.map((r, i) => `<button data-g="${i}"><span class="ic">📍</span><span><b>${esc(r.label.split(',').slice(0, 2).join(','))}</b><small>${esc(r.label)}</small></span></button>`).join('') : '<p class="muted" style="padding:8px">Not found. Move the map by hand.</p>'; box.hidden = false; } catch (e) { box.hidden = true; }
        }, 450);
      });
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; const r = res[+b.dataset.g]; pin.moveTo(r, 17); box.hidden = true; q.value = ''; });
    }
    if (W.step === 4) $$('input[type=time]').forEach((i) => i.addEventListener('change', () => { collect(); save(); }));
    if (W.step === 5) {
      $('#w-file').onchange = async (e) => {
        const files = [...e.target.files].slice(0, 6 - W.photos.length); e.target.value = '';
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
      if (!normalizePhone(W.phone)) return 'Enter a valid phone number, for example 0300 1234567.';
      if (!W.sameWa && W.whatsapp && !normalizePhone(W.whatsapp)) return 'Enter a valid WhatsApp number or leave it empty.';
    }
    if (W.step === 3 && (W.lat == null || W.lng == null)) return 'Place the pin on the map.';
    if (W.step === 4 && W.hoursMode === 'custom' && !DAYS.some((d) => (W.hours[d] || []).length)) return 'Turn on at least one day, or choose "Open 24/7" or "Don\'t show hours".';
    return '';
  };
  const publish = async (btn) => {
    btn.disabled = true; btn.innerHTML = '<span class="spin" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span> Saving…';
    const body = {
      kind: W.kind, category: W.category, name: W.name, description: W.description, phone: W.phone, whatsapp: W.sameWa ? W.phone : (W.whatsapp || null),
      website: W.website || null, price_level: W.price_level, lat: W.lat, lng: W.lng, address: W.address, city: W.city || '', service_km: W.kind === 'worker' ? W.service_km : 0,
      hours: W.hoursMode === 'always' ? { always: true } : W.hoursMode === 'none' ? null : W.hours, photos: W.photos,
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
  if (!signedIn()) { authPage('Sign in to Qareeb', () => render()); return; }
  const u = session.user;
  view.innerHTML = `<div class="wrap" style="max-width:760px">
    <div class="me-head"><span class="avatar">${esc(u.name[0] || '?').toUpperCase()}</span><div style="flex:1;min-width:0"><h1 style="font-size:20px">${esc(u.name)}</h1><small class="muted">${esc(u.email)}</small></div><button class="btn sm" data-edit>Edit</button></div>
    <div class="section"><h2>My listings</h2><a href="#/add">+ Add</a></div>
    <div class="list mine" id="mine">${skeleton(2)}</div>
    <div class="box menu" style="margin-top:18px"><a href="#/saved">🔖 Saved places</a><a href="#/about">ℹ️ About Qareeb</a><a href="#/privacy">🔒 Privacy policy</a><a href="#/terms">📄 Terms of use</a><button data-out>↩ Sign out</button><button data-del style="color:var(--danger)">🗑 Delete my account</button></div></div>`;
  $('[data-out]').onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* signing out locally anyway */ } setSession(null, null); toast('Signed out'); render(); };
  $('[data-del]').onclick = () => sheet(`<h2>Delete your account?</h2><p class="muted">Your account, listings and reviews will be permanently deleted.</p><button class="btn wide" style="color:#fff;background:var(--danger);border:0" data-a="yes">Delete everything</button>`, {
    onAction: async (a) => { if (a !== 'yes') return; try { await api('/api/me', { method: 'DELETE' }); setSession(null, null); closeSheet(); toast('Account deleted'); location.hash = '#/'; } catch (e) { toast(e.message, 'bad'); } },
  });
  $('[data-edit]').onclick = () => {
    const el = sheet(`<h2>Your profile</h2><div class="field"><label for="p-n">Name</label><input class="inp" id="p-n" value="${esc(u.name)}" maxlength="40"></div><div class="field"><label for="p-p">Phone</label><input class="inp" id="p-p" type="tel" value="${esc(u.phone || '')}"></div><p class="err" id="p-e" hidden></p><button class="btn primary wide" data-a="save">Save</button>`, {
      onAction: async (a) => { if (a !== 'save') return; try { const r = await api('/api/me', { method: 'PATCH', body: { name: $('#p-n', el).value, phone: $('#p-p', el).value } }); setSession(session.token, r.user); closeSheet(); toast('Saved', 'ok'); viewMe(); } catch (e) { const x = $('#p-e', el); x.hidden = false; x.textContent = e.message; } },
    });
  };
  try {
    const { results } = await api('/api/businesses/mine');
    remember(results);
    $('#mine').innerHTML = results.length ? results.map((b) => `<div class="card"><a class="ph" href="#/p/${b.id}">${b.photos[0] ? `<img src="${esc(photoUrl(b.photos[0]))}" alt="">` : CAT[b.category]?.icon || '📍'}</a>
      <div class="bd"><a href="#/p/${b.id}"><h3>${esc(b.name)}</h3></a><div class="meta"><b>${esc(CAT[b.category]?.name || '')}</b><span class="${b.status === 'active' ? 'open' : 'closed'}">${b.status === 'active' ? '● Live' : b.status === 'paused' ? '● Paused' : '● Under review'}</span>${starText(b.rating, b.reviews)}</div>
      <div class="acts"><a href="#/edit/${b.id}">✏️ Edit</a>${b.status !== 'hidden' ? `<a href="#" data-toggle="${b.id}" data-st="${b.status}">${b.status === 'active' ? '⏸ Pause' : '▶ Go live'}</a>` : ''}<a href="#" data-rm="${b.id}" style="background:#fdecec;color:var(--danger)">🗑</a></div></div></div>`).join('')
      : `<div class="empty"><span class="big">🏪</span><b>No listings yet</b><p>Add your shop or service so people nearby can find you.</p><a class="btn primary" href="#/add">+ List your business</a></div>`;
    $('#mine').onclick = async (e) => {
      const tg = e.target.closest('[data-toggle]'); const rm = e.target.closest('[data-rm]');
      if (tg) { e.preventDefault(); try { await api('/api/businesses/' + tg.dataset.toggle, { method: 'PATCH', body: { status: tg.dataset.st === 'active' ? 'paused' : 'active' } }); viewMe(); } catch (ex) { toast(ex.message, 'bad'); } }
      if (rm) { e.preventDefault(); sheet('<h2>Delete this listing?</h2><p class="muted">This cannot be undone.</p><button class="btn wide" style="color:#fff;background:var(--danger);border:0" data-a="yes">Delete listing</button>', { onAction: async (a) => { if (a !== 'yes') return; try { await api('/api/businesses/' + rm.dataset.rm, { method: 'DELETE' }); closeSheet(); toast('Listing deleted'); viewMe(); } catch (ex) { toast(ex.message, 'bad'); } } }); }
    };
  } catch (e) { $('#mine').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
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
    about: `<h1>About Qareeb</h1><p>Qareeb (قریب, "near") helps you find anything around you: electricians, plumbers, mechanics, hotels, car washes, clinics, tutors and much more.</p><p>Shop owners and skilled workers can list themselves free with their exact location, phone and WhatsApp, so customers nearby can reach them directly.</p><p>Places marked <b>Map listing</b> come from <a href="https://www.openstreetmap.org" target="_blank" rel="noopener" style="color:var(--brand)">OpenStreetMap</a> contributors. Places marked <b>On Qareeb</b> were added by their owners.</p><p>Made by Resilience Technologies Labs, Islamabad.</p>`,
    privacy: `<h1>Privacy policy</h1><p>We keep only what is needed to run Qareeb.</p><h2>What we store</h2><ul><li>Your account: name, email, an encrypted password and optional phone number.</li><li>Listings you publish: the details, location and photos you add are public.</li><li>Reviews you write are public with your name.</li></ul><h2>Your location</h2><p>Your location is used on your device to show nearby places. It is sent to our server only to search nearby and is not stored with your account.</p><h2>Your choices</h2><p>You can edit or delete your listings anytime, and delete your account (and everything in it) from the Account page.</p><h2>Contact</h2><p>Email us at shahnawaz@sustainablesolution360.com.</p>`,
    terms: `<h1>Terms of use</h1><ul><li>List only real businesses or services that you own or are allowed to represent.</li><li>Keep details true: name, phone, location and hours.</li><li>No offensive, misleading or illegal listings or reviews. We remove listings that are reported and found to break these rules.</li><li>Deals happen directly between customers and businesses. Check prices and quality before you hire or buy.</li></ul>`,
  };
  view.innerHTML = `<div class="wrap page" style="max-width:720px"><div class="pagehead"><button class="back" data-back aria-label="Back">${ICON.back}</button><h1></h1></div>${P[which]}</div>`;
  $('[data-back]').onclick = goBack;
}

// ---------------- router ----------------
function render() {
  cleanup.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); cleanup = [];
  view.onclick = null;
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?'); const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  const nav = parts[0] === 'map' ? 'map' : parts[0] === 'saved' ? 'saved' : parts[0] === 'me' ? 'me' : parts[0] === 'add' || parts[0] === 'edit' ? 'add' : !parts[0] ? 'home' : '';
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === nav));
  window.scrollTo(0, 0);
  try {
    if (!parts[0]) viewHome();
    else if (parts[0] === 'c') viewResults({ cat: parts[1] });
    else if (parts[0] === 's') viewResults({ q: decodeURIComponent(parts.slice(1).join('/')) });
    else if (parts[0] === 'map') viewMap();
    else if (parts[0] === 'p') viewDetail(parts[1]);
    else if (parts[0] === 'o') viewPlace(parts.slice(1).join('/'));
    else if (parts[0] === 'add') viewAdd(null, params.get('claim'));
    else if (parts[0] === 'edit') viewAdd(parts[1]);
    else if (parts[0] === 'me') viewMe();
    else if (parts[0] === 'saved') viewSaved();
    else if (['about', 'privacy', 'terms'].includes(parts[0])) viewPage(parts[0]);
    else location.hash = '#/';
  } catch (e) { console.error(e); view.innerHTML = `<div class="wrap"><div class="empty"><b>Something went wrong</b><p>${esc(e.message)}</p><a class="btn" href="#/">Home</a></div></div>`; }
  document.title = 'Qareeb: find anything near you';
}

window.addEventListener('hashchange', () => { navCount++; render(); });
$('#locbtn').onclick = () => locationSheet(false);
updateLocLabel();
if (!API) console.warn('QR_API not set: build with API_URL to connect to the server.');
window.QR = { CATEGORIES, loc, setLoc, render, items, session, api, ApiError };
render();
if (!hasLoc()) {
  if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') useGps().then(render).catch(() => locationSheet(true)); else locationSheet(true); }).catch(() => locationSheet(true));
  else locationSheet(true);
} else if (loc.auto) useGps().then(() => { /* refreshed silently */ }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|usercontent/.test(location.host)) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
