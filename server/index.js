// Nearby API server (Railway): accounts, listings, nearby search, reviews, reports, photos, map data.
import http from 'node:http';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config, checkConfig, originAllowed, r2Enabled } from './config.js';
import * as db from './db.js';
import { putImage, getFile, ownPhotoUrl, sniff } from './storage.js';
import { nearbyPlaces, geocode, reverse } from './osm.js';
import { CAT, DAYS, hasBadWords, distanceKm, validTimeZone } from '../shared/categories.js';
import { isCountry } from '../shared/countries.js';
import { normalizePhone } from '../shared/phone.js';
import { publicSettings, DEFAULT_SETTINGS } from '../shared/settings.js';
import { getSettings, saveSettings, resetSettings, encrypt } from './store.js';
import { PROVIDERS, callAI, callOne, aiAvailable, parseJson } from './ai.js';
import { CATEGORIES } from '../shared/categories.js';
import { sendMail, codeEmail, mailEnabled } from './mail.js';
import { verifyFirebaseToken, verifyGoogleIdToken } from './firebase.js';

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
  return u.rows[0] && !u.rows[0].banned ? u.rows[0] : null;
}
const publicUser = (u) => ({ id: String(u.id), name: u.name, email: u.email, phone: u.phone || null, country: u.country || '', role: u.role === 'admin' ? 'admin' : 'user', emailVerified: !!u.email_verified, google: !!u.google_uid, hasPassword: !!u.pass_hash, avatar: u.avatar || null });

/** Creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD on first start (or promotes that account). */
export async function ensureAdmin() {
  if (!config.adminEmail) return;
  const { rows } = await q('SELECT id, role FROM users WHERE email = $1', [config.adminEmail]);
  if (rows[0]) { if (rows[0].role !== 'admin') await q("UPDATE users SET role = 'admin', banned = false, email_verified = true WHERE id = $1", [rows[0].id]); return; }
  if (!config.adminPassword || config.adminPassword.length < 8) { console.warn('ADMIN_PASSWORD missing or shorter than 8 characters: admin account not created.'); return; }
  await q("INSERT INTO users (email, pass_hash, name, role, email_verified) VALUES ($1, $2, 'Admin', 'admin', true)", [config.adminEmail, await hashPassword(config.adminPassword)]);
  console.log('admin account created for', config.adminEmail);
}
// ---------------- email codes ----------------
const verifyOn = (S) => !!S.features.emailVerification && mailEnabled();
const codeHash = (email, purpose, code) => crypto.createHash('sha256').update(`${config.tokenPepper}:${purpose}:${email}:${code}`).digest('hex');
async function sendCode(email, purpose, S) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await q('DELETE FROM email_codes WHERE (email = $1 AND purpose = $2) OR expires_at < now() - interval \'1 day\'', [email, purpose]);
  await q("INSERT INTO email_codes (email, purpose, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '15 minutes')", [email, purpose, codeHash(email, purpose, code)]);
  try { await sendMail({ to: email, ...codeEmail({ appName: S.appName, color: S.brandColor, code, purpose, minutes: 15 }) }); }
  catch (e) { console.error(e.message); throw new HttpError(502, 'mail_failed', "We couldn't send the email. Please try again in a minute."); }
}
async function checkCode(email, purpose, code) {
  const { rows } = await q('SELECT * FROM email_codes WHERE email = $1 AND purpose = $2 ORDER BY created_at DESC LIMIT 1', [email, purpose]);
  const r = rows[0];
  if (!r || new Date(r.expires_at) < new Date()) throw bad('This code has expired. Ask for a new one.', 'code_expired');
  if (r.attempts >= 5) throw bad('Too many wrong tries. Ask for a new code.', 'code_locked');
  const want = Buffer.from(r.code_hash); const got = Buffer.from(codeHash(email, purpose, code));
  if (code.length !== 6 || want.length !== got.length || !crypto.timingSafeEqual(want, got)) {
    await q('UPDATE email_codes SET attempts = attempts + 1 WHERE id = $1', [r.id]);
    throw bad('That code is not right. Check the email and try again.', 'bad_code');
  }
  await q('DELETE FROM email_codes WHERE email = $1 AND purpose = $2', [email, purpose]);
}
async function audit(admin, action, detail) { await q('INSERT INTO audit_log (admin_id, action, detail) VALUES ($1,$2,$3)', [admin ? admin.id : null, action, JSON.stringify(detail || {})]).catch(() => {}); }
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

function validateListing(b, partial = false, current = null, maxPhotos = 6) {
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
    if (!Array.isArray(b.photos) || b.photos.length > maxPhotos) throw bad(`You can add up to ${maxPhotos} photos.`);
    if (!b.photos.every(ownPhotoUrl)) throw bad('Upload photos from the app.');
    out.photos = b.photos;
  }
  return out;
}

