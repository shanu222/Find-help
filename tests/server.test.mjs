// Backend tests against a real PostgreSQL and a mock OpenStreetMap service.
import pg from 'pg';
import http from 'node:http';
const BASE = process.env.TEST_DATABASE_URL || 'postgres://postgres:pw@localhost:5499/postgres';
const admin = new pg.Client({ connectionString: BASE }); await admin.connect();
await admin.query('DROP DATABASE IF EXISTS nearby_test'); await admin.query('CREATE DATABASE nearby_test'); await admin.end();

// mock Overpass + Nominatim
let overpassCalls = 0; let busyCalls = 0; const aiCalls = []; const mails = [];
const crypto = await import('node:crypto');
const { publicKey: gPub, privateKey: gPriv } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const gJwk = { ...gPub.export({ format: 'jwk' }), kid: 'test-kid', alg: 'RS256', use: 'sig' };
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const googleToken = (claims, { kid = 'test-kid', key = gPriv } = {}) => { const now = Math.floor(Date.now() / 1000); const h = b64u({ alg: 'RS256', kid, typ: 'JWT' }); const p = b64u({ iss: 'https://securetoken.google.com/nearby-fdffb', aud: 'nearby-fdffb', iat: now, exp: now + 3600, auth_time: now, sub: 'g-uid-1', email: 'zara@gmail.com', email_verified: true, name: 'Zara Khan', picture: 'https://lh3.googleusercontent.com/a/x', ...claims }); return `${h}.${p}.${crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), key).toString('base64url')}`; };
const lastCode = (to) => { const m = [...mails].reverse().find((x) => x.to[0] === to); return m && /(\d{6})/.exec(m.text)[1]; };
const mock = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/busy-interpreter')) { busyCalls++; return res.end(JSON.stringify({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1 after 25 seconds.' })); }
    if (req.url.startsWith('/interpreter')) { overpassCalls++; return res.end(JSON.stringify({ elements: [
      { type: 'node', id: 1, lat: 33.6000, lon: 73.0500, tags: { name: 'Shan Car Wash', amenity: 'car_wash', phone: '+92 51 1234567', 'addr:street': 'Main Road' } },
      { type: 'way', id: 2, center: { lat: 33.6010, lon: 73.0510 }, tags: { name: 'Pak Pharmacy', amenity: 'pharmacy', opening_hours: '24/7' } },
      { type: 'node', id: 3, lat: 33.6, lon: 73.05, tags: { amenity: 'car_wash' } },
    ] })); }
    if (req.url.startsWith('/ai/ok/chat/completions')) { aiCalls.push(['openai', req.headers.authorization, JSON.parse(body)]); const sys = JSON.parse(body).messages[0].content; return res.end(JSON.stringify({ choices: [{ message: { content: sys.includes('Pick the categories') ? 'Sure! {"categories":["plumber","nonsense","ac-repair"],"openNow":true,"comesToYou":true,"search":"leak","reply":"A plumber can fix that tonight."}' : 'Expert AC repair and installation at your home. Quick, honest service.' } }] })); }
    if (req.url.startsWith('/ai/bad/')) { res.statusCode = 500; return res.end(JSON.stringify({ error: { message: 'provider down' } })); }
    if (req.url.startsWith('/ai/anthropic/messages')) { aiCalls.push(['anthropic', req.headers['x-api-key'], JSON.parse(body)]); return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Hello from Claude.' }] })); }
    if (req.url.includes(':generateContent')) { aiCalls.push(['gemini', req.headers['x-goog-api-key'], JSON.parse(body)]); return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hello from Gemini.' }] } }] })); }
    if (req.url.startsWith('/emails')) { mails.push({ ...JSON.parse(body), auth: req.headers.authorization }); return res.end('{"id":"m1"}'); }
    if (req.url.startsWith('/jwk')) { res.setHeader('cache-control', 'public, max-age=3600'); return res.end(JSON.stringify({ keys: [gJwk] })); }
    if (req.url.startsWith('/search')) return res.end(JSON.stringify([{ display_name: 'Rawal Enclave, Islamabad', lat: '33.62', lon: '73.11', address: { city: 'Islamabad', country_code: 'pk' } }]));
    if (req.url.startsWith('/reverse')) return res.end(JSON.stringify({ display_name: 'Street 5, Rawal Enclave, Islamabad', address: { suburb: 'Rawal Enclave', city: 'Islamabad', country_code: 'pk' } }));
    res.statusCode = 404; res.end('{}');
  });
});
await new Promise((r) => mock.listen(0, r));
const mp = mock.address().port;
Object.assign(process.env, { DATABASE_URL: BASE.replace(/\/[^/]*$/, '/nearby_test'), TOKEN_PEPPER: 'test-pepper-0123456789-abcdefgh', ALLOWED_ORIGINS: 'https://nearby.example.com', ADMIN_KEY: 'admin-secret-key', OVERPASS_URL: `http://127.0.0.1:${mp}/busy-interpreter,http://127.0.0.1:${mp}/interpreter`, NOMINATIM_URL: `http://127.0.0.1:${mp}`, NODE_ENV: 'test', ADMIN_EMAIL: 'Boss@Example.com', ADMIN_PASSWORD: 'Admin-pass-123', RESEND_API_KEY: 're_test_key', MAIL_FROM: 'Nearby <nearby@sustainablesolution360.com>', RESEND_URL: `http://127.0.0.1:${mp}/emails`, FIREBASE_KEYS_URL: `http://127.0.0.1:${mp}/jwk`, GOOGLE_KEYS_URL: `http://127.0.0.1:${mp}/jwk`, GOOGLE_CLIENT_IDS: 'web-client.apps.googleusercontent.com' });
const db = await import('../server/db.js'); const { createServer, ensureAdmin } = await import('../server/index.js');
db.connect(); await db.migrate(); await db.migrate(); await ensureAdmin(); await ensureAdmin();
const server = createServer(); await new Promise((r) => server.listen(0, r));
const URL0 = `http://127.0.0.1:${server.address().port}`;
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fails.push(m); console.log('FAIL', m); } };
const api = async (path, { method = 'GET', body, token, raw, origin, headers = {} } = {}) => {
  const r = await fetch(URL0 + path, { method, headers: { ...(raw ? { 'content-type': 'image/jpeg' } : { 'content-type': 'application/json' }), ...(token ? { authorization: 'Bearer ' + token } : {}), ...(origin ? { origin } : {}), ...headers }, body: raw || (body ? JSON.stringify(body) : undefined) });
  let j = null; const ct = r.headers.get('content-type') || ''; if (ct.includes('json')) j = await r.json(); else j = Buffer.from(await r.arrayBuffer());
  return { status: r.status, body: j, headers: r.headers };
};

