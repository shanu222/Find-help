// Find Help API server (Railway): accounts, listings, nearby search, reviews, reports, photos, map data.
import http from 'node:http';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config, checkConfig, originAllowed, r2Enabled } from './config.js';
import * as db from './db.js';
import { putImage, getFile, ownPhotoUrl } from './storage.js';
import { nearbyPlaces, geocode, reverse } from './osm.js';
import { CAT, DAYS, hasBadWords, distanceKm, validTimeZone } from '../shared/categories.js';
import { isCountry } from '../shared/countries.js';
import { normalizePhone } from '../shared/phone.js';

const scrypt = promisify(crypto.scrypt);
const q = (...a) => db.pool.query(...a);

// ---------------- helpers ----------------
const limits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); const e = limits.get(key);
  if (!e || now - e.t > windowMs) { limits.set(key, { t: now, n: 1 }); return false; }
  return ++e.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of limits) if (now - v.t > 3600000) limits.delete(k); }, 600000).unref();
const ipOf = (req) => (config.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';

class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const bad = (msg, code = 'bad_request') => new HttpError(400, code, msg);

function json(res, status, body, extra = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(JSON.stringify(body));
}
function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'too_large', 'That file is too large.')); req.resume(); return; } chunks.push(c); });
    req.on('end', () => { if (size <= limit) resolve(Buffer.concat(chunks)); });
    req.on('error', reject);
  });
}
async function readJson(req, limit = 16384) {
  const b = await readRaw(req, limit);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { throw bad('Invalid request.'); }
}

// ---------------- auth ----------------
const hashToken = (t) => crypto.createHash('sha256').update(config.tokenPepper + ':' + t).digest('hex');
async function hashPassword(pw) { const salt = crypto.randomBytes(16); const k = await scrypt(pw, salt, 64); return `s1$${salt.toString('base64')}$${k.toString('base64')}`; }
async function checkPassword(pw, stored) {
  const [v, s, k] = String(stored).split('$'); if (v !== 's1') return false;
  const got = await scrypt(pw, Buffer.from(s, 'base64'), 64); const want = Buffer.from(k, 'base64');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
async function newSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q('INSERT INTO sessions (token_hash, user_id) VALUES ($1,$2)', [hashToken(token), userId]);
  return token;
}
async function currentUser(req) {
  const h = req.headers.authorization || ''; const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token || token.length > 100) return null;
  const { rows } = await q('UPDATE sessions SET last_used = now() WHERE token_hash = $1 RETURNING user_id', [hashToken(token)]);
  if (!rows[0]) return null;
  const u = await q('SELECT * FROM users WHERE id = $1', [rows[0].user_id]);
  return u.rows[0] || null;
}
const publicUser = (u) => ({ id: String(u.id), name: u.name, email: u.email, phone: u.phone || null, country: u.country || '' });
const countryOf = (v) => (isCountry(v) ? String(v).toUpperCase() : '');
const cleanEmail = (e) => { const s = String(e || '').trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(s) ? s : null; };
const cleanText = (t, max) => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);

// ---------------- listings ----------------
function validHours(h) {
  if (h == null) return null;
  if (typeof h !== 'object') throw bad('Opening hours are not valid.');
  if (h.always) return { always: true };
  const out = {}; const tm = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const d of DAYS) {
    const v = h[d]; if (!Array.isArray(v)) { out[d] = []; continue; }
    out[d] = v.slice(0, 3).filter((r) => Array.isArray(r) && tm.test(r[0]) && tm.test(r[1])).map((r) => [r[0], r[1]]);
  }
  return out;
}

