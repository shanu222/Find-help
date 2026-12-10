// API client, session, saved places and the user's location.
export const API = String(window.NB_API || '').replace(/\/+$/, '');
const K = { session: 'nearby.session', loc: 'nearby.loc', saved: 'nearby.saved', draft: 'nearby.draft', recent: 'nearby.recent' };
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (e) { return d; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };

export const session = { token: null, user: null };
Object.assign(session, get(K.session, {}));
export const signedIn = () => !!session.token;
export function setSession(token, user) { session.token = token; session.user = user; set(K.session, token ? { token, user } : null); }

export class ApiError extends Error { constructor(msg, status, code) { super(msg); this.status = status; this.code = code; } }

export async function api(path, { method = 'GET', body, raw, signal, timeout } = {}) {
  if (!API) throw new ApiError('The Nearby server is not connected in this preview.', 0, 'no_api');
  let res;
  // give up after 25 s, so a sleeping or broken server shows a message instead of loading forever
  const ctl = new AbortController(); let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeout || (raw ? 60000 : 25000));
  if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', () => ctl.abort(), { once: true }); }
  try {
    res = await fetch(API + path, {
      method, signal: ctl.signal,
      headers: { ...(raw ? { 'Content-Type': raw.type || 'image/jpeg' } : body ? { 'Content-Type': 'application/json' } : {}), ...(session.token ? { Authorization: 'Bearer ' + session.token } : {}) },
      body: raw || (body ? JSON.stringify(body) : undefined),
    });
  } catch (e) {
    clearTimeout(timer);
    if (timedOut) throw new ApiError('The server is taking too long to answer. Please try again in a moment.', 0, 'timeout');
    if (e.name === 'AbortError') throw e;
    throw new ApiError('Could not reach the server. Check your internet connection and try again.', 0, 'offline');
  }
  clearTimeout(timer);
  let j = {}; try { j = await res.json(); } catch (e) { /* empty */ }
  if (res.status === 401 && session.token && path !== '/api/auth/login') setSession(null, null);
  if (!res.ok) throw new ApiError(j.message || 'Something went wrong. Please try again.', res.status, j.error);
  return j;
}

// Photo URLs stored as "/api/files/..." are served by the API server.
export const photoUrl = (u) => (u && u.startsWith('/') ? API + u : u);

// ---- location ----
export const loc = Object.assign({ lat: null, lng: null, label: '', auto: false }, get(K.loc, {}));
export function setLoc(l) { Object.assign(loc, l); set(K.loc, loc); }
export const hasLoc = () => loc.lat != null && loc.lng != null;
export function locate(timeout = 12000) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location is not available on this device.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? 'Location permission was denied. You can choose your area instead.' : 'Could not find your location. Try again or choose your area.')),
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    );
  });
}

// ---- saved places + recent searches + add-business draft ----
export const saved = { list: get(K.saved, []) };
export const isSaved = (id) => saved.list.some((x) => x.id === id);
export function toggleSaved(item) {
  if (isSaved(item.id)) saved.list = saved.list.filter((x) => x.id !== item.id);
  else saved.list.unshift({ id: item.id, source: item.source, name: item.name, category: item.category, lat: item.lat, lng: item.lng, address: item.address || '', phone: item.phone || null, whatsapp: item.whatsapp || null, website: item.website || null, hoursText: item.hoursText || null, photo: item.photos?.[0] || null, at: Date.now() });
  set(K.saved, saved.list.slice(0, 200));
  return isSaved(item.id);
}
export const recent = { list: get(K.recent, []) };
export function addRecent(q) { recent.list = [q, ...recent.list.filter((x) => x !== q)].slice(0, 6); set(K.recent, recent.list); }
export const draft = { get: () => get(K.draft, null), set: (d) => set(K.draft, d), clear: () => set(K.draft, null) };

// ---- country + units (country follows the chosen location; the user can also pick one) ----
export const prefs = Object.assign({ country: '', countrySource: '', units: 'auto' }, get('nearby.prefs', {}));
export function setPrefs(p) { Object.assign(prefs, p); set('nearby.prefs', prefs); }
export const lang = (() => { try { return (navigator.language || 'en').slice(0, 2).toLowerCase(); } catch (e) { return 'en'; } })();
export const deviceTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
/** Best first guess of the country from the device language (e.g. "en-PK", "fr-CA"). */
export function localeCountry() {
  try { for (const l of navigator.languages || [navigator.language]) { const m = /^[a-z]{2,3}[-_]([A-Z]{2})$/i.exec(l || ''); if (m) return m[1].toUpperCase(); } } catch (e) { /* none */ }
  return '';
}
