// Vercel function: the visitor's country from Vercel's edge network (no IP is stored or logged).
// The app calls this once on first open, so it can use the right country before the user shares a location.
export default function handler(req, res) {
  const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).send(JSON.stringify({ country: /^[A-Z]{2}$/.test(country) ? country : '' }));
}