function validateListing(b, partial = false, current = null) {
  const out = {};
  if (b.country !== undefined) out.country = countryOf(b.country);
  const cc = out.country ?? current?.country ?? '';
  if (b.tz !== undefined) out.tz = b.tz && validTimeZone(b.tz) ? String(b.tz) : null;
  const need = (k) => !partial || b[k] !== undefined;
  if (need('kind')) { if (!['shop', 'worker'].includes(b.kind)) throw bad('Choose whether this is a shop or a person who offers a service.'); out.kind = b.kind; }
  if (need('category')) { if (!CAT[b.category]) throw bad('Choose a category.'); out.category = b.category; }
  if (need('name')) {
    const n = cleanText(b.name, 60); if (n.length < 2) throw bad('Enter the business or your name (at least 2 letters).');
    if (hasBadWords(n)) throw bad('Please use a respectful name.'); out.name = n;
  }
  if (b.description !== undefined) { const d = cleanText(b.description, 600); if (hasBadWords(d)) throw bad('Please keep the description respectful.'); out.description = d; }
  if (need('phone')) { const p = normalizePhone(b.phone, cc); if (!p) throw bad('Enter a valid phone number for this country, or start it with + and the country code.'); out.phone = p; }
  if (b.whatsapp !== undefined) { if (!b.whatsapp) out.whatsapp = null; else { const w = normalizePhone(b.whatsapp, cc); if (!w) throw bad('Enter a valid WhatsApp number.'); out.whatsapp = w; } }
  if (b.website !== undefined) {
    if (!b.website) out.website = null;
    else { let u; try { u = new URL(String(b.website).trim()); } catch { throw bad('Enter a full website address starting with https://'); } if (!/^https?:$/.test(u.protocol)) throw bad('Website must start with https://'); out.website = u.href.slice(0, 200); }
  }
  if (b.address !== undefined) out.address = cleanText(b.address, 160);
  if (b.city !== undefined) out.city = cleanText(b.city, 60);
  if (need('lat') || need('lng')) {
    const lat = Number(b.lat); const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) throw bad('Place the pin on the map where your business is.');
    out.lat = lat; out.lng = lng;
  }
  if (b.service_km !== undefined) out.service_km = Math.max(0, Math.min(50, Number(b.service_km) || 0));
  if (b.hours !== undefined) out.hours = validHours(b.hours);
  if (b.price_level !== undefined) out.price_level = Math.max(0, Math.min(3, b.price_level | 0));
  if (b.photos !== undefined) {
    if (!Array.isArray(b.photos) || b.photos.length > 6) throw bad('You can add up to 6 photos.');
    if (!b.photos.every(ownPhotoUrl)) throw bad('Upload photos from the app.');
    out.photos = b.photos;
  }
  return out;
}

function listingView(r, me) {
  return {
    id: String(r.id), source: 'findhelp', country: r.country || '', tz: r.tz || null, kind: r.kind, category: r.category, name: r.name, description: r.description,
    phone: r.phone, whatsapp: r.whatsapp, website: r.website, address: r.address, city: r.city, lat: r.lat, lng: r.lng,
    service_km: r.service_km, hours: r.hours, price_level: r.price_level, photos: r.photos,
    rating: r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null, reviews: r.rating_count,
    status: r.status, mine: !!me && String(me.id) === String(r.owner_id), created_at: r.created_at,
    distance: r.distance != null ? Math.round(r.distance * 100) / 100 : undefined,
  };
}

const langOf = (url) => { const l = String(url.searchParams.get('lang') || '').toLowerCase().slice(0, 2); return /^[a-z]{2}$/.test(l) ? l : 'en'; };