let r = await api('/api/health'); ok(r.body.ok && r.body.storage === 'database', 'health + database storage fallback');
// accounts
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Ahmed', email: 'Ahmed@Example.com', password: 'secret123', phone: '0300 1234567', country: 'PK' } });
ok(r.status === 201 && r.body.token && r.body.user.email === 'ahmed@example.com' && r.body.user.phone === '+923001234567' && r.body.user.country === 'PK', 'register + normalised email/phone in country format');
const T1 = r.body.token;
r = await api('/api/auth/register', { method: 'POST', body: { name: 'X', email: 'ahmed@example.com', password: 'secret123' } }); ok(r.status === 400, 'short name rejected');
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Ahmed', email: 'ahmed@example.com', password: 'secret123' } }); ok(r.status === 409, 'duplicate email');
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Bob', email: 'bob@x.com', password: 'short' } }); ok(r.status === 400, 'weak password');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'ahmed@example.com', password: 'wrongpass' } }); ok(r.status === 401, 'wrong password');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'AHMED@example.com', password: 'secret123' } }); ok(r.status === 200 && r.body.token, 'login');
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Sana', email: 'sana@x.com', password: 'password99' } }); let T2 = r.body.token;
// email verification codes
ok(mails.length === 2 && mails[0].from === 'Nearby <nearby@sustainablesolution360.com>' && mails[0].auth === 'Bearer re_test_key' && /^\d{6} is your Nearby verification code$/.test(mails[0].subject), 'verification code emailed from nearby@sustainablesolution360.com');
r = await api('/api/config'); ok(r.body.auth.verify && r.body.auth.google && r.body.auth.reset, 'config: verification, Google and reset on');
r = await api('/api/me', { token: T1 }); ok(r.body.user.emailVerified === false, 'new account starts unverified');
r = await api('/api/uploads', { method: 'POST', raw: Buffer.alloc(200), token: T1 }); ok(r.status === 403 && r.body.error === 'verify_email', 'unverified users cannot upload or post');
r = await api('/api/auth/verify', { method: 'POST', token: T1, body: { code: '000000' === lastCode('ahmed@example.com') ? '111111' : '000000' } }); ok(r.status === 400 && r.body.error === 'bad_code', 'wrong code rejected');
r = await api('/api/auth/verify/send', { method: 'POST', token: T1 }); ok(r.body.ok && mails.length === 3, 'resend a code');
r = await api('/api/auth/verify', { method: 'POST', token: T1, body: { code: lastCode('ahmed@example.com') } }); ok(r.body.user && r.body.user.emailVerified, 'correct code verifies the email');
r = await api('/api/auth/verify', { method: 'POST', token: T2, body: { code: lastCode('sana@x.com') } }); ok(r.body.user.emailVerified, 'second user verified');
r = await api('/api/me', { token: T1 }); ok(r.body.user.name === 'Ahmed', 'me');
r = await api('/api/me'); ok(r.status === 401, 'me needs sign in');

// photo upload (signature checked, stored in DB)
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]);
r = await api('/api/uploads', { method: 'POST', raw: jpg, token: T1 }); ok(r.status === 201 && /\/api\/files\/[0-9a-f-]{36}$/.test(r.body.url), 'upload photo');
const photo = r.body.url;
r = await api('/api/uploads', { method: 'POST', raw: Buffer.from('<svg>' + 'x'.repeat(300)), token: T1 }); ok(r.status === 400, 'non-image rejected');
r = await api(photo.replace(/^.*\/api/, '/api')); ok(r.status === 200 && r.headers.get('content-type') === 'image/jpeg' && r.body.length === jpg.length, 'photo served');
r = await fetch(URL0 + '/api/uploads', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'image/jpeg' }, body: Buffer.alloc(3.5 * 1024 * 1024, 1) }).catch(() => ({ status: 413 })); ok(r.status === 413, 'too-large photo rejected');

