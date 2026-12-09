// Checks Google sign-in tokens from Firebase Authentication without extra packages:
// RS256 signature against Google's public keys, then audience, issuer and times.
import crypto from 'node:crypto';
import { config } from './config.js';

const keyCache = new Map(); // url -> { keys, until }
async function googleKeys(url, fresh = false) {
  const c = keyCache.get(url);
  if (c && !fresh && Date.now() < c.until) return c.keys;
  const r = await fetch(url);
  if (!r.ok) throw new Error('Could not load Google keys');
  const j = await r.json(); const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  const keys = Object.fromEntries((j.keys || []).map((k) => [k.kid, k]));
  keyCache.set(url, { keys, until: Date.now() + (m ? Number(m[1]) * 1000 : 3600000) });
  return keys;
}
async function checkSignature(parts, header, url, fail) {
  if (header.alg !== 'RS256' || !header.kid) fail('Google sign-in failed. Please try again.');
  let jwk = (await googleKeys(url))[header.kid];
  if (!jwk) jwk = (await googleKeys(url, true))[header.kid];
  if (!jwk) fail('Google sign-in failed. Please try again.');
  if (!crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'))) fail('Google sign-in failed. Please try again.');
}
function decode(token, fail) {
  const parts = String(token || '').split('.'); if (parts.length !== 3 || token.length > 4096) fail('Google sign-in failed. Please try again.');
  try { return { parts, header: JSON.parse(Buffer.from(parts[0], 'base64url')), payload: JSON.parse(Buffer.from(parts[1], 'base64url')) }; } catch { return fail('Google sign-in failed. Please try again.'); }
}

/** Google ID token from Android's Credential Manager ("Sign in with Google"): aud is our web client ID. */
export async function verifyGoogleIdToken(token, clientIds) {
  const fail = (m) => { const e = new Error(m); e.status = 401; e.code = 'bad_token'; throw e; };
  if (!clientIds.length) fail('Google sign-in is not set up.');
  const { parts, header, payload } = decode(token, fail);
  await checkSignature(parts, header, config.googleKeysUrl, fail);
  const now = Math.floor(Date.now() / 1000);
  if (!clientIds.includes(payload.aud) || !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) fail('Google sign-in is set up for another app.');
  if (!(payload.exp > now) || payload.iat > now + 300 || !payload.sub) fail('Google sign-in expired. Please try again.');
  if (!payload.email) fail('Your Google account has no email address.');
  return { uid: 'google:' + payload.sub, email: String(payload.email).toLowerCase(), emailVerified: payload.email_verified === true || payload.email_verified === 'true', name: payload.name || '', picture: payload.picture || '' };
}

export async function verifyFirebaseToken(token, projectId) {
  const fail = (m) => { const e = new Error(m); e.status = 401; e.code = 'bad_token'; throw e; };
  if (!projectId) fail('Google sign-in is not set up.');
  const { parts, header, payload } = decode(token, fail);
  await checkSignature(parts, header, config.firebaseKeysUrl, fail);
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) fail('Google sign-in is set up for another project.');
  if (!(payload.exp > now) || payload.iat > now + 300 || (payload.auth_time && payload.auth_time > now + 300) || !payload.sub) fail('Google sign-in expired. Please try again.');
  if (!payload.email) fail('Your Google account has no email address.');
  return { uid: payload.sub, email: String(payload.email).toLowerCase(), emailVerified: !!payload.email_verified, name: payload.name || '', picture: payload.picture || '' };
}