function coords(url) {
  const lat = Number(url.searchParams.get('lat')); const lng = Number(url.searchParams.get('lng'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad('Location missing.');
  return { lat, lng };
}

// ---------------- routes ----------------
async function route(req, res, url) {
  const p = url.pathname; const m = req.method; const ip = ipOf(req);

  if (p === '/' || p === '/api/health') {
    let ok = false; try { await q('SELECT 1'); ok = true; } catch { /* reported */ }
    return json(res, ok ? 200 : 503, { ok, service: 'find-help', db: ok, storage: r2Enabled() ? 'cloudflare-r2' : 'database' });
  }

  if (p.startsWith('/api/files/') && m === 'GET') {
    const f = await getFile(p.slice('/api/files/'.length));
    if (!f) return json(res, 404, { error: 'not_found', message: 'Not found' });
    res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    return res.end(f.bytes);
  }

  if (!p.startsWith('/api/')) throw new HttpError(404, 'not_found', 'Not found');
  if (limited('api:' + ip, 900, 60000)) throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a moment.');
  const me = await currentUser(req);
  const requireUser = () => { if (!me) throw new HttpError(401, 'unauthorized', 'Please sign in first.'); return me; };

  // --- accounts ---
  if (p === '/api/auth/register' && m === 'POST') {
    if (limited('reg:' + ip, 20, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many sign-ups from this network. Try again later.');
    const b = await readJson(req);
    const name = cleanText(b.name, 40); const email = cleanEmail(b.email); const pw = String(b.password || '');
    if (name.length < 2) throw bad('Enter your name.');
    if (hasBadWords(name)) throw bad('Please use a respectful name.');
    if (!email) throw bad('Enter a valid email address.');
    if (pw.length < 8 || pw.length > 128) throw bad('Use a password with at least 8 characters.');
    const country = countryOf(b.country);
    const phone = b.phone ? normalizePhone(b.phone, country) : null;
    if (b.phone && !phone) throw bad('Enter a valid phone number, or leave it empty.');
    try {
      const { rows } = await q('INSERT INTO users (email, pass_hash, name, phone, country) VALUES ($1,$2,$3,$4,$5) RETURNING *', [email, await hashPassword(pw), name, phone, country]);
      return json(res, 201, { token: await newSession(rows[0].id), user: publicUser(rows[0]) });
    } catch (e) { if (e.code === '23505') throw new HttpError(409, 'email_taken', 'An account with this email already exists. Sign in instead.'); throw e; }
  }
  if (p === '/api/auth/login' && m === 'POST') {
    const b = await readJson(req); const email = cleanEmail(b.email);
    if (limited('login:' + ip, 30, 900000) || (email && limited('login:' + email, 10, 900000))) throw new HttpError(429, 'rate_limited', 'Too many sign-in attempts. Wait 15 minutes and try again.');
    const { rows } = email ? await q('SELECT * FROM users WHERE email = $1', [email]) : { rows: [] };
    if (!rows[0] || !(await checkPassword(String(b.password || ''), rows[0].pass_hash))) throw new HttpError(401, 'bad_login', 'Email or password is not correct.');
    return json(res, 200, { token: await newSession(rows[0].id), user: publicUser(rows[0]) });
  }
  if (p === '/api/auth/logout' && m === 'POST') {
    const h = req.headers.authorization || ''; if (h.startsWith('Bearer ')) await q('DELETE FROM sessions WHERE token_hash = $1', [hashToken(h.slice(7))]);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/me' && m === 'GET') return json(res, 200, { user: publicUser(requireUser()) });
  if (p === '/api/me' && m === 'PATCH') {
    const u = requireUser(); const b = await readJson(req);
    const name = b.name !== undefined ? cleanText(b.name, 40) : u.name; if (name.length < 2 || hasBadWords(name)) throw bad('Enter a respectful name.');
    const country = b.country !== undefined ? countryOf(b.country) : u.country || '';
    const phone = b.phone !== undefined ? (b.phone ? normalizePhone(b.phone, country) : null) : u.phone; if (b.phone && !phone) throw bad('Enter a valid phone number.');
    const { rows } = await q('UPDATE users SET name=$2, phone=$3, country=$4 WHERE id=$1 RETURNING *', [u.id, name, phone, country]);
    return json(res, 200, { user: publicUser(rows[0]) });
  }
  if (p === '/api/me' && m === 'DELETE') {
    const u = requireUser(); await q('DELETE FROM users WHERE id = $1', [u.id]);
    return json(res, 200, { ok: true });
  }

  // --- photos ---
  if (p === '/api/uploads' && m === 'POST') {
    const u = requireUser();
    if (limited('up:' + u.id, 60, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many uploads. Try again later.');
    const buf = await readRaw(req, 3 * 1024 * 1024);
    if (buf.length < 100) throw bad('That photo is empty.');
    return json(res, 201, { url: await putImage(buf, u.id) });
  }

  // --- search ---
  if (p === '/api/nearby' && m === 'GET') {
    const { lat, lng } = coords(url);
    const radius = Math.min(50, Math.max(0.5, Number(url.searchParams.get('radius')) || 10));
    const cat = url.searchParams.get('cat'); const text = cleanText(url.searchParams.get('q') || '', 60).toLowerCase();
    const reach = Math.max(radius, 50); // workers can travel to you, so look a bit wider
    const dLat = reach / 111; const dLng = reach / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
    const params = [lat, lng, lat - dLat, lat + dLat, lng - dLng, lng + dLng, radius];
    let where = "status = 'active' AND lat BETWEEN $3 AND $4 AND lng BETWEEN $5 AND $6";
    if (cat) { if (!CAT[cat]) throw bad('Unknown category.'); params.push(cat); where += ` AND category = $${params.length}`; }
    if (text) { params.push('%' + text.replace(/[%_\\]/g, '\\$&') + '%'); where += ` AND (lower(name) LIKE $${params.length} OR lower(description) LIKE $${params.length} OR lower(address) LIKE $${params.length})`; }
    const sql = `SELECT * FROM (SELECT b.*, 2 * 6371 * asin(least(1, sqrt(power(sin(radians(lat - $1) / 2), 2) + cos(radians($1)) * cos(radians(lat)) * power(sin(radians(lng - $2) / 2), 2)))) AS distance FROM businesses b WHERE ${where}) x
      WHERE distance <= $7 OR (kind = 'worker' AND distance <= service_km) ORDER BY distance LIMIT 120`;
    const { rows } = await q(sql, params);
    return json(res, 200, { results: rows.map((r) => listingView(r, me)) });
  }
  if (p === '/api/places' && m === 'GET') {
    const { lat, lng } = coords(url);
    const cat = url.searchParams.get('cat') || null; if (cat && !CAT[cat]) throw bad('Unknown category.');
    const radius = Number(url.searchParams.get('radius')) || (cat ? 5 : 1.5);
    const list = await nearbyPlaces(lat, lng, cat, radius);
    const results = list.map((x) => ({ ...x, distance: Math.round(distanceKm({ lat, lng }, x) * 100) / 100 })).filter((x) => x.distance <= Math.max(radius, 0.5) * 1.6).sort((a, b) => a.distance - b.distance).slice(0, 120);
    return json(res, 200, { results }, { 'Cache-Control': 'public, max-age=600' });
  }
  if (p === '/api/geocode' && m === 'GET') {
    if (limited('geo:' + ip, 120, 60000)) throw new HttpError(429, 'rate_limited', 'Too many searches. Wait a moment.');
    const near = url.searchParams.get('lat') ? coords(url) : null;
    return json(res, 200, { results: await geocode(url.searchParams.get('q') || '', near, langOf(url)) });
  }
  if (p === '/api/reverse' && m === 'GET') {
    if (limited('geo:' + ip, 120, 60000)) return json(res, 200, { label: '', address: '', city: '', country: '' });
    const { lat, lng } = coords(url); return json(res, 200, await reverse(lat, lng, langOf(url)));
  }

  // --- listings ---
  if (p === '/api/businesses' && m === 'POST') {
    const u = requireUser();
    if (limited('biz:' + u.id, 15, 86400000)) throw new HttpError(429, 'rate_limited', 'You have added a lot of listings today. Try again tomorrow.');
    const { rows: cnt } = await q('SELECT count(*)::int AS n FROM businesses WHERE owner_id = $1', [u.id]);
    if (cnt[0].n >= 20) throw bad('You can have up to 20 listings. Remove an old one to add another.');
    const v = validateListing(await readJson(req, 32768));
    if (v.kind === 'worker' && !v.service_km) v.service_km = 10;
    const cols = Object.keys(v); const vals = cols.map((k) => (k === 'hours' ? JSON.stringify(v[k]) : v[k]));
    const { rows } = await q(`INSERT INTO businesses (owner_id, ${cols.join(',')}) VALUES ($1, ${cols.map((_, i) => '$' + (i + 2)).join(',')}) RETURNING *`, [u.id, ...vals]);
    return json(res, 201, { business: listingView(rows[0], u) });
  }
  if (p === '/api/businesses/mine' && m === 'GET') {
    const u = requireUser(); const { rows } = await q('SELECT * FROM businesses WHERE owner_id = $1 ORDER BY created_at DESC', [u.id]);
    return json(res, 200, { results: rows.map((r) => listingView(r, u)) });
  }
  const bm = p.match(/^\/api\/businesses\/(\d+)(\/reviews|\/report)?$/);
  if (bm) {
    const id = bm[1]; const sub = bm[2];
    const { rows } = await q('SELECT * FROM businesses WHERE id = $1', [id]);
    const biz = rows[0];
    const mine = biz && me && String(biz.owner_id) === String(me.id);
    if (!biz || (biz.status !== 'active' && !mine)) throw new HttpError(404, 'not_found', 'This listing is no longer available.');
    if (!sub && m === 'GET') {
      if (!mine && !limited(`view:${id}:${ip}`, 1, 3600000)) q('UPDATE businesses SET views = views + 1 WHERE id = $1', [id]).catch(() => {});
      const rv = await q('SELECT r.rating, r.text, r.created_at, u.name, (r.user_id = $2) AS mine FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.business_id = $1 ORDER BY r.created_at DESC LIMIT 30', [id, me ? me.id : 0]);
      const view = listingView(biz, me); if (mine) view.views = biz.views;
      return json(res, 200, { business: view, reviews: rv.rows });
    }
    if (!sub && m === 'PATCH') {
      if (!mine) throw new HttpError(403, 'forbidden', 'Only the owner can edit this listing.');
      const b = await readJson(req, 32768);
      const v = validateListing(b, true, biz);
      if (b.status !== undefined) { if (!['active', 'paused'].includes(b.status) || biz.status === 'hidden') throw bad('This listing is under review.'); v.status = b.status; }
      const cols = Object.keys(v); if (!cols.length) return json(res, 200, { business: listingView(biz, me) });
      const vals = cols.map((k) => (k === 'hours' ? JSON.stringify(v[k]) : v[k]));
      const r2 = await q(`UPDATE businesses SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...vals]);
      return json(res, 200, { business: listingView(r2.rows[0], me) });
    }
    if (!sub && m === 'DELETE') {
      if (!mine) throw new HttpError(403, 'forbidden', 'Only the owner can delete this listing.');
      await q('DELETE FROM businesses WHERE id = $1', [id]); return json(res, 200, { ok: true });
    }
    if (sub === '/reviews' && m === 'POST') {
      const u = requireUser();
      if (mine) throw bad('You cannot review your own listing.');
      if (limited('rev:' + u.id, 20, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many reviews. Try again later.');
      const b = await readJson(req); const rating = b.rating | 0; const text = cleanText(b.text, 500);
      if (rating < 1 || rating > 5) throw bad('Choose 1 to 5 stars.');
      if (hasBadWords(text)) throw bad('Please keep your review respectful.');
      const c = await db.pool.connect();
      try {
        await c.query('BEGIN');
        const old = await c.query('SELECT rating FROM reviews WHERE business_id=$1 AND user_id=$2 FOR UPDATE', [id, u.id]);
        if (old.rows[0]) {
          await c.query('UPDATE reviews SET rating=$3, text=$4, created_at=now() WHERE business_id=$1 AND user_id=$2', [id, u.id, rating, text]);
          await c.query('UPDATE businesses SET rating_sum = rating_sum + $2 WHERE id=$1', [id, rating - old.rows[0].rating]);
        } else {
          await c.query('INSERT INTO reviews (business_id, user_id, rating, text) VALUES ($1,$2,$3,$4)', [id, u.id, rating, text]);
          await c.query('UPDATE businesses SET rating_sum = rating_sum + $2, rating_count = rating_count + 1 WHERE id=$1', [id, rating]);
        }
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
      const fresh = (await q('SELECT * FROM businesses WHERE id=$1', [id])).rows[0];
      return json(res, 200, { business: listingView(fresh, u) });
    }
    if (sub === '/report' && m === 'POST') {
      if (limited('rep:' + ip, 10, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many reports. Try again later.');
      const b = await readJson(req); const reason = cleanText(b.reason, 200);
      if (reason.length < 3) throw bad('Tell us what is wrong with this listing.');
      const reporter = me ? 'u' + me.id : 'ip' + crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
      const r = await q('INSERT INTO reports (business_id, reporter, reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id', [id, reporter, reason]);
      if (r.rows[0]) await q("UPDATE businesses SET reports = reports + 1, status = CASE WHEN reports + 1 >= 5 THEN 'hidden' ELSE status END WHERE id = $1", [id]);
      return json(res, 200, { ok: true });
    }
  }

  // --- moderation (send header X-Admin-Key) ---
  if (p.startsWith('/api/admin/')) {
    const key = String(req.headers['x-admin-key'] || '');
    if (!config.adminKey || key.length !== config.adminKey.length || !crypto.timingSafeEqual(Buffer.from(key), Buffer.from(config.adminKey))) throw new HttpError(403, 'forbidden', 'Admin key required.');
    if (p === '/api/admin/reports' && m === 'GET') {
      const { rows } = await q("SELECT b.id, b.name, b.category, b.status, b.reports, b.phone, json_agg(json_build_object('reason', r.reason, 'at', r.created_at) ORDER BY r.created_at DESC) AS items FROM businesses b JOIN reports r ON r.business_id = b.id GROUP BY b.id ORDER BY b.reports DESC LIMIT 100");
      return json(res, 200, { results: rows });
    }
    const am = p.match(/^\/api\/admin\/businesses\/(\d+)$/);
    if (am && m === 'POST') {
      const b = await readJson(req); if (!['active', 'paused', 'hidden'].includes(b.status)) throw bad('status must be active, paused or hidden');
      await q('UPDATE businesses SET status=$2, reports = CASE WHEN $2 = \'active\' THEN 0 ELSE reports END WHERE id=$1', [am[1], b.status]);
      if (b.status === 'active') await q('DELETE FROM reports WHERE business_id=$1', [am[1]]);
      return json(res, 200, { ok: true });
    }
  }
  throw new HttpError(404, 'not_found', 'Not found');
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && originAllowed(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS'); res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if (origin && !originAllowed(origin) && req.method !== 'GET') return json(res, 403, { error: 'origin', message: 'This site is not allowed to use the API.' });
    try { await route(req, res, new URL(req.url, 'http://x')); } catch (e) {
      if (e instanceof HttpError || (e.status >= 400 && e.status < 500)) { if (e.status === 413) res.setHeader('Connection', 'close'); return json(res, e.status, { error: e.code || 'bad_request', message: e.message }); }
      console.error('server error', e); return json(res, 500, { error: 'server_error', message: 'Something went wrong on our side. Please try again.' });
    }
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  checkConfig(); db.connect(); await db.migrate();
  const server = createServer();
  server.listen(config.port, () => console.log(`Find Help API on :${config.port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