// create listings
const base = { country: 'PK', tz: 'Asia/Karachi', kind: 'worker', category: 'electrician', name: 'Ali Electric Works', description: 'Wiring, UPS & solar', phone: '0300-1234567', whatsapp: '03001234567', address: 'Street 5', city: 'Islamabad', lat: 33.62, lng: 73.11, service_km: 15, hours: { mon: [['09:00', '18:00']], tue: [['09:00', '18:00']] }, photos: [photo] };
r = await api('/api/businesses', { method: 'POST', body: base }); ok(r.status === 401, 'add listing needs sign in');
r = await api('/api/businesses', { method: 'POST', token: T1, body: base }); ok(r.status === 201 && r.body.business.phone === '+923001234567' && r.body.business.mine, 'create worker listing');
const B1 = r.body.business.id;
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, kind: 'shop', category: 'car-wash', name: 'Sparkle Car Wash', lat: 33.63, lng: 73.12, hours: { always: true }, photos: [] } }); const B2 = r.body.business.id; ok(r.status === 201, 'create shop listing');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, lat: 999 } }); ok(r.status === 400 && /pin/.test(r.body.message), 'invalid pin rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, phone: '12' } }); ok(r.status === 400, 'invalid phone rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, category: 'nope' } }); ok(r.status === 400, 'invalid category rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, photos: ['https://evil.example/x.jpg'] } }); ok(r.status === 400, 'foreign photo URL rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, name: 'fuck shop' } }); ok(r.status === 400, 'offensive name rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, website: 'javascript:alert(1)' } }); ok(r.status === 400, 'bad website rejected');

// nearby search
r = await api('/api/nearby?lat=33.625&lng=73.115&radius=5'); ok(r.body.results.length === 2 && r.body.results[0].distance <= r.body.results[1].distance, 'nearby: both, sorted by distance');
r = await api('/api/nearby?lat=33.625&lng=73.115&radius=5&cat=car-wash'); ok(r.body.results.length === 1 && r.body.results[0].name === 'Sparkle Car Wash', 'nearby by category');
r = await api('/api/nearby?lat=33.625&lng=73.115&radius=5&q=solar'); ok(r.body.results.length >= 1 && r.body.results.some((x) => x.name === 'Ali Electric Works'), 'text search');
r = await api('/api/nearby?lat=33.70&lng=73.11&radius=2'); ok(r.body.results.some((x) => x.id === B1) && !r.body.results.some((x) => x.id === B2), 'worker reaches you within service area; far shop excluded');
r = await api('/api/nearby?lat=24.86&lng=67.0&radius=10'); ok(r.body.results.length === 0, 'other city: nothing');
r = await api('/api/nearby?lat=abc&lng=1'); ok(r.status === 400, 'bad coords');
r = await api('/api/nearby?lat=33.62&lng=73.11&q=%25%25%25'); ok(r.status === 200, 'search text with wildcards is safe');

// details, edit, pause
r = await api('/api/businesses/' + B1); ok(r.body.business.name === 'Ali Electric Works' && !r.body.business.mine && r.body.business.views === undefined, 'public detail');
r = await api('/api/businesses/' + B1, { token: T1 }); ok(r.body.business.mine && typeof r.body.business.views === 'number', 'owner sees views');
r = await api('/api/businesses/' + B1, { method: 'PATCH', token: T2, body: { name: 'Hijack' } }); ok(r.status === 403, 'others cannot edit');
r = await api('/api/businesses/' + B1, { method: 'PATCH', token: T1, body: { name: 'Ali Electric & Solar', status: 'paused' } }); ok(r.body.business.name === 'Ali Electric & Solar' && r.body.business.status === 'paused', 'owner edits + pauses');
r = await api('/api/nearby?lat=33.62&lng=73.11&radius=5'); ok(!r.body.results.some((x) => x.id === B1), 'paused listing hidden');
r = await api('/api/businesses/' + B1); ok(r.status === 404, 'paused listing not public');
r = await api('/api/businesses/' + B1, { method: 'PATCH', token: T1, body: { status: 'active' } }); ok(r.body.business.status === 'active', 'reactivate');
r = await api('/api/businesses/mine', { token: T1 }); ok(r.body.results.length === 2, 'my listings');

// reviews
r = await api(`/api/businesses/${B1}/reviews`, { method: 'POST', token: T1, body: { rating: 5 } }); ok(r.status === 400, 'cannot review own listing');
r = await api(`/api/businesses/${B1}/reviews`, { method: 'POST', token: T2, body: { rating: 4, text: 'Came on time, fair price' } }); ok(r.body.business.rating === 4 && r.body.business.reviews === 1, 'review');
r = await api(`/api/businesses/${B1}/reviews`, { method: 'POST', token: T2, body: { rating: 2, text: 'Updated' } }); ok(r.body.business.rating === 2 && r.body.business.reviews === 1, 'review update keeps one per user');
r = await api(`/api/businesses/${B1}`); ok(r.body.reviews.length === 1 && r.body.reviews[0].name === 'Sana', 'reviews shown');

// map data from OpenStreetMap (cached)
r = await api('/api/places?lat=33.6&lng=73.05&cat=car-wash'); ok(r.body.results.length === 1 && r.body.results[0].source === 'osm' && r.body.results[0].name === 'Shan Car Wash' && r.body.results[0].category === 'car-wash', 'OSM places mapped to categories (unnamed and other kinds skipped)');
ok(busyCalls === 1 && overpassCalls === 1, 'busy map server (empty answer + error remark) skipped for the next one');
r = await api('/api/places?lat=33.6&lng=73.05&cat=pharmacy'); ok(r.body.results.length === 1 && r.body.results[0].category === 'pharmacy', 'only places matching the category');
const calls = overpassCalls; r = await api('/api/places?lat=33.6001&lng=73.0501&cat=car-wash'); ok(overpassCalls === calls && r.body.results.length === 1, 'OSM results cached for nearby users');
r = await api('/api/geocode?q=Rawal%20Enclave'); ok(r.body.results[0].city === 'Islamabad' && r.body.results[0].country === 'PK', 'address search returns country');
r = await api('/api/reverse?lat=33.62&lng=73.11'); ok(r.body.label === 'Rawal Enclave, Islamabad' && r.body.country === 'PK', 'reverse geocode area label + country');

// worldwide: phone numbers, country and time zone follow the listing's country
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, country: 'US', tz: 'America/New_York', phone: '555-01', whatsapp: null, lat: 40.73, lng: -73.99, name: 'Brooklyn Plumbing' } });
ok(r.status === 400, 'too-short US number rejected');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, category: 'plumber', country: 'US', tz: 'America/New_York', phone: '(415) 555-2671', whatsapp: null, lat: 40.73, lng: -73.99, name: 'Brooklyn Plumbing' } });
ok(r.status === 201 && r.body.business.phone === '+14155552671' && r.body.business.country === 'US' && r.body.business.tz === 'America/New_York', 'US listing: phone in US format, country + time zone saved');
const BUS = r.body.business.id;
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, category: 'cafe', kind: 'shop', country: 'GB', tz: 'Not/AZone', phone: '07400 123456', whatsapp: '+44 7400 123456', lat: 51.539, lng: -0.1426, name: 'Camden Café' } });
ok(r.status === 201 && r.body.business.phone === '+447400123456' && r.body.business.whatsapp === '+447400123456' && r.body.business.tz === null, 'UK listing: UK phone format, bad time zone ignored');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, category: 'cafe', kind: 'shop', country: 'ZZ', phone: '+49 1512 3456789', whatsapp: null, lat: 52.52, lng: 13.40, name: 'Berlin Café' } });
ok(r.status === 201 && r.body.business.country === '' && r.body.business.phone === '+4915123456789', 'unknown country dropped; full international numbers still work');
r = await api('/api/businesses', { method: 'POST', token: T1, body: { ...base, country: 'US', phone: '0300 1234567', whatsapp: null } });
ok(r.status === 400, 'Pakistani local number rejected for a US listing');
r = await api('/api/nearby?lat=40.73&lng=-73.99&radius=5'); ok(r.body.results.length === 1 && r.body.results[0].name === 'Brooklyn Plumbing', 'nearby search works on another continent');
r = await api('/api/nearby?lat=51.54&lng=-0.14&radius=5'); ok(r.body.results.length === 1 && r.body.results[0].name === 'Camden Café', 'London search only shows London');
r = await api('/api/businesses/' + BUS, { method: 'PATCH', token: T1, body: { phone: '0300 1234567' } }); ok(r.status === 400, 'edit validates phone against the saved country');
r = await api('/api/businesses/' + BUS, { method: 'PATCH', token: T1, body: { phone: '(646) 412-3456' } }); ok(r.status === 200 && r.body.business.phone === '+16464123456', 'edit keeps the saved country for local numbers');
r = await api('/api/me', { method: 'PATCH', token: T1, body: { country: 'AE', phone: '050 123 4567' } }); ok(r.body.user.phone === '+971501234567' && r.body.user.country === 'AE', 'profile phone uses the profile country');
for (const id of (await api('/api/businesses/mine', { token: T1 })).body.results.filter((b) => b.country !== 'PK').map((b) => b.id)) await api('/api/businesses/' + id, { method: 'DELETE', token: T1 });

