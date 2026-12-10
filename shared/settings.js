// App settings that the admin can change at any time. The web app and the Android app load them
// from /api/config on every start, so changes appear without a new build or a Play Store update.
export const GROUP_IDS = ['home', 'food', 'auto', 'health', 'shop', 'beauty', 'edu', 'services', 'transport', 'public', 'fun', 'places'];

export const DEFAULT_SETTINGS = {
  appName: 'Nearby',
  tagline: 'Find anything near you',
  heroTitle: 'Find anything',
  heroHighlight: 'near you',
  heroText: 'Electricians, plumbers, hotels, car washes, clinics and more.',
  brandColor: '#0b8f6c',
  contactEmail: 'shahnawaz@sustainablesolution360.com',
  whatsappGreeting: 'Hello! I found {name} on {app}.',
  banner: { on: false, text: '', link: '', tone: 'info' },
  maintenance: { on: false, text: 'We are improving the app. Please check back soon.' },
  features: { googleSignIn: true, emailVerification: true, signups: true, listings: true, reviews: true, mapListings: true, aiSearch: true, aiWrite: true, aiPhotos: true, requests: true, availableNow: true },
  limits: { maxPhotos: 6, maxListingsPerUser: 20, autoHideReports: 5, aiSearchesPerHour: 30, requestsPerDay: 5, requestRadiusKm: 15 },
  popular: [], // empty = automatic per region
  categories: { overrides: {}, custom: [] }, // overrides: { id: { name, icon, hidden } }
  pages: { about: '', privacy: '', terms: '' }, // empty = built-in text
  ai: { instructions: '' }, // extra instructions added to every AI request
  map: { tileUrl: '', attribution: '' }, // empty = the build's TILE_URL, or OpenStreetMap
  // Google AdMob in the Android app (AdMob app "nearby", ca-app-pub-3753880887983252~9484238110).
  // Banner: bottom of Explore. Native: inside result lists. Interstitial: after publishing, at most every N minutes.
  ads: { enabled: true, testMode: false, bannerId: 'ca-app-pub-3753880887983252/9329546636', nativeId: 'ca-app-pub-3753880887983252/6474931395', interstitialId: 'ca-app-pub-3753880887983252/2133582896', nativeEvery: 6, interstitialMinutes: 5 },
  // Firebase web app settings for Google sign-in (these values are public by design).
  firebase: { apiKey: 'AIzaSyCaC9e3v_idgU-3VOrS1kXY0LJCw-64QDw', authDomain: 'nearby-fdffb.firebaseapp.com', projectId: 'nearby-fdffb', appId: '1:202186714147:web:c218232706053ae0f99596' },
};

