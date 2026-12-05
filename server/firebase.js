// Checks Google sign-in tokens from Firebase Authentication without extra packages:
// RS256 signature against Google's public keys, then audience, issuer and times.
import crypto from 'node:crypto';
import { config } from './config.js';

let keys = null; let keysUntil = 0;
async function googleKeys() {
  if (keys && Date.now() < keysUntil) return keys;
  const r = await fetch(config.firebaseKeysUrl);
  if (!r.ok) throw new Error('Could not load Google keys');
  const j = await r.json(); const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  keys = Object.fromEntries((j.keys || []).map((k) => [k.kid, k])); keysUntil = Date.now() + (m ? Number(m[1]) * 1000 : 3600000);
  return keys;
}

export async function verifyFirebaseToken(token, projectId) {
  const fail = (m) => { const e = new Error(m); e.status = 401; e.code = 'bad_token'; throw e; };
  if (!projectId) fail('Google sign-in is not set up.');
  const parts = String(token || '').split('.'); if (parts.length !== 3 || token.length > 4096) fail('Google sign-in failed. Please try again.');
  let header; let payload;
  try { header = JSON.parse(Buffer.from(parts[0], 'base64url')); payload = JSON.parse(Buffer.from(parts[1], 'base64url')); } catch { fail('Google sign-in failed. Please try again.'); }
  if (header.alg !== 'RS256' || !header.kid) fail('Google sign-in failed. Please try again.');
  let jwk = (await googleKeys())[header.kid];
  if (!jwk) { keys = null; jwk = (await googleKeys())[header.kid]; }
  if (!jwk) fail('Google sign-in failed. Please try again.');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  const now = Math.floor(Date.now() / 1000);
  if (!ok) fail('Google sign-in failed. Please try again.');
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) fail('Google sign-in is set up for another project.');
  if (!(payload.exp > now) || payload.iat > now + 300 || (payload.auth_time && payload.auth_time > now + 300) || !payload.sub) fail('Google sign-in expired. Please try again.');
  if (!payload.email) fail('Your Google account has no email address.');
  return { uid: payload.sub, email: String(payload.email).toLowerCase(), emailVerified: !!payload.email_verified, name: payload.name || '', picture: payload.picture || '' };
}