// reports + moderation
for (let i = 0; i < 5; i++) await api(`/api/businesses/${B2}/report`, { method: 'POST', body: { reason: 'Fake listing' }, headers: { 'x-forwarded-for': '10.0.0.' + i } });
r = await api('/api/nearby?lat=33.63&lng=73.12&radius=5&cat=car-wash'); ok(r.body.results.length === 0, '5 reports auto-hide a listing');
r = await api('/api/admin/reports'); ok(r.status === 403, 'admin needs key');
r = await api('/api/admin/reports', { headers: { 'x-admin-key': 'admin-secret-key' } }); ok(r.body.results[0].reports === 5, 'admin sees reports');
r = await api(`/api/admin/businesses/${B2}`, { method: 'POST', body: { status: 'active' }, headers: { 'x-admin-key': 'admin-secret-key' } });
r = await api('/api/nearby?lat=33.63&lng=73.12&radius=5&cat=car-wash'); ok(r.body.results.length === 1, 'admin restores listing');

// CORS
r = await api('/api/health', { origin: 'https://nearby.example.com' }); ok(r.headers.get('access-control-allow-origin') === 'https://nearby.example.com', 'CORS allowed origin');
r = await api('/api/businesses', { method: 'POST', token: T1, body: base, origin: 'https://evil.example' }); ok(r.status === 403, 'writes from other sites blocked');

