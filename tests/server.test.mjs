// Backend tests against a real PostgreSQL and a mock OpenStreetMap service.
import pg from 'pg';
import http from 'node:http';
const BASE = process.env.TEST_DATABASE_URL || 'postgres://postgres:pw@localhost:5499/postgres';
const admin = new pg.Client({ connectionString: BASE }); await admin.connect();
await admin.query('DROP DATABASE IF EXISTS findhelp_test'); await admin.query('CREATE DATABASE findhelp_test'); await admin.end();

// mock Overpass + Nominatim
let overpassCalls = 0;
const mock = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/interpreter')) { overpassCalls++; return res.end(JSON.stringify({ elements: [
      { type: 'node', id: 1, lat: 33.6000, lon: 73.0500, tags: { name: 'Shan Car Wash', amenity: 'car_wash', phone: '+92 51 1234567', 'addr:street': 'Main Road' } },
      { type: 'way', id: 2, center: { lat: 33.6010, lon: 73.0510 }, tags: { name: 'Pak Pharmacy', amenity: 'pharmacy', opening_hours: '24/7' } },
      { type: 'node', id: 3, lat: 33.6, lon: 73.05, tags: { amenity: 'car_wash' } },
    ] })); }
    if (req.url.startsWith('/search')) return res.end(JSON.stringify([{ display_name: 'Rawal Enclave, Islamabad', lat: '33.62', lon: '73.11', address: { city: 'Islamabad', country_code: 'pk' } }]));
    if (req.url.startsWith('/reverse')) return res.end(JSON.stringify({ display_name: 'Street 5, Rawal Enclave, Islamabad', address: { suburb: 'Rawal Enclave', city: 'Islamabad', country_code: 'pk' } }));
    res.statusCode = 404; res.end('{}');
  });
});
await new Promise((r) => mock.listen(0, r));
const mp = mock.address().port;
Object.assign(process.env, { DATABASE_URL: BASE.replace(/\/[^/]*$/, '/findhelp_test'), TOKEN_PEPPER: 'test-pepper-0123456789-abcdefgh', ALLOWED_ORIGINS: 'https://findhelp.example.com', ADMIN_KEY: 'admin-secret-key', OVERPASS_URL: `http://127.0.0.1:${mp}/interpreter`, NOMINATIM_URL: `http://127.0.0.1:${mp}`, NODE_ENV: 'test' });
const db = await import('../server/db.js'); const { createServer } = await import('../server/index.js');
db.connect(); await db.migrate(); await db.migrate();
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
r = await api('/api/auth/register', { method: 'POST', body: { name: 'Sana', email: 'sana@x.com', password: 'password99' } }); const T2 = r.body.token;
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
r = await api('/api/places?lat=33.6&lng=73.05&cat=car-wash'); ok(r.body.results.length === 2 && r.body.results[0].source === 'osm' && r.body.results[0].name === 'Shan Car Wash' && r.body.results[0].category === 'car-wash', 'OSM places mapped to categories (unnamed skipped)');
const calls = overpassCalls; r = await api('/api/places?lat=33.6001&lng=73.0501&cat=car-wash'); ok(overpassCalls === calls && r.body.results.length === 2, 'OSM results cached for nearby users');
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
r = await api('/api/health', { origin: 'https://findhelp.example.com' }); ok(r.headers.get('access-control-allow-origin') === 'https://findhelp.example.com', 'CORS allowed origin');
r = await api('/api/businesses', { method: 'POST', token: T1, body: base, origin: 'https://evil.example' }); ok(r.status === 403, 'writes from other sites blocked');

// delete
r = await api('/api/businesses/' + B2, { method: 'DELETE', token: T2 }); ok(r.status === 403, 'others cannot delete');
r = await api('/api/businesses/' + B2, { method: 'DELETE', token: T1 }); ok(r.body.ok, 'owner deletes');
r = await api('/api/auth/logout', { method: 'POST', token: T2 }); r = await api('/api/me', { token: T2 }); ok(r.status === 401, 'logout ends session');

server.close(); mock.close(); await db.pool.end();
console.log(fails.length ? `${fails.length} FAILED of ${pass + fails.length}` : `ALL ${pass} SERVER CHECKS PASS`);
process.exit(fails.length ? 1 : 0);
