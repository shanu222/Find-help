// Seeds a few listings (Pakistan + London) through the API for the browser test.
const API = process.argv[2] || 'http://localhost:8198';
const call = async (path, body, token) => {
  const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(path + ' ' + JSON.stringify(j)); return j;
};
const { token } = await call('/api/auth/register', { name: 'Seed Owner', email: 'seed@example.com', password: 'password123', country: 'PK' });
// verify the email when the server sends codes (test mail server on port 8199)
if (process.env.MAIL_MOCK !== '0') {
  try { const m = await (await fetch('http://127.0.0.1:8199/mail/last?to=seed@example.com')).json(); if (m.code) await call('/api/auth/verify', { code: m.code }, token); } catch (e) { /* no mail mock */ }
}
const week = { mon: [['09:00', '21:00']], tue: [['09:00', '21:00']], wed: [['09:00', '21:00']], thu: [['09:00', '21:00']], fri: [['09:00', '21:00']], sat: [['10:00', '18:00']], sun: [] };
const pk = { country: 'PK', tz: 'Asia/Karachi', hours: week, city: 'Islamabad' };
const list = [
  { ...pk, kind: 'worker', category: 'electrician', name: 'Ali Electric Works', description: 'Wiring, UPS and solar installation', phone: '0300 1234567', whatsapp: '0300 1234567', address: 'Street 5, Rawal Enclave', lat: 33.6262, lng: 73.1112, service_km: 15 },
  { ...pk, kind: 'shop', category: 'restaurant', name: 'Monal Karahi House', description: 'Famous chicken karahi and BBQ', phone: '051 5551234', address: 'Lehtrar Road', lat: 33.6240, lng: 73.1080, price_level: 2 },
  { ...pk, kind: 'shop', category: 'car-wash', name: 'Sparkle Car Wash', description: 'Wash, wax and interior cleaning', phone: '0321 7654321', address: 'Park Road', lat: 33.6270, lng: 73.1130 },
  { country: 'GB', tz: 'Europe/London', hours: week, city: 'London', kind: 'worker', category: 'plumber', name: 'Camden Plumbing Co', description: 'Leaks, boilers and bathrooms', phone: '07400 123456', address: 'Camden High Street', lat: 51.5395, lng: -0.1430, service_km: 10 },
];
for (const b of list) await call('/api/businesses', b, token);
console.log('seeded', list.length);