// ---- admin panel ----
r = await api('/api/config'); ok(r.body.settings.appName === 'Nearby' && r.body.ai.search === false && !('ai' in r.body.settings), 'public config (no AI set up yet, no private settings)');
r = await api('/api/admin/stats', { token: T1 }); ok(r.status === 403, 'normal users cannot open admin');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'boss@example.com', password: 'wrong-pass-1' } }); ok(r.status === 401, 'admin wrong password');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'boss@example.com', password: 'Admin-pass-123' } }); ok(r.status === 200 && r.body.user.role === 'admin', 'admin account created from env and signs in');
const TA = r.body.token;
r = await api('/api/admin/stats', { token: TA }); ok(r.body.users.total >= 3 && r.body.listings.total >= 1 && Array.isArray(r.body.countries), 'admin dashboard stats');
// settings change the live app
r = await api('/api/admin/settings', { method: 'PUT', token: TA, body: { appName: 'Nearby Pro', brandColor: '#123abc', banner: { on: true, text: 'Eid offers this week', link: 'javascript:alert(1)' }, features: { reviews: false }, limits: { maxPhotos: 2 }, categories: { custom: [{ name: 'Solar Panels Cleaning', icon: '🔆', group: 'home', mobile: true, words: 'panel wash, solar clean' }], overrides: { mason: { name: 'Builder', icon: '🏗️' }, parking: { hidden: true }, nope: { name: 'x' } } }, popular: ['plumber', 'solar-panels-cleaning', 'fake'], junk: 'ignored' } });
ok(r.status === 200 && r.body.settings.appName === 'Nearby Pro' && r.body.settings.banner.link === '' && !('junk' in r.body.settings), 'admin saves settings (unsafe link dropped, unknown keys ignored)');
r = await api('/api/config'); const cfg = r.body.settings;
ok(cfg.appName === 'Nearby Pro' && cfg.brandColor === '#123abc' && cfg.banner.on && cfg.features.reviews === false, 'config shows the new settings to every app');
ok(cfg.categories.custom[0].id === 'solar-panels-cleaning' && cfg.categories.overrides.mason.name === 'Builder' && cfg.categories.overrides.parking.hidden && !cfg.categories.overrides.nope, 'custom + renamed + hidden categories');
ok(JSON.stringify(cfg.popular) === JSON.stringify(['plumber', 'solar-panels-cleaning']), 'popular list keeps only real categories');
r = await api('/api/businesses', { method: 'POST', token: T2, body: { ...base, category: 'solar-panels-cleaning', name: 'Sun Shine Cleaners', photos: [] } }); ok(r.status === 201 && r.body.business.category === 'solar-panels-cleaning', 'listing in a custom category');
await api('/api/businesses/' + r.body.business.id, { method: 'DELETE', token: T2 });
r = await api('/api/businesses', { method: 'POST', token: T2, body: { ...base, photos: [photo, photo, photo] } }); ok(r.status === 400 && r.body.message.includes('2 photos'), 'photo limit from settings');
r = await api(`/api/businesses/${B1}/reviews`, { method: 'POST', token: T2, body: { rating: 4 } }); ok(r.status === 403, 'reviews can be turned off');
await api('/api/admin/settings', { method: 'PUT', token: TA, body: { features: { signups: false } } });
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Late', email: 'late@example.com', password: 'secret123' } }); ok(r.status === 403, 'sign-ups can be paused');
await api('/api/admin/settings', { method: 'PUT', token: TA, body: { maintenance: { on: true, text: 'Back at 5pm' } } });
r = await api('/api/businesses', { method: 'POST', token: T2, body: base }); ok(r.status === 503 && r.body.message === 'Back at 5pm', 'maintenance blocks changes');
r = await api('/api/nearby?lat=33.63&lng=73.12&radius=5'); ok(r.status === 200, 'maintenance still allows browsing');
r = await api('/api/admin/settings', { method: 'PUT', token: TA, body: { map: { tileUrl: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=abc', attribution: '<b>© MapTiler</b>' } } });
ok(r.body.settings.map.tileUrl.includes('maptiler') && r.body.settings.map.attribution === 'b© MapTiler/b', 'admin sets map tiles (credit cleaned)');
r = await api('/api/admin/settings', { method: 'PUT', token: TA, body: { map: { tileUrl: 'javascript:alert(1)/{z}/{x}/{y}' } } }); ok(r.body.settings.map.tileUrl === '', 'unsafe tile address rejected');
r = await api('/api/admin/settings', { method: 'PUT', token: TA, body: { map: { tileUrl: 'https://tiles.example.com/no-placeholders.png' } } }); ok(r.body.settings.map.tileUrl === '', 'tile address needs {z} {x} {y}');
r = await api('/api/admin/settings/reset', { method: 'POST', token: TA }); ok(r.body.settings.appName === 'Nearby' && !r.body.settings.maintenance.on, 'reset settings to defaults');
// listings + users
r = await api('/api/admin/businesses?q=ali', { token: TA }); ok(r.body.results.length >= 1 && r.body.results[0].owner.email, 'admin searches listings');
r = await api(`/api/admin/businesses/${B1}`, { method: 'PATCH', token: TA, body: { verified: true, name: 'Ali Electric Works (Verified)', status: 'active' } }); ok(r.body.business.verified && r.body.business.name.includes('Verified'), 'admin edits and verifies a listing');
r = await api('/api/admin/users?q=sana', { token: TA }); const sana = r.body.results[0]; ok(sana && sana.email === 'sana@x.com' && typeof sana.listings === 'number', 'admin searches users');
r = await api('/api/admin/users/' + sana.id, { method: 'PATCH', token: TA, body: { banned: true } }); ok(r.body.user.banned, 'admin bans a user');
r = await api('/api/me', { token: T2 }); ok(r.status === 401, 'banned user is signed out');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'sana@x.com', password: 'password99' } }); ok(r.status === 403, 'banned user cannot sign in');
r = await api('/api/admin/users/' + sana.id, { method: 'PATCH', token: TA, body: { banned: false } });
r = await api('/api/auth/login', { method: 'POST', body: { email: 'sana@x.com', password: 'password99' } }); ok(r.status === 200, 'unbanned user signs in again'); T2 = r.body.token;
await api(`/api/admin/businesses/${B2}`, { method: 'PATCH', token: TA, body: { status: 'active' } });
const meA = (await api('/api/me', { token: TA })).body.user;
r = await api('/api/admin/users/' + meA.id, { method: 'PATCH', token: TA, body: { role: 'user' } }); ok(r.status === 400, 'admin cannot remove own admin access');
// AI keys
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'custom', label: 'Broken', model: 'm1', base_url: `http://127.0.0.1:${mp}/ai/bad`, key: 'sk-broken-000000', priority: 1 } }); ok(r.status === 201 && r.body.key.key === '••••0000', 'add AI key (only last 4 shown)');
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'openai', label: 'Main', model: 'gpt-test', base_url: `http://127.0.0.1:${mp}/ai/ok`, key: 'sk-good-key-12345678', priority: 5 } }); const K2 = r.body.key.id;
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'anthropic', model: 'claude-haiku-5-5', base_url: `http://127.0.0.1:${mp}/ai/anthropic`, key: 'sk-ant-abcdefgh' } }); const K3 = r.body.key.id;
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'gemini', model: 'gemini-x', base_url: `http://127.0.0.1:${mp}/ai/gemini`, key: 'AIza-12345678' } }); const K4 = r.body.key.id;
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'nope', model: 'x', key: 'sk-12345678' } }); ok(r.status === 400, 'unknown provider rejected');
r = await api('/api/admin/ai', { token: TA }); ok(r.body.results.length === 4 && !JSON.stringify(r.body).includes('sk-good-key'), 'AI keys listed without the secret');
const raw = (await db.pool.query('SELECT key_enc FROM ai_keys WHERE id = $1', [K2])).rows[0].key_enc; ok(!raw.includes('sk-good'), 'AI keys encrypted in the database');
r = await api(`/api/admin/ai/${K3}/test`, { method: 'POST', token: TA }); ok(r.body.ok && r.body.reply === 'Hello from Claude.' && aiCalls.at(-1)[1] === 'sk-ant-abcdefgh', 'test Anthropic key');
r = await api(`/api/admin/ai/${K4}/test`, { method: 'POST', token: TA }); ok(r.body.ok && r.body.reply === 'Hello from Gemini.', 'test Gemini key');
r = await api('/api/config'); ok(r.body.ai.search === true, 'AI turns on in the app once a key exists');
r = await api('/api/ai/search', { method: 'POST', body: { q: 'water leaking under my sink, need someone tonight', country: 'PK' } });
ok(r.status === 200 && JSON.stringify(r.body.categories) === '["plumber","ac-repair"]' && r.body.openNow && r.body.comesToYou && r.body.reply.includes('plumber'), 'AI search: falls back past a broken key, keeps only real categories');
ok(aiCalls.at(-1)[1] === 'Bearer sk-good-key-12345678', 'AI request sent with the decrypted key');
r = (await db.pool.query('SELECT last_error FROM ai_keys WHERE priority = 1')).rows[0]; ok(r.last_error && r.last_error.includes('provider down'), 'failing key error recorded for the admin');
r = await api('/api/ai/describe', { method: 'POST', body: { name: 'Cool Breeze', category: 'ac-repair' } }); ok(r.status === 401, 'AI writing needs sign-in');
r = await api('/api/ai/describe', { method: 'POST', token: T1, body: { name: 'Cool Breeze', category: 'ac-repair', notes: 'ac install, gas refill' } }); ok(r.body.text.startsWith('Expert AC repair'), 'AI writes a description');
r = await api(`/api/admin/ai/${K2}`, { method: 'PATCH', token: TA, body: { enabled: false } }); ok(r.body.key.enabled === false, 'disable an AI key');
for (const k of (await api('/api/admin/ai', { token: TA })).body.results) await api('/api/admin/ai/' + k.id, { method: 'DELETE', token: TA });
r = await api('/api/ai/search', { method: 'POST', body: { q: 'plumber please' } }); ok(r.status === 503, 'AI off when every key is removed');
// ---- problem requests, available now, featured, photo AI ----
r = await api('/api/requests', { method: 'POST', token: T2, body: { category: 'electrician', title: 'Sparks from kitchen socket', details: 'Socket sparks when I plug in the kettle', lat: 33.625, lng: 73.112, area: 'Rawal Enclave', country: 'PK', urgency: 'emergency' } });
ok(r.status === 201 && r.body.pros >= 1, 'post a request; nearby pros counted');
const RQ = r.body.request.id;
r = await api('/api/requests', { method: 'POST', token: T2, body: { category: 'nope', title: 'xx', lat: 1, lng: 1 } }); ok(r.status === 400, 'request needs a real category');
r = await api('/api/requests/counts', { token: T1 }); ok(r.body.jobs >= 1, 'pro sees a new-jobs count');
r = await api('/api/requests/nearby', { token: T1 }); const job = r.body.results.find((x) => x.id === RQ);
ok(job && job.business_id === B1 && !('lat' in job) && !('user_id' in job) && job.urgency === 'emergency', 'pro sees the job without the requester\'s contact or exact location');
r = await api(`/api/requests/${RQ}/replies`, { method: 'POST', token: T1, body: { business_id: B1, message: 'I can come in 30 minutes', price: 'Rs 1500' } }); ok(r.status === 201, 'pro replies with a price');
r = await api(`/api/requests/${RQ}/replies`, { method: 'POST', token: T1, body: { business_id: B1, message: 'again please' } }); ok(r.status === 409, 'one reply per listing');
r = await api(`/api/requests/${RQ}/replies`, { method: 'POST', token: T2, body: { business_id: B1, message: 'hello there' } }); ok(r.status === 400, 'cannot reply to own request');
r = await api('/api/requests/counts', { token: T2 }); ok(r.body.replies === 1, 'requester gets a new-reply count');
r = await api('/api/requests/mine', { token: T2 }); const rep = r.body.results.find((x) => x.id === RQ).replies[0];
ok(rep && rep.business.phone === '+923001234567' && rep.price === 'Rs 1500' && rep.new, 'requester sees the reply with the pro\'s contact');
r = await api('/api/requests/counts', { token: T2 }); ok(r.body.replies === 0, 'replies marked as seen');
r = await api('/api/requests/' + RQ, { method: 'PATCH', token: T1, body: { status: 'closed' } }); ok(r.status === 403, 'only the requester closes it');
r = await api('/api/requests/' + RQ, { method: 'PATCH', token: T2, body: { status: 'closed' } }); ok(r.body.ok, 'requester closes the request');
r = await api('/api/requests/nearby', { token: T1 }); ok(!r.body.results.some((x) => x.id === RQ), 'closed requests leave the jobs list');
r = await api('/api/requests', { method: 'POST', token: T2, body: { category: 'electrician', title: 'Fan not working', lat: 51.5, lng: -0.12, area: 'London' } });
const FAR = r.body.request.id; ok(r.body.pros === 0, 'no pros counted far away');
r = await api('/api/requests/nearby', { token: T1 }); ok(!r.body.results.some((x) => x.id === FAR), 'far requests not shown to pros');
r = await api(`/api/requests/${FAR}/replies`, { method: 'POST', token: T1, body: { business_id: B1, message: 'I can help' } }); ok(r.status === 400, 'cannot reply to a far request');
r = await api('/api/admin/requests', { token: TA }); ok(r.body.results.length >= 2 && r.body.results[0].user.email, 'admin sees requests');
r = await api('/api/admin/requests/' + FAR, { method: 'PATCH', token: TA, body: { status: 'hidden' } }); ok(r.body.ok, 'admin hides a request');
r = await api('/api/requests/mine', { token: T2 }); ok(r.body.results.some((x) => x.id === FAR && x.status === 'hidden'), 'requester still sees own hidden request');
// available now + featured
r = await api('/api/businesses/' + B1, { method: 'PATCH', token: T1, body: { available_hours: 4 } }); ok(r.body.business.available === true, 'worker marks "Available now"');
r = await api(`/api/admin/businesses/${B1}`, { method: 'PATCH', token: TA, body: { featured: true } });
r = await api('/api/nearby?lat=33.63&lng=73.12&radius=5'); const b1 = r.body.results.find((x) => x.id === B1); ok(b1.available && b1.featured, 'nearby shows available + featured');
r = await api('/api/businesses/' + B1, { method: 'PATCH', token: T1, body: { available_hours: 0 } }); ok(r.body.business.available === false, 'worker turns "Available now" off');
r = await api('/api/admin/stats', { token: TA }); ok(r.body.requests.total >= 2 && r.body.requests.replies >= 1, 'stats include requests');
// photo AI: only keys that can read photos get the image
await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'custom', model: 'text-only', base_url: `http://127.0.0.1:${mp}/ai/ok`, key: 'sk-text-only-0000', priority: 1 } });
r = await api('/api/config'); ok(r.body.ai.search && !r.body.ai.photos, 'photo help off with only a text model');
const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082', 'hex');
const img = Buffer.concat([png, Buffer.alloc(200)]).toString('base64');
r = await api('/api/ai/search', { method: 'POST', body: { q: 'what is this', image: { data: img } } }); ok(r.status === 200 && r.body.photoSkipped && r.body.categories.includes('plumber'), 'photo skipped (text answer) when no vision model');
r = await api('/api/ai/search', { method: 'POST', body: { image: { data: img } } }); ok(r.status === 503, 'photo only, no vision model: clear message');
r = await api('/api/admin/ai', { method: 'POST', token: TA, body: { provider: 'openai', model: 'gpt-vision', base_url: `http://127.0.0.1:${mp}/ai/ok`, key: 'sk-vision-12345678', priority: 50 } }); ok(r.body.key.vision === true, 'OpenAI keys read photos by default');
r = await api('/api/config'); ok(r.body.ai.photos, 'photo help turns on');
r = await api('/api/ai/search', { method: 'POST', body: { image: { data: img }, country: 'PK' } });
const sent = aiCalls.at(-1)[2];
ok(r.status === 200 && !r.body.photoSkipped && sent.model === 'gpt-vision' && Array.isArray(sent.messages[1].content) && sent.messages[1].content[1].image_url.url.startsWith('data:image/png;base64,'), 'photo sent only to the vision model');
r = await api('/api/ai/search', { method: 'POST', body: { q: 'x', image: { data: Buffer.from('not an image at all, just text'.repeat(10)).toString('base64') } } }); ok(r.status === 400, 'non-image upload rejected');
for (const k of (await api('/api/admin/ai', { token: TA })).body.results) await api('/api/admin/ai/' + k.id, { method: 'DELETE', token: TA });

