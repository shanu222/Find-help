// Public places from OpenStreetMap (Overpass) and address search (Nominatim), cached in PostgreSQL
// so the app shows nearby businesses from day one without hammering the free public services.
import { config } from './config.js';
import { pool } from './db.js';
import * as cats from '../shared/categories.js';
const { CATEGORIES, CAT } = cats;

const UA = `Nearby/1.0 (worldwide local business finder; ${config.contactEmail})`;
const TAG_TO_CAT = new Map(); let tagVersion = -1;
function tagMap() {
  if (tagVersion !== cats.categoryVersion) { TAG_TO_CAT.clear(); for (const c of CATEGORIES) for (const t of c.osm) if (!TAG_TO_CAT.has(t)) TAG_TO_CAT.set(t, c.id); tagVersion = cats.categoryVersion; }
  return TAG_TO_CAT;
}

async function cached(key, maxAgeDays, fetcher) {
  const { rows } = await pool.query("SELECT data FROM map_cache WHERE key = $1 AND fetched_at > now() - ($2 || ' days')::interval", [key, String(maxAgeDays)]);
  if (rows[0]) return rows[0].data;
  const data = await fetcher();
  if (data) {
    // an empty answer is kept for about an hour only, so a quiet moment on the map service never sticks for days
    const empty = Array.isArray(data) && data.length === 0;
    await pool.query(`INSERT INTO map_cache (key, data, fetched_at) VALUES ($1,$2, ${empty ? "now() - ($3 || ' days')::interval + interval '1 hour'" : 'now()'}) ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = EXCLUDED.fetched_at`, empty ? [key, JSON.stringify(data), String(maxAgeDays)] : [key, JSON.stringify(data)]);
  }
  return data;
}

