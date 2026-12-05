// Settings saved in PostgreSQL (cached in memory) + encryption for AI keys.
import crypto from 'node:crypto';
import { pool } from './db.js';
import { config } from './config.js';
import { DEFAULT_SETTINGS, cleanSettings } from '../shared/settings.js';
import { applyCategorySettings, BASE_CATEGORY_IDS } from '../shared/categories.js';

let cache = null; let loadedAt = 0;
export async function getSettings() {
  if (cache && Date.now() - loadedAt < 15000) return cache;
  const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'app'");
  cache = cleanSettings(rows[0]?.value || {}, DEFAULT_SETTINGS, BASE_CATEGORY_IDS); loadedAt = Date.now();
  applyCategorySettings(cache.categories);
  return cache;
}
export async function saveSettings(input) {
  const current = await getSettings();
  const next = cleanSettings(input, current, BASE_CATEGORY_IDS);
  await pool.query("INSERT INTO settings (key, value, updated_at) VALUES ('app', $1, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [JSON.stringify(next)]);
  cache = next; loadedAt = Date.now(); applyCategorySettings(next.categories);
  return next;
}
export async function resetSettings() { await pool.query("DELETE FROM settings WHERE key = 'app'"); cache = null; return getSettings(); }

// AES-256-GCM with a key derived from AI_KEYS_SECRET (or TOKEN_PEPPER). Keys never leave the server.
const encKey = () => crypto.createHash('sha256').update('nearby-ai-keys:' + (config.aiKeysSecret || config.tokenPepper)).digest();
export function encrypt(text) {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
}
export function decrypt(blob) {
  const [v, iv, tag, data] = String(blob).split(':'); if (v !== 'v1') throw new Error('bad key format');
  const d = crypto.createDecipheriv('aes-256-gcm', encKey(), Buffer.from(iv, 'base64')); d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
}