// password + audit
r = await api('/api/admin/password', { method: 'POST', token: TA, body: { current: 'nope', next: 'New-admin-pass-456' } }); ok(r.status === 400, 'password change needs the current password');
r = await api('/api/admin/password', { method: 'POST', token: TA, body: { current: 'Admin-pass-123', next: 'New-admin-pass-456' } }); ok(r.body.ok, 'admin changes password');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'boss@example.com', password: 'New-admin-pass-456' } }); ok(r.status === 200, 'new admin password works');
await ensureAdmin(); r = await api('/api/auth/login', { method: 'POST', body: { email: 'boss@example.com', password: 'New-admin-pass-456' } }); ok(r.status === 200, 'restart does not reset the changed password');
r = await api('/api/admin/audit', { token: TA }); ok(r.body.results.some((a) => a.action === 'ai.add' && a.email === 'boss@example.com'), 'admin actions are logged');

// password reset by email code
let n0 = mails.length;
r = await api('/api/auth/reset/send', { method: 'POST', body: { email: 'nobody@example.com' } }); ok(r.body.ok && mails.length === n0, 'reset: same answer for unknown emails, no email sent');
r = await api('/api/auth/reset/send', { method: 'POST', body: { email: 'sana@x.com' } }); ok(r.body.ok && mails.length === n0 + 1 && mails.at(-1).subject.includes('password reset'), 'reset code emailed');
for (let i = 0; i < 5; i++) await api('/api/auth/reset', { method: 'POST', body: { email: 'sana@x.com', code: '999999' === lastCode('sana@x.com') ? '888888' : '999999', password: 'brand-new-pass' } });
r = await api('/api/auth/reset', { method: 'POST', body: { email: 'sana@x.com', code: lastCode('sana@x.com'), password: 'brand-new-pass' } }); ok(r.status === 400 && r.body.error === 'code_locked', 'code locked after 5 wrong tries');
await api('/api/auth/reset/send', { method: 'POST', body: { email: 'sana@x.com' } });
r = await api('/api/auth/reset', { method: 'POST', body: { email: 'sana@x.com', code: lastCode('sana@x.com'), password: 'brand-new-pass' } }); ok(r.status === 200 && r.body.token, 'password reset with the code');
r = await api('/api/me', { token: T2 }); ok(r.status === 401, 'reset signs out old sessions'); T2 = (await api('/api/auth/login', { method: 'POST', body: { email: 'sana@x.com', password: 'brand-new-pass' } })).body.token; ok(!!T2, 'new password works');
// Google sign-in (Firebase ID token)
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({}), country: 'PK' } }); ok(r.status === 200 && r.body.user.email === 'zara@gmail.com' && r.body.user.google && r.body.user.emailVerified && r.body.user.name === 'Zara Khan', 'Google sign-in creates a verified account');
const TG = r.body.token;
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({}) } }); ok(r.status === 200 && r.body.user.id === (await api('/api/me', { token: TG })).body.user.id, 'Google sign-in again: same account');
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({ sub: 'g-uid-ahmed', email: 'ahmed@example.com', name: 'Ahmed G' }) } }); ok(r.status === 200 && r.body.user.name === 'Ahmed' && r.body.user.google, 'Google links to an existing account with the same verified email');
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({ aud: 'other-project', iss: 'https://securetoken.google.com/other-project' }) } }); ok(r.status === 401, 'token for another Firebase project rejected');
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({ exp: Math.floor(Date.now() / 1000) - 10 }) } }); ok(r.status === 401, 'expired token rejected');
const { privateKey: evil } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
r = await api('/api/auth/google', { method: 'POST', body: { idToken: googleToken({}, { key: evil }) } }); ok(r.status === 401, 'forged signature rejected');
r = await api('/api/auth/google', { method: 'POST', body: { idToken: 'not.a.token' } }); ok(r.status === 401, 'garbage token rejected');
r = await api('/api/auth/google', { method: 'POST', body: { googleIdToken: googleToken({ iss: 'https://accounts.google.com', aud: 'web-client.apps.googleusercontent.com', sub: '1098765', email: 'zara@gmail.com' }) } }); ok(r.status === 200 && r.body.user.email === 'zara@gmail.com', 'Android Google sign-in (Google ID token) reaches the same account');
r = await api('/api/auth/google', { method: 'POST', body: { googleIdToken: googleToken({ iss: 'https://accounts.google.com', aud: 'someone-else.apps.googleusercontent.com' }) } }); ok(r.status === 401, 'Google ID token for another app rejected');
r = await api('/api/auth/login', { method: 'POST', body: { email: 'zara@gmail.com', password: '' } }); ok(r.status === 401, 'Google-only account has no password login');

// delete
r = await api('/api/businesses/' + B2, { method: 'DELETE', token: T2 }); ok(r.status === 403, 'others cannot delete');
r = await api('/api/businesses/' + B2, { method: 'DELETE', token: T1 }); ok(r.body.ok, 'owner deletes');
r = await api('/api/auth/logout', { method: 'POST', token: T2 }); r = await api('/api/me', { token: T2 }); ok(r.status === 401, 'logout ends session');

server.close(); mock.close(); await db.pool.end();
console.log(fails.length ? `${fails.length} FAILED of ${pass + fails.length}` : `ALL ${pass} SERVER CHECKS PASS`);
process.exit(fails.length ? 1 : 0);