const str = (v, max, d = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max) : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const color = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const link = (v) => { const s = str(v, 300).trim(); return /^(https?:\/\/|#\/)/i.test(s) ? s : ''; };
// Map tile address: https only, with {z}, {x} and {y} (e.g. MapTiler, Stadia, Thunderforest).
const tileUrl = (v) => { const s = str(v, 400).trim(); return /^https:\/\/[^\s"'<>]+$/i.test(s) && s.includes('{z}') && s.includes('{x}') && s.includes('{y}') ? s : ''; };
const adUnit = (v, d) => { if (v === undefined) return d; const s = str(v, 100).trim(); return s === '' || /^ca-app-pub-\d{10,20}\/\d{6,12}$/.test(s) ? s : d; };
const slug = (v) => str(v, 40).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Merges a (partial) admin edit over the current settings, keeping only known keys with valid values. */
export function cleanSettings(input, base = DEFAULT_SETTINGS, knownCategoryIds = []) {
  const i = input && typeof input === 'object' ? input : {};
  const b = { ...DEFAULT_SETTINGS, ...base };
  const sub = (k) => (i[k] && typeof i[k] === 'object' ? i[k] : {});
  const out = {
    appName: str(i.appName, 40, b.appName).trim() || DEFAULT_SETTINGS.appName,
    tagline: str(i.tagline, 80, b.tagline),
    heroTitle: str(i.heroTitle, 60, b.heroTitle),
    heroHighlight: str(i.heroHighlight, 40, b.heroHighlight),
    heroText: str(i.heroText, 200, b.heroText),
    brandColor: color(i.brandColor, b.brandColor),
    contactEmail: str(i.contactEmail, 120, b.contactEmail),
    whatsappGreeting: str(i.whatsappGreeting, 200, b.whatsappGreeting),
    banner: { on: bool(sub('banner').on, b.banner.on), text: str(sub('banner').text, 200, b.banner.text), link: sub('banner').link !== undefined ? link(sub('banner').link) : b.banner.link, tone: ['info', 'warn', 'ok'].includes(sub('banner').tone) ? sub('banner').tone : b.banner.tone },
    maintenance: { on: bool(sub('maintenance').on, b.maintenance.on), text: str(sub('maintenance').text, 300, b.maintenance.text) },
    features: {}, limits: {},
    popular: Array.isArray(i.popular) ? i.popular.map(String).slice(0, 16) : b.popular,
    categories: { overrides: {}, custom: [] },
    pages: { about: str(sub('pages').about, 20000, b.pages.about), privacy: str(sub('pages').privacy, 20000, b.pages.privacy), terms: str(sub('pages').terms, 20000, b.pages.terms) },
    ai: { instructions: str(sub('ai').instructions, 2000, b.ai.instructions) },
    firebase: (() => { const f = sub('firebase'); const bf = b.firebase || DEFAULT_SETTINGS.firebase; const v = (k, re) => { const x = f[k] !== undefined ? str(f[k], 200).trim() : bf[k]; return re.test(x) ? x : ''; };
      return { apiKey: v('apiKey', /^[\w-]*$/), authDomain: v('authDomain', /^[a-z0-9.-]*$/i), projectId: v('projectId', /^[a-z0-9-]*$/), appId: v('appId', /^[\w:.-]*$/) }; })(),
    map: { tileUrl: sub('map').tileUrl !== undefined ? tileUrl(sub('map').tileUrl) : (b.map || DEFAULT_SETTINGS.map).tileUrl, attribution: str(sub('map').attribution ?? (b.map || DEFAULT_SETTINGS.map).attribution, 200).replace(/[<>"]/g, '') },
  };
  const A = sub('ads'); const ba = { ...DEFAULT_SETTINGS.ads, ...(b.ads || {}) };
  out.ads = { enabled: bool(A.enabled, ba.enabled), testMode: bool(A.testMode, ba.testMode), bannerId: adUnit(A.bannerId, ba.bannerId), nativeId: adUnit(A.nativeId, ba.nativeId), interstitialId: adUnit(A.interstitialId, ba.interstitialId),
    nativeEvery: int(A.nativeEvery ?? ba.nativeEvery, 0, 50, 6), interstitialMinutes: int(A.interstitialMinutes ?? ba.interstitialMinutes, 0, 1440, 5) };
  for (const k of Object.keys(DEFAULT_SETTINGS.features)) out.features[k] = bool(sub('features')[k], b.features[k]);
  const L = sub('limits');
  out.limits = { maxPhotos: int(L.maxPhotos ?? b.limits.maxPhotos, 1, 12, 6), maxListingsPerUser: int(L.maxListingsPerUser ?? b.limits.maxListingsPerUser, 1, 500, 20), autoHideReports: int(L.autoHideReports ?? b.limits.autoHideReports, 1, 100, 5), aiSearchesPerHour: int(L.aiSearchesPerHour ?? b.limits.aiSearchesPerHour, 0, 1000, 30), requestsPerDay: int(L.requestsPerDay ?? b.limits.requestsPerDay, 0, 100, 5), requestRadiusKm: int(L.requestRadiusKm ?? b.limits.requestRadiusKm, 1, 100, 15) };
  // categories
  const C = i.categories && typeof i.categories === 'object' ? i.categories : b.categories;
  const custom = [];
  for (const c of Array.isArray(C.custom) ? C.custom.slice(0, 100) : []) {
    const id = slug(c && c.id) || slug(c && c.name); const name = str(c && c.name, 40).trim();
    if (!id || !name || knownCategoryIds.includes(id) || custom.some((x) => x.id === id)) continue;
    custom.push({ id, name, icon: str(c.icon, 8, '📍').trim() || '📍', group: GROUP_IDS.includes(c.group) ? c.group : 'services', mobile: !!c.mobile, osm: (Array.isArray(c.osm) ? c.osm : String(c.osm || '').split(',')).map((t) => String(t).trim()).filter((t) => /^[a-z_:]+=[\w*:-]+$/i.test(t)).slice(0, 6), words: (Array.isArray(c.words) ? c.words : String(c.words || '').split(',')).map((w) => str(w, 40).trim().toLowerCase()).filter(Boolean).slice(0, 30) });
  }
  out.categories.custom = custom;
  const all = new Set([...knownCategoryIds, ...custom.map((c) => c.id)]);
  for (const [id, o] of Object.entries(C.overrides && typeof C.overrides === 'object' ? C.overrides : {})) {
    if (!all.has(id) || !o || typeof o !== 'object') continue;
    const v = {}; const n = str(o.name, 40).trim(); const ic = str(o.icon, 8).trim();
    if (n) v.name = n; if (ic) v.icon = ic; if (o.hidden === true) v.hidden = true;
    if (Object.keys(v).length) out.categories.overrides[id] = v;
  }
  out.popular = out.popular.filter((id) => all.has(id));
  return out;
}

/** The part of the settings every visitor can see. */
export function publicSettings(s) {
  const { ai, ...rest } = s; void ai;
  return rest;
}