function listingView(r, me) {
  return {
    id: String(r.id), source: 'nearby', country: r.country || '', tz: r.tz || null, kind: r.kind, category: r.category, name: r.name, description: r.description,
    phone: r.phone, whatsapp: r.whatsapp, website: r.website, address: r.address, city: r.city, lat: r.lat, lng: r.lng,
    service_km: r.service_km, hours: r.hours, price_level: r.price_level, photos: r.photos,
    rating: r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null, reviews: r.rating_count,
    status: r.status, verified: !!r.verified, featured: !!r.featured, available: !!r.available_until && new Date(r.available_until) > new Date(), mine: !!me && String(me.id) === String(r.owner_id), created_at: r.created_at,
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
    return json(res, ok ? 200 : 503, { ok, service: 'nearby', db: ok, storage: r2Enabled() ? 'cloudflare-r2' : 'database' });
  }

  if (p.startsWith('/api/files/') && m === 'GET') {
    const f = await getFile(p.slice('/api/files/'.length));
    if (!f) return json(res, 404, { error: 'not_found', message: 'Not found' });
    res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    return res.end(f.bytes);
  }

  if (!p.startsWith('/api/')) throw new HttpError(404, 'not_found', 'Not found');
  if (limited('api:' + ip, 900, 60000)) throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a moment.');
  const S = await getSettings();
  const me = await currentUser(req);
  const isAdmin = !!me && me.role === 'admin';
  const requireUser = () => { if (!me) throw new HttpError(401, 'unauthorized', 'Please sign in first.'); return me; };
  // listing, posting, reviewing and uploading need a verified email (when emails are set up)
  const requireVerified = () => { const u = requireUser(); if (verifyOn(S) && !u.email_verified && u.role !== 'admin') throw new HttpError(403, 'verify_email', 'Please verify your email first.'); return u; };

  // --- app settings for the web app and the Android app ---
  if (p === '/api/config' && m === 'GET') {
    const ai = await aiAvailable();
    return json(res, 200, { settings: publicSettings(S), auth: { google: !!(S.features.googleSignIn && S.firebase.projectId && S.firebase.apiKey), verify: verifyOn(S), reset: mailEnabled() }, ai: { search: S.features.aiSearch && ai.any, write: S.features.aiWrite && ai.any, photos: S.features.aiSearch && S.features.aiPhotos && ai.vision } });
  }
  if (S.maintenance.on && m !== 'GET' && !isAdmin && !['/api/auth/login', '/api/auth/logout'].includes(p)) throw new HttpError(503, 'maintenance', S.maintenance.text || 'The app is under maintenance. Please try again soon.');

  // --- accounts ---
  if (p === '/api/auth/register' && m === 'POST') {
    if (!S.features.signups) throw new HttpError(403, 'closed', 'New sign-ups are paused right now. Please try again later.');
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
      const { rows } = await q('INSERT INTO users (email, pass_hash, name, phone, country, email_verified) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [email, await hashPassword(pw), name, phone, country, !verifyOn(S)]);
      const token = await newSession(rows[0].id);
      let codeSent = false; if (verifyOn(S)) { try { await sendCode(email, 'verify', S); codeSent = true; } catch (e) { /* they can ask again */ } }
      return json(res, 201, { token, user: publicUser(rows[0]), codeSent });
    } catch (e) { if (e.code === '23505') throw new HttpError(409, 'email_taken', 'An account with this email already exists. Sign in instead.'); throw e; }
  }
  if (p === '/api/auth/login' && m === 'POST') {
    const b = await readJson(req); const email = cleanEmail(b.email);
    if (limited('login:' + ip, 30, 900000) || (email && limited('login:' + email, 10, 900000))) throw new HttpError(429, 'rate_limited', 'Too many sign-in attempts. Wait 15 minutes and try again.');
    const { rows } = email ? await q('SELECT * FROM users WHERE email = $1', [email]) : { rows: [] };
    if (!rows[0] || !(await checkPassword(String(b.password || ''), rows[0].pass_hash))) throw new HttpError(401, 'bad_login', 'Email or password is not correct.');
    if (rows[0].banned) throw new HttpError(403, 'banned', 'This account has been suspended.');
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

  // --- email codes (verify email, reset password) and Google sign-in ---
  if (p === '/api/auth/verify/send' && m === 'POST') {
    const u = requireUser();
    if (u.email_verified) return json(res, 200, { ok: true, verified: true });
    if (limited('vs:' + u.id, 5, 3600000) || limited('vsip:' + ip, 20, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many codes asked for. Try again in an hour.');
    await sendCode(u.email, 'verify', S);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/auth/verify' && m === 'POST') {
    const u = requireUser(); const b = await readJson(req);
    if (u.email_verified) return json(res, 200, { user: publicUser(u) });
    await checkCode(u.email, 'verify', String(b.code || '').replace(/\D/g, ''));
    const { rows } = await q('UPDATE users SET email_verified = true WHERE id = $1 RETURNING *', [u.id]);
    return json(res, 200, { user: publicUser(rows[0]) });
  }
  if (p === '/api/auth/reset/send' && m === 'POST') {
    const b = await readJson(req); const email = cleanEmail(b.email);
    if (!email) throw bad('Enter a valid email address.');
    if (!mailEnabled()) throw new HttpError(503, 'no_mail', 'Password reset by email is not available yet. Please contact us.');
    if (limited('rs:' + email, 5, 3600000) || limited('rsip:' + ip, 20, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many codes asked for. Try again in an hour.');
    const { rows } = await q('SELECT id, banned FROM users WHERE email = $1', [email]);
    if (rows[0] && !rows[0].banned) await sendCode(email, 'reset', S);
    return json(res, 200, { ok: true }); // same answer either way, so nobody can test which emails have accounts
  }
  if (p === '/api/auth/reset' && m === 'POST') {
    const b = await readJson(req); const email = cleanEmail(b.email); const pw = String(b.password || '');
    if (!email) throw bad('Enter a valid email address.');
    if (pw.length < 8 || pw.length > 128) throw bad('Use a password with at least 8 characters.');
    if (limited('rc:' + ip, 30, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many tries. Try again later.');
    await checkCode(email, 'reset', String(b.code || '').replace(/\D/g, ''));
    const { rows } = await q('UPDATE users SET pass_hash = $2, email_verified = true WHERE email = $1 AND NOT banned RETURNING *', [email, await hashPassword(pw)]);
    if (!rows[0]) throw bad('This code is not valid.');
    await q('DELETE FROM sessions WHERE user_id = $1', [rows[0].id]);
    return json(res, 200, { token: await newSession(rows[0].id), user: publicUser(rows[0]) });
  }
  if (p === '/api/auth/google' && m === 'POST') {
    if (!S.features.googleSignIn) throw new HttpError(403, 'closed', 'Google sign-in is turned off.');
    if (limited('g:' + ip, 60, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many sign-in attempts. Try again later.');
    const b = await readJson(req);
    const g = b.googleIdToken ? await verifyGoogleIdToken(b.googleIdToken, config.googleClientIds) : await verifyFirebaseToken(b.idToken, S.firebase.projectId);
    let { rows } = await q('SELECT * FROM users WHERE google_uid = $1', [g.uid]);
    let user = rows[0];
    if (!user && g.emailVerified) { ({ rows } = await q('SELECT * FROM users WHERE email = $1', [g.email])); user = rows[0]; }
    if (user && user.banned) throw new HttpError(403, 'banned', 'This account has been suspended.');
    if (user) {
      ({ rows } = await q('UPDATE users SET google_uid = $2, email_verified = email_verified OR $3, avatar = coalesce(nullif($4, \'\'), avatar) WHERE id = $1 RETURNING *', [user.id, g.uid, g.emailVerified, g.picture.slice(0, 400)])); user = rows[0];
    } else {
      if (!S.features.signups) throw new HttpError(403, 'closed', 'New sign-ups are paused right now. Please try again later.');
      const name = cleanText(g.name || g.email.split('@')[0], 40) || 'Friend';
      try { ({ rows } = await q("INSERT INTO users (email, pass_hash, name, google_uid, email_verified, avatar, country) VALUES ($1, '', $2, $3, $4, $5, $6) RETURNING *", [g.email, hasBadWords(name) ? 'Friend' : name, g.uid, g.emailVerified, g.picture.slice(0, 400), countryOf(b.country)])); }
      catch (e) { if (e.code === '23505') throw new HttpError(409, 'email_taken', 'An account with this email already exists. Sign in with your password, then try Google again.'); throw e; }
      user = rows[0];
    }
    return json(res, 200, { token: await newSession(user.id), user: publicUser(user) });
  }

  // --- photos ---
  if (p === '/api/uploads' && m === 'POST') {
    const u = requireVerified();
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
    if (!S.features.mapListings) return json(res, 200, { results: [] });
    const cat = url.searchParams.get('cat') || null; if (cat && !CAT[cat]) throw bad('Unknown category.');
    const radius = Number(url.searchParams.get('radius')) || (cat ? 5 : 1.5);
    const list = await nearbyPlaces(lat, lng, cat, radius);
    const en = langOf(url) === 'en';
    const results = list.map(({ nameEn, ...x }) => ({ ...x, name: en && nameEn && !/[a-z]/i.test(x.name) ? nameEn : x.name, distance: Math.round(distanceKm({ lat, lng }, x) * 100) / 100 })).filter((x) => x.distance <= Math.max(radius, 0.5) * 1.6).sort((a, b) => a.distance - b.distance).slice(0, 120);
    // don't let browsers keep an empty or failed answer
    return json(res, 200, { results, ...(list.failed ? { unavailable: true } : {}) }, { 'Cache-Control': results.length ? 'public, max-age=600' : 'no-store' });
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
    const u = requireVerified();
    if (!S.features.listings && !isAdmin) throw new HttpError(403, 'closed', 'Adding new listings is paused right now.');
    if (!isAdmin && limited('biz:' + u.id, 15, 86400000)) throw new HttpError(429, 'rate_limited', 'You have added a lot of listings today. Try again tomorrow.');
    const { rows: cnt } = await q('SELECT count(*)::int AS n FROM businesses WHERE owner_id = $1', [u.id]);
    if (!isAdmin && cnt[0].n >= S.limits.maxListingsPerUser) throw bad(`You can have up to ${S.limits.maxListingsPerUser} listings. Remove an old one to add another.`);
    const v = validateListing(await readJson(req, 32768), false, null, S.limits.maxPhotos);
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
    if (!biz || (biz.status !== 'active' && !mine && !isAdmin)) throw new HttpError(404, 'not_found', 'This listing is no longer available.');
    if (!sub && m === 'GET') {
      if (!mine && !limited(`view:${id}:${ip}`, 1, 3600000)) q('UPDATE businesses SET views = views + 1 WHERE id = $1', [id]).catch(() => {});
      const rv = await q('SELECT r.rating, r.text, r.created_at, u.name, (r.user_id = $2) AS mine FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.business_id = $1 ORDER BY r.created_at DESC LIMIT 30', [id, me ? me.id : 0]);
      const view = listingView(biz, me); if (mine) view.views = biz.views;
      return json(res, 200, { business: view, reviews: rv.rows });
    }
    if (!sub && m === 'PATCH') {
      if (!mine) throw new HttpError(403, 'forbidden', 'Only the owner can edit this listing.');
      const b = await readJson(req, 32768);
      const v = validateListing(b, true, biz, S.limits.maxPhotos);
      if (b.available_hours !== undefined) { const h = Number(b.available_hours); if (!S.features.availableNow && h) throw bad('"Available now" is turned off.'); v.available_until = h > 0 ? new Date(Date.now() + Math.min(12, h) * 3600000) : null; }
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
      const u = requireVerified();
      if (!S.features.reviews) throw new HttpError(403, 'closed', 'Reviews are turned off right now.');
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
      if (r.rows[0]) await q("UPDATE businesses SET reports = reports + 1, status = CASE WHEN reports + 1 >= $2 THEN 'hidden' ELSE status END WHERE id = $1", [id, S.limits.autoHideReports]);
      return json(res, 200, { ok: true });
    }
  }

  // --- problem requests: a person posts a problem, nearby pros in that category reply ---
  const reqView = (r, extra = {}) => ({ id: String(r.id), category: r.category, title: r.title, details: r.details, photos: r.photos, area: r.area, country: r.country, urgency: r.urgency, status: r.status, created_at: r.created_at, expires_at: r.expires_at, ...extra });
  if (p === '/api/requests' && m === 'POST') {
    const u = requireVerified();
    if (!S.features.requests) throw new HttpError(403, 'closed', 'Requests are turned off right now.');
    if (S.limits.requestsPerDay === 0 || limited('rq:' + u.id, S.limits.requestsPerDay, 86400000)) throw new HttpError(429, 'rate_limited', `You can post ${S.limits.requestsPerDay} requests a day.`);
    const b = await readJson(req, 32768);
    if (!CAT[b.category]) throw bad('Choose what kind of help you need.');
    const title = cleanText(b.title, 80); const details = cleanText(b.details, 800);
    if (title.length < 4) throw bad('Write a short title for your problem.');
    if (hasBadWords(title + ' ' + details)) throw bad('Please keep it respectful.');
    const lat = Number(b.lat); const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad('Choose your area first.');
    const photos = Array.isArray(b.photos) ? b.photos.slice(0, 4) : [];
    if (!photos.every(ownPhotoUrl)) throw bad('Upload photos from the app.');
    const urgency = ['emergency', 'soon', 'normal'].includes(b.urgency) ? b.urgency : 'normal';
    const { rows } = await q('INSERT INTO requests (user_id, category, title, details, photos, lat, lng, area, country, urgency) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *', [u.id, b.category, title, details, photos, lat, lng, cleanText(b.area, 80), countryOf(b.country), urgency]);
    const pros = (await q(`SELECT count(DISTINCT owner_id)::int AS n FROM businesses WHERE status = 'active' AND category = $1 AND owner_id <> $4 AND 2 * 6371 * asin(least(1, sqrt(power(sin(radians(lat - $2) / 2), 2) + cos(radians($2)) * cos(radians(lat)) * power(sin(radians(lng - $3) / 2), 2)))) <= greatest(service_km, $5)`, [b.category, lat, lng, u.id, S.limits.requestRadiusKm])).rows[0].n;
    return json(res, 201, { request: reqView(rows[0], { replies: [] }), pros });
  }
  if (p === '/api/requests/mine' && m === 'GET') {
    const u = requireUser();
    const { rows } = await q('SELECT * FROM requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [u.id]);
    const ids = rows.map((r) => r.id);
    const reps = ids.length ? (await q('SELECT rr.*, b.name, b.phone, b.whatsapp, b.category AS bcat, b.rating_sum, b.rating_count, b.photos AS bphotos, b.verified, b.lat AS blat, b.lng AS blng FROM request_replies rr JOIN businesses b ON b.id = rr.business_id WHERE rr.request_id = ANY($1) ORDER BY rr.created_at', [ids])).rows : [];
    await q('UPDATE request_replies SET seen = true WHERE request_id = ANY($1) AND NOT seen', [ids]);
    return json(res, 200, { results: rows.map((r) => reqView(r, { replies: reps.filter((x) => String(x.request_id) === String(r.id)).map((x) => ({ id: String(x.id), message: x.message, price: x.price, created_at: x.created_at, new: !x.seen, business: { id: String(x.business_id), name: x.name, phone: x.phone, whatsapp: x.whatsapp, category: x.bcat, verified: x.verified, photo: x.bphotos[0] || null, rating: x.rating_count ? Math.round((x.rating_sum / x.rating_count) * 10) / 10 : null, reviews: x.rating_count, distance: Math.round(distanceKm({ lat: r.lat, lng: r.lng }, { lat: x.blat, lng: x.blng }) * 100) / 100 } })) })) });
  }
  // Jobs for a pro: open requests in their categories within reach of their listings.
  if (p === '/api/requests/nearby' && m === 'GET') {
    const u = requireUser();
    const { rows: biz } = await q("SELECT id, name, category, lat, lng, service_km FROM businesses WHERE owner_id = $1 AND status = 'active'", [u.id]);
    if (!biz.length) return json(res, 200, { results: [], businesses: [] });
    const { rows } = await q("SELECT r.*, (SELECT array_agg(business_id) FROM request_replies rr WHERE rr.request_id = r.id AND rr.user_id = $2) AS mine FROM requests r WHERE r.status = 'open' AND r.expires_at > now() AND r.user_id <> $2 AND r.category = ANY($1) ORDER BY r.created_at DESC LIMIT 300", [[...new Set(biz.map((x) => x.category))], u.id]);
    const out = [];
    for (const r of rows) {
      const fit = biz.filter((x) => x.category === r.category).map((x) => ({ x, d: distanceKm(x, r) })).filter(({ x, d }) => d <= Math.max(x.service_km || 0, S.limits.requestRadiusKm)).sort((a, c) => a.d - c.d)[0];
      if (fit) out.push(reqView(r, { distance: Math.round(fit.d * 100) / 100, business_id: String(fit.x.id), business_name: fit.x.name, replied: (r.mine || []).map(String).includes(String(fit.x.id)) }));
    }
    return json(res, 200, { results: out.slice(0, 100), businesses: biz.map((x) => ({ id: String(x.id), name: x.name, category: x.category })) });
  }
  if (p === '/api/requests/counts' && m === 'GET') {
    if (!me) return json(res, 200, { replies: 0, jobs: 0 });
    const replies = (await q('SELECT count(*)::int AS n FROM request_replies rr JOIN requests r ON r.id = rr.request_id WHERE r.user_id = $1 AND NOT rr.seen', [me.id])).rows[0].n;
    const jobs = (await q(`SELECT count(*)::int AS n FROM requests r WHERE r.status = 'open' AND r.expires_at > now() AND r.user_id <> $1 AND r.created_at > now() - interval '3 days'
      AND NOT EXISTS (SELECT 1 FROM request_replies rr WHERE rr.request_id = r.id AND rr.user_id = $1)
      AND EXISTS (SELECT 1 FROM businesses b WHERE b.owner_id = $1 AND b.status = 'active' AND b.category = r.category AND 2 * 6371 * asin(least(1, sqrt(power(sin(radians(r.lat - b.lat) / 2), 2) + cos(radians(b.lat)) * cos(radians(r.lat)) * power(sin(radians(r.lng - b.lng) / 2), 2)))) <= greatest(b.service_km, $2))`, [me.id, S.limits.requestRadiusKm])).rows[0].n;
    return json(res, 200, { replies, jobs });
  }
  const rqm = p.match(/^\/api\/requests\/(\d+)(\/replies)?$/);
  if (rqm) {
    const { rows } = await q('SELECT * FROM requests WHERE id = $1', [rqm[1]]); const rq = rows[0];
    if (!rq || rq.status === 'hidden') throw new HttpError(404, 'not_found', 'This request is no longer available.');
    const u = rqm[2] ? requireVerified() : requireUser(); const own = String(rq.user_id) === String(u.id);
    if (!rqm[2] && m === 'PATCH') { if (!own) throw new HttpError(403, 'forbidden', 'Not your request.'); const b = await readJson(req); if (!['open', 'closed'].includes(b.status)) throw bad('status must be open or closed'); await q('UPDATE requests SET status = $2 WHERE id = $1', [rq.id, b.status]); return json(res, 200, { ok: true }); }
    if (!rqm[2] && m === 'DELETE') { if (!own) throw new HttpError(403, 'forbidden', 'Not your request.'); await q('DELETE FROM requests WHERE id = $1', [rq.id]); return json(res, 200, { ok: true }); }
    if (rqm[2] && m === 'POST') {
      if (own) throw bad('You cannot reply to your own request.');
      if (rq.status !== 'open' || new Date(rq.expires_at) < new Date()) throw bad('This request is closed.');
      if (limited('rr:' + u.id, 60, 3600000)) throw new HttpError(429, 'rate_limited', 'Too many replies. Try again later.');
      const b = await readJson(req);
      const { rows: bz } = await q("SELECT * FROM businesses WHERE id = $1 AND owner_id = $2 AND status = 'active'", [b.business_id, u.id]); const biz = bz[0];
      if (!biz || biz.category !== rq.category) throw bad('Reply from one of your listings in this category.');
      if (distanceKm(biz, rq) > Math.max(biz.service_km || 0, S.limits.requestRadiusKm)) throw bad('This request is too far from your listing.');
      const message = cleanText(b.message, 500); const price = cleanText(b.price, 60);
      if (message.length < 3) throw bad('Write a short message.');
      if (hasBadWords(message + ' ' + price)) throw bad('Please keep it respectful.');
      try { await q('INSERT INTO request_replies (request_id, business_id, user_id, message, price) VALUES ($1,$2,$3,$4,$5)', [rq.id, biz.id, u.id, message, price]); }
      catch (e) { if (e.code === '23505') throw new HttpError(409, 'duplicate', 'You already replied to this request.'); throw e; }
      return json(res, 201, { ok: true });
    }
  }

  // --- AI assistant ---
  if (p === '/api/ai/search' && m === 'POST') {
    if (!S.features.aiSearch) throw new HttpError(403, 'closed', 'The AI assistant is turned off.');
    if (S.limits.aiSearchesPerHour === 0 || limited('ai:' + ip, S.limits.aiSearchesPerHour, 3600000)) throw new HttpError(429, 'rate_limited', 'You have asked a lot of questions. Try again in a while.');
    const b = await readJson(req, 2400000); const text = cleanText(b.q, 600);
    let image = null;
    if (b.image) {
      if (!S.features.aiPhotos) throw new HttpError(403, 'closed', 'Photo help is turned off.');
      const buf = Buffer.from(String(b.image.data || ''), 'base64');
      const mime = sniff(buf);
      if (!mime || buf.length < 100 || buf.length > 1800000) throw bad('Use a JPG, PNG or WebP photo under 2 MB.');
      image = { mime, data: buf.toString('base64') };
    }
    if (text.length < 3 && !image) throw bad('Describe the problem or add a photo.');
    // compact list (ids are readable words) keeps the prompt small for free AI plans; renamed/custom ones keep their name
    const cats = CATEGORIES.filter((c) => !S.categories.overrides[c.id]?.hidden).map((c) => (S.categories.overrides[c.id]?.name || c.custom ? `${c.id} (${S.categories.overrides[c.id]?.name || c.name})` : c.id)).join(', ');
    const system = `You help people find local services near them in the "${S.appName}" app. Look at the problem (text and/or photo). Pick the categories that best match the person who can solve it.
Category ids:
${cats}
Reply ONLY with JSON: {"categories":["id",...up to 3, best first],"problem":"short name of the problem, max 8 words","openNow":true|false,"comesToYou":true|false,"urgency":"emergency"|"soon"|"normal","search":"short keywords for business names, or empty","reply":"one or two short friendly sentences in the user's language: what the problem looks like and who to call","tips":["up to 3 short, safe things to do while waiting"]}.
openNow = they need it now, tonight or urgently. comesToYou = the job is at their home, car or place. urgency "emergency" only for danger to people or property (fire, gas smell, sparking wires, flooding, injury). Never invent ids. Tips must be safe for anyone: no risky repairs, no medicine doses. If the photo is not a real problem, say so kindly in reply and return no categories.${S.ai.instructions ? '\n' + S.ai.instructions : ''}`;
    const ask = (img) => callAI({ system, user: `Country: ${countryOf(b.country) || 'unknown'}\nLanguage: ${String(b.lang || 'en').slice(0, 5)}\nProblem: ${text || '(see photo)'}`, maxTokens: 450, json: true, image: img });
    let r; let photoSkipped = false;
    try { r = await ask(image); } catch (e) {
      if (e.code !== 'no_vision') throw e;
      if (text.length < 3) throw new HttpError(503, 'no_vision', 'Photo help is not available yet. Please describe the problem in words.');
      photoSkipped = true; r = await ask(null);
    }
    const j = parseJson(r.text) || {};
    const ids = (Array.isArray(j.categories) ? j.categories : []).map(String).filter((id) => CAT[id] && !S.categories.overrides[id]?.hidden).slice(0, 3);
    const tips = (Array.isArray(j.tips) ? j.tips : []).map((t) => cleanText(t, 160)).filter(Boolean).slice(0, 3);
    return json(res, 200, { categories: ids, problem: cleanText(j.problem || '', 80), openNow: !!j.openNow, comesToYou: !!j.comesToYou, urgency: ['emergency', 'soon', 'normal'].includes(j.urgency) ? j.urgency : 'normal', search: cleanText(j.search || '', 60), reply: cleanText(j.reply || '', 400), tips, photoSkipped });
  }
  if (p === '/api/ai/describe' && m === 'POST') {
    const u = requireUser();
    if (!S.features.aiWrite) throw new HttpError(403, 'closed', 'AI writing is turned off.');
    if (limited('aiw:' + u.id, 20, 3600000)) throw new HttpError(429, 'rate_limited', 'Try again in a while.');
    const b = await readJson(req);
    const name = cleanText(b.name, 60); const cat = CAT[b.category] ? (S.categories.overrides[b.category]?.name || CAT[b.category].name) : 'business'; const notes = cleanText(b.notes, 600);
    const system = `You write short, honest business descriptions for a local directory app. 2-4 short sentences, under 400 characters, plain text, no emojis, no hashtags, no prices or claims the owner did not give, no contact details. Write in the same language as the owner's notes (English if none).${S.ai.instructions ? '\n' + S.ai.instructions : ''}`;
    const r = await callAI({ system, user: `Business: ${name}\nType: ${cat}\n${b.kind === 'worker' ? 'Goes to customers.' : 'Customers visit.'}\nOwner's notes: ${notes || '(none)'}`, maxTokens: 250 });
    let out = cleanText(r.text.replace(/^["']|["']$/g, ''), 600); if (hasBadWords(out)) out = '';
    return json(res, 200, { text: out });
  }

  // --- admin panel: sign in with the admin account (or send header X-Admin-Key) ---
  if (p.startsWith('/api/admin/')) {
    const key = String(req.headers['x-admin-key'] || '');
    const keyOk = !!config.adminKey && key.length === config.adminKey.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(config.adminKey));
    if (!isAdmin && !keyOk) throw new HttpError(403, 'forbidden', 'Admin access required.');
    const admin = isAdmin ? me : null;
    const page = Math.max(0, (Number(url.searchParams.get('page')) || 1) - 1);

    if (p === '/api/admin/stats' && m === 'GET') {
      const one = async (sql, a = []) => (await q(sql, a)).rows[0];
      const [u, b, r, rep, ai] = await Promise.all([
        one("SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week, count(*) FILTER (WHERE banned)::int AS banned FROM users"),
        one("SELECT count(*)::int AS total, count(*) FILTER (WHERE status='active')::int AS active, count(*) FILTER (WHERE status='paused')::int AS paused, count(*) FILTER (WHERE status='hidden')::int AS hidden, count(*) FILTER (WHERE verified)::int AS verified, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week, coalesce(sum(views),0)::int AS views FROM businesses"),
        one('SELECT count(*)::int AS total FROM reviews'),
        one("SELECT count(DISTINCT business_id)::int AS open FROM reports"),
        one('SELECT count(*)::int AS total, count(*) FILTER (WHERE enabled)::int AS enabled, coalesce(sum(uses),0)::int AS uses FROM ai_keys'),
      ]);
      const rq = await one("SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'open' AND expires_at > now())::int AS open, (SELECT count(*)::int FROM request_replies) AS replies FROM requests");
      const countries = (await q("SELECT country, count(*)::int AS n FROM businesses WHERE country <> '' GROUP BY country ORDER BY n DESC LIMIT 12")).rows;
      const categories = (await q('SELECT category, count(*)::int AS n FROM businesses GROUP BY category ORDER BY n DESC LIMIT 12')).rows;
      return json(res, 200, { users: u, listings: b, reviews: r, reports: rep, ai, requests: rq, countries, categories });
    }

    if (p === '/api/admin/settings' && m === 'GET') return json(res, 200, { settings: S, defaults: DEFAULT_SETTINGS, providers: PROVIDERS });
    if (p === '/api/admin/settings' && m === 'PUT') {
      const next = await saveSettings(await readJson(req, 200000)); await audit(admin, 'settings.update', {});
      return json(res, 200, { settings: next });
    }
    if (p === '/api/admin/settings/reset' && m === 'POST') { const next = await resetSettings(); await audit(admin, 'settings.reset', {}); return json(res, 200, { settings: next }); }

    // listings
    if (p === '/api/admin/businesses' && m === 'GET') {
      const params = []; const where = [];
      const text = cleanText(url.searchParams.get('q') || '', 60).toLowerCase(); const st = url.searchParams.get('status');
      if (text) { params.push('%' + text.replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(lower(b.name) LIKE $${params.length} OR lower(b.phone) LIKE $${params.length} OR lower(u.email) LIKE $${params.length} OR lower(b.city) LIKE $${params.length})`); }
      if (['active', 'paused', 'hidden'].includes(st)) { params.push(st); where.push(`b.status = $${params.length}`); }
      if (st === 'reported') where.push('b.reports > 0');
      if (st === 'verified') where.push('b.verified');
      if (st === 'featured') where.push('b.featured');
      const { rows } = await q(`SELECT b.*, u.email AS owner_email, u.name AS owner_name FROM businesses b JOIN users u ON u.id = b.owner_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY b.created_at DESC LIMIT 50 OFFSET ${page * 50}`, params);
      return json(res, 200, { results: rows.map((r) => ({ ...listingView(r, me), reports: r.reports, views: r.views, owner: { email: r.owner_email, name: r.owner_name } })) });
    }
    const am = p.match(/^\/api\/admin\/businesses\/(\d+)$/);
    if (am && (m === 'PATCH' || m === 'POST')) {
      const { rows } = await q('SELECT * FROM businesses WHERE id = $1', [am[1]]); const biz = rows[0];
      if (!biz) throw new HttpError(404, 'not_found', 'Listing not found.');
      const b = await readJson(req, 32768);
      const v = validateListing(b, true, biz, 12);
      if (b.status !== undefined) { if (!['active', 'paused', 'hidden'].includes(b.status)) throw bad('status must be active, paused or hidden'); v.status = b.status; if (b.status === 'active') v.reports = 0; }
      if (b.verified !== undefined) v.verified = !!b.verified;
      if (b.featured !== undefined) v.featured = !!b.featured;
      const cols = Object.keys(v);
      if (cols.length) await q(`UPDATE businesses SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1`, [am[1], ...cols.map((k) => (k === 'hours' ? JSON.stringify(v[k]) : v[k]))]);
      if (b.status === 'active') await q('DELETE FROM reports WHERE business_id = $1', [am[1]]);
      await audit(admin, 'listing.update', { id: am[1], fields: cols });
      return json(res, 200, { ok: true, business: listingView((await q('SELECT * FROM businesses WHERE id = $1', [am[1]])).rows[0], me) });
    }
    if (am && m === 'DELETE') { await q('DELETE FROM businesses WHERE id = $1', [am[1]]); await audit(admin, 'listing.delete', { id: am[1] }); return json(res, 200, { ok: true }); }

    // reports
    if (p === '/api/admin/reports' && m === 'GET') {
      const { rows } = await q("SELECT b.id, b.name, b.category, b.status, b.reports, b.phone, json_agg(json_build_object('reason', r.reason, 'at', r.created_at) ORDER BY r.created_at DESC) AS items FROM businesses b JOIN reports r ON r.business_id = b.id GROUP BY b.id ORDER BY b.reports DESC LIMIT 100");
      return json(res, 200, { results: rows });
    }

    // problem requests
    if (p === '/api/admin/requests' && m === 'GET') {
      const { rows } = await q('SELECT r.*, u.email, u.name AS uname, (SELECT count(*)::int FROM request_replies rr WHERE rr.request_id = r.id) AS replies FROM requests r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 100');
      return json(res, 200, { results: rows.map((r) => reqView(r, { user: { email: r.email, name: r.uname }, replies: r.replies })) });
    }
    const arq = p.match(/^\/api\/admin\/requests\/(\d+)$/);
    if (arq && m === 'PATCH') { const b = await readJson(req); if (!['open', 'closed', 'hidden'].includes(b.status)) throw bad('status must be open, closed or hidden'); await q('UPDATE requests SET status = $2 WHERE id = $1', [arq[1], b.status]); await audit(admin, 'request.update', { id: arq[1], status: b.status }); return json(res, 200, { ok: true }); }
    if (arq && m === 'DELETE') { await q('DELETE FROM requests WHERE id = $1', [arq[1]]); await audit(admin, 'request.delete', { id: arq[1] }); return json(res, 200, { ok: true }); }

    // users
    if (p === '/api/admin/users' && m === 'GET') {
      const params = []; let where = '';
      const text = cleanText(url.searchParams.get('q') || '', 60).toLowerCase();
      if (text) { params.push('%' + text.replace(/[%_\\]/g, '\\$&') + '%'); where = 'WHERE lower(u.email) LIKE $1 OR lower(u.name) LIKE $1 OR u.phone LIKE $1'; }
      const { rows } = await q(`SELECT u.*, (SELECT count(*)::int FROM businesses b WHERE b.owner_id = u.id) AS listings FROM users u ${where} ORDER BY u.created_at DESC LIMIT 50 OFFSET ${page * 50}`, params);
      return json(res, 200, { results: rows.map((u) => ({ ...publicUser(u), banned: u.banned, listings: u.listings, created_at: u.created_at })), mail: mailEnabled() });
    }
    const um = p.match(/^\/api\/admin\/users\/(\d+)$/);
    if (um) {
      const { rows } = await q('SELECT * FROM users WHERE id = $1', [um[1]]); const target = rows[0];
      if (!target) throw new HttpError(404, 'not_found', 'User not found.');
      const self = admin && String(admin.id) === String(target.id);
      if (m === 'PATCH') {
        const b = await readJson(req);
        if (self && (b.role === 'user' || b.banned === true)) throw bad('You cannot remove your own admin access.');
        if (b.role !== undefined) { if (!['user', 'admin'].includes(b.role)) throw bad('role must be user or admin'); await q('UPDATE users SET role = $2 WHERE id = $1', [um[1], b.role]); }
        if (b.emailVerified === true) await q('UPDATE users SET email_verified = true WHERE id = $1', [um[1]]);
        if (b.banned !== undefined) { await q('UPDATE users SET banned = $2 WHERE id = $1', [um[1], !!b.banned]); if (b.banned) { await q('DELETE FROM sessions WHERE user_id = $1', [um[1]]); await q("UPDATE businesses SET status = 'hidden' WHERE owner_id = $1", [um[1]]); } }
        await audit(admin, 'user.update', { id: um[1], role: b.role, banned: b.banned });
        const u2 = (await q('SELECT * FROM users WHERE id = $1', [um[1]])).rows[0];
        return json(res, 200, { user: { ...publicUser(u2), banned: u2.banned } });
      }
      if (m === 'DELETE') { if (self) throw bad('You cannot delete your own account here.'); await q('DELETE FROM users WHERE id = $1', [um[1]]); await audit(admin, 'user.delete', { id: um[1], email: target.email }); return json(res, 200, { ok: true }); }
    }

    // AI keys (the key itself is never sent back, only its last 4 characters)
    const aiView = (r) => ({ id: String(r.id), provider: r.provider, providerName: (PROVIDERS[r.provider] || PROVIDERS.custom).name, label: r.label, model: r.model, base_url: r.base_url || '', key: '••••' + r.key_last4, vision: r.vision, enabled: r.enabled, priority: r.priority, uses: r.uses, last_used: r.last_used, last_error: r.last_error });
    const cleanAi = (b, partial) => {
      const out = {};
      if (!partial || b.provider !== undefined) { if (!PROVIDERS[b.provider]) throw bad('Choose a provider.'); out.provider = b.provider; }
      if (b.label !== undefined) out.label = cleanText(b.label, 60);
      if (!partial || b.model !== undefined) { const mo = cleanText(b.model || (PROVIDERS[b.provider] || {}).model || '', 120); if (!mo) throw bad('Enter a model name.'); out.model = mo; }
      if (b.base_url !== undefined) { const u = String(b.base_url || '').trim(); if (u && !/^https?:\/\/[^\s]+$/i.test(u)) throw bad('Base URL must start with https://'); out.base_url = u.replace(/\/+$/, '') || null; }
      if (!partial && b.provider === 'custom' && !out.base_url) throw bad('Enter the base URL for this provider.');
      if (b.key !== undefined && b.key !== '') { const k = String(b.key).trim(); if (k.length < 8 || k.length > 400) throw bad('That API key does not look right.'); out.key_enc = encrypt(k); out.key_last4 = k.slice(-4); }
      else if (!partial) throw bad('Paste the API key.');
      if (b.enabled !== undefined) out.enabled = !!b.enabled;
      if (b.vision !== undefined) out.vision = !!b.vision; else if (!partial) out.vision = !!(PROVIDERS[b.provider] || {}).vision;
      if (b.priority !== undefined) out.priority = Math.max(1, Math.min(1000, Number(b.priority) || 100));
      return out;
    };
    if (p === '/api/admin/ai' && m === 'GET') return json(res, 200, { results: (await q('SELECT * FROM ai_keys ORDER BY priority, id')).rows.map(aiView), providers: PROVIDERS });
    if (p === '/api/admin/ai' && m === 'POST') {
      const v = cleanAi(await readJson(req), false); const cols = Object.keys(v);
      const { rows } = await q(`INSERT INTO ai_keys (${cols.join(',')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, cols.map((k) => v[k]));
      await audit(admin, 'ai.add', { id: rows[0].id, provider: v.provider, model: v.model });
      return json(res, 201, { key: aiView(rows[0]) });
    }
    const km = p.match(/^\/api\/admin\/ai\/(\d+)(\/test)?$/);
    if (km) {
      const { rows } = await q('SELECT * FROM ai_keys WHERE id = $1', [km[1]]); if (!rows[0]) throw new HttpError(404, 'not_found', 'Key not found.');
      if (km[2] && m === 'POST') {
        const t0 = Date.now();
        try { const text = await callOne(rows[0], { system: 'Reply with one short sentence.', user: 'Say hello and name the model you are.', maxTokens: 60 }); await q('UPDATE ai_keys SET last_error = NULL WHERE id = $1', [km[1]]); return json(res, 200, { ok: true, reply: cleanText(text, 300), ms: Date.now() - t0 }); }
        catch (e) { await q('UPDATE ai_keys SET last_error = $2 WHERE id = $1', [km[1], String(e.message).slice(0, 300)]); return json(res, 200, { ok: false, error: String(e.message).slice(0, 300) }); }
      }
      if (!km[2] && m === 'PATCH') {
        const v = cleanAi({ ...(await readJson(req)), provider: undefined }, true); delete v.provider; const cols = Object.keys(v);
        if (cols.length) await q(`UPDATE ai_keys SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1`, [km[1], ...cols.map((k) => v[k])]);
        await audit(admin, 'ai.update', { id: km[1], fields: cols.filter((c) => c !== 'key_enc') });
        return json(res, 200, { key: aiView((await q('SELECT * FROM ai_keys WHERE id = $1', [km[1]])).rows[0]) });
      }
      if (!km[2] && m === 'DELETE') { await q('DELETE FROM ai_keys WHERE id = $1', [km[1]]); await audit(admin, 'ai.delete', { id: km[1] }); return json(res, 200, { ok: true }); }
    }

    if (p === '/api/admin/password' && m === 'POST') {
      if (!admin) throw bad('Sign in as admin to change the password.');
      const b = await readJson(req);
      if (!(await checkPassword(String(b.current || ''), admin.pass_hash))) throw bad('Your current password is not correct.');
      const next = String(b.next || ''); if (next.length < 10 || next.length > 128) throw bad('Use a new password with at least 10 characters.');
      await q('UPDATE users SET pass_hash = $2 WHERE id = $1', [admin.id, await hashPassword(next)]);
      await q('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [admin.id, hashToken((req.headers.authorization || '').slice(7))]);
      await audit(admin, 'admin.password', {});
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/audit' && m === 'GET') {
      const { rows } = await q('SELECT a.action, a.detail, a.created_at, u.email FROM audit_log a LEFT JOIN users u ON u.id = a.admin_id ORDER BY a.created_at DESC LIMIT 100');
      return json(res, 200, { results: rows });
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
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS'); res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if (origin && !originAllowed(origin) && req.method !== 'GET') return json(res, 403, { error: 'origin', message: 'This site is not allowed to use the API.' });
    try { await route(req, res, new URL(req.url, 'http://x')); } catch (e) {
      if (e instanceof HttpError || (e.status >= 400 && e.status < 600 && e.status !== 500)) { if (e.status === 413) res.setHeader('Connection', 'close'); return json(res, e.status, { error: e.code || 'bad_request', message: e.message }); }
      console.error('server error', e); return json(res, 500, { error: 'server_error', message: 'Something went wrong on our side. Please try again.' });
    }
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  checkConfig(); db.connect(); await db.migrate(); await ensureAdmin();
  const server = createServer();
  server.listen(config.port, () => console.log(`Nearby API on :${config.port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