async function fetchJson(url, opts = {}, ms = 25000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  if (opts.signal) { if (opts.signal.aborted) ctl.abort(); else opts.signal.addEventListener('abort', () => ctl.abort(), { once: true }); }
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) } });
    if (!r.ok) throw new Error('upstream ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

function catOf(tags) {
  for (const [k, v] of Object.entries(tags)) {
    const m = tagMap(); if (m.has(`${k}=${v}`)) return m.get(`${k}=${v}`);
  }
  return null;
}

function addressOf(t) {
  const parts = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'] || t['addr:neighbourhood'], t['addr:city']].filter(Boolean);
  return parts.join(', ') || t['addr:full'] || '';
}

function placeFromElement(e, cat = null) {
  const t = e.tags || {};
  const name = t.name || t['name:en'];
  if (!name) return null;
  const lat = e.lat ?? e.center?.lat; const lng = e.lon ?? e.center?.lon;
  if (lat == null || lng == null) return null;
  // a place found for a category belongs to that category (some map tags fit several)
  const fits = cat && CAT[cat] && CAT[cat].osm.some((tag) => { const [k, v] = tag.split('='); return v === '*' ? t[k] != null : t[k] === v; });
  if (cat && !fits) return null;
  const category = cat || catOf(t);
  if (!category) return null;
  return {
    id: `osm:${e.type[0]}${e.id}`, source: 'osm', name: String(name).slice(0, 80), nameEn: t['name:en'] && t['name:en'] !== name ? String(t['name:en']).slice(0, 80) : undefined, category, lat, lng,
    phone: t.phone || t['contact:phone'] || null, whatsapp: t['contact:whatsapp'] || null,
    website: t.website || t['contact:website'] || null, address: addressOf(t), hoursText: t.opening_hours || null,
  };
}

// Shared limit on calls to the free Overpass service (results are cached, so this rarely waits).
let inFlight = 0; const waiting = [];
async function overpassSlot(fn) {
  if (inFlight >= 2) { if (waiting.length > 30) throw new Error('busy'); await new Promise((r) => waiting.push(r)); }
  inFlight++;
  try { return await fn(); } finally { inFlight--; const next = waiting.shift(); if (next) next(); }
}

// Several public Overpass servers. The last one that answered is asked first; if it fails, the next is
// asked straight away, and if it is merely slow, the next is asked too after a few seconds (first good answer wins).
const OVERPASS = String(config.overpassUrl).split(',').map((u) => u.trim()).filter(Boolean);
let preferred = 0;
function overpass(body) {
  const order = OVERPASS.map((_, i) => (preferred + i) % OVERPASS.length);
  return new Promise((resolve, reject) => {
    let next = 0; let pending = 0; let done = false; let last = null; const ctls = [];
    const finishIfAllFailed = () => { if (!done && pending === 0 && next >= order.length) { done = true; reject(last || new Error('no overpass server')); } };
    const start = () => {
      if (done || next >= order.length) return finishIfAllFailed();
      const n = order[next++]; pending++;
      const ctl = new AbortController(); ctls.push(ctl);
      let spawned = false; const spawn = () => { if (!spawned) { spawned = true; start(); } };
      const hedge = setTimeout(spawn, config.overpassHedgeMs);
      fetchJson(OVERPASS[n], { method: 'POST', signal: ctl.signal, body: 'data=' + encodeURIComponent(body), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 45000)
        .then((j) => {
          // a busy server can answer "200 OK" with no places and an error remark: treat that as a failure
          if (j.remark && /error|timeout|timed out|out of memory|too busy/i.test(j.remark)) throw new Error('overpass remark: ' + j.remark.slice(0, 120));
          if (done) return;
          done = true; preferred = n; for (const c of ctls) if (c !== ctl) c.abort(); resolve(j);
        })
        .catch((e) => { last = e; if (!done) console.warn(`overpass ${OVERPASS[n]} failed: ${e.message}`); })
        .finally(() => { clearTimeout(hedge); pending--; if (!done) { if (!spawned && next < order.length) spawn(); else finishIfAllFailed(); } });
    };
    start();
  });
}

/** Nearby public places for one category (or a broad "everything" query when cat is null). */
export async function nearbyPlaces(lat, lng, cat, radiusKm) {
  const r = Math.round(Math.min(Math.max(radiusKm, 0.5), cat ? 8 : 2) * 1000);
  // round the location (~1.1 km grid) so nearby users share the cache
  const gl = Math.round(lat * 100) / 100; const gg = Math.round(lng * 100) / 100;
  const key = `osm:v3:${cat || 'all'}:${gl}:${gg}:${r}`;
  const dLat = r / 111320; const dLng = r / (111320 * Math.cos((gl * Math.PI) / 180));
  const bb = `${(gl - dLat).toFixed(5)},${(gg - dLng).toFixed(5)},${(gl + dLat).toFixed(5)},${(gg + dLng).toFixed(5)}`;
  try {
    return await cached(key, config.osmCacheDays, async () => {
      let body;
      if (cat) {
        const c = CAT[cat]; if (!c || !c.osm.length) return [];
        const sel = c.osm.map((t) => { const [k, v] = t.split('='); const f = v === '*' ? `["${k}"]` : `["${k}"="${v}"]`; return `nwr${f}["name"](${bb});`; }).join('');
        body = `[out:json][timeout:40];(${sel});out center tags 300;`;
      } else {
        body = `[out:json][timeout:40];(nwr["amenity"]["name"](${bb});nwr["shop"]["name"](${bb});nwr["craft"]["name"](${bb});nwr["office"]["name"](${bb});nwr["healthcare"]["name"](${bb});nwr["tourism"]["name"](${bb});nwr["leisure"~"fitness_centre|sports_centre|park|playground|spa|water_park"]["name"](${bb}););out center tags 400;`;
      }
      const j = await overpassSlot(() => overpass(body));
      const seen = new Set(); const out = [];
      for (const e of j.elements || []) {
        const p = placeFromElement(e, cat);
        if (p && !seen.has(p.id) && cats.distanceKm({ lat: gl, lng: gg }, p) * 1000 <= r + 300) { seen.add(p.id); out.push(p); }
      }
      return out;
    });
  } catch (e) {
    console.warn('overpass unavailable:', e.message);
    const out = []; out.failed = true; return out;
  }
}

// Nominatim allows about 1 request per second: queue our calls.
let chain = Promise.resolve(); let last = 0;
function throttle(fn) {
  const run = chain.then(async () => { const wait = Math.max(0, last + 1100 - Date.now()); if (wait) await new Promise((r) => setTimeout(r, wait)); last = Date.now(); return fn(); });
  chain = run.catch(() => {});
  return run;
}

export async function geocode(q, near, lang = 'en') {
  const query = String(q).trim().slice(0, 120);
  if (query.length < 3) return [];
  const key = `geo:v2:${lang}:${query.toLowerCase()}:${near ? `${Math.round(near.lat * 10) / 10},${Math.round(near.lng * 10) / 10}` : ''}`;
  try {
    return await cached(key, 30, () => throttle(async () => {
      const p = new URLSearchParams({ q: query, format: 'jsonv2', limit: '6', addressdetails: '1', 'accept-language': lang });
      if (near) { const d = 1.2; p.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`); }
      const j = await fetchJson(`${config.nominatimUrl}/search?${p}`, {}, 12000);
      return j.map((x) => ({ label: x.display_name, lat: +x.lat, lng: +x.lon, city: x.address?.city || x.address?.town || x.address?.village || x.address?.county || '', country: String(x.address?.country_code || '').toUpperCase() }));
    }));
  } catch (e) { console.warn('geocode unavailable:', e.message); return []; }
}

export async function reverse(lat, lng, lang = 'en') {
  const key = `rev:v2:${lang}:${Math.round(lat * 1000) / 1000}:${Math.round(lng * 1000) / 1000}`;
  try {
    return await cached(key, 60, () => throttle(async () => {
      const p = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', zoom: '17', addressdetails: '1', 'accept-language': lang });
      const x = await fetchJson(`${config.nominatimUrl}/reverse?${p}`, {}, 12000);
      const a = x.address || {};
      const area = a.suburb || a.neighbourhood || a.quarter || a.residential || a.road || '';
      const city = a.city || a.town || a.village || a.county || '';
      return { label: [area, city].filter(Boolean).join(', ') || x.display_name || '', address: x.display_name || '', city, country: String(a.country_code || '').toUpperCase() };
    }));
  } catch (e) { console.warn('reverse geocode unavailable:', e.message); return { label: '', address: '', city: '', country: '' }; }
}
