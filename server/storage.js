// Photo storage: Cloudflare R2 when configured, otherwise PostgreSQL (so the app always works).
import crypto from 'node:crypto';
import { config, r2Enabled } from './config.js';
import { pool } from './db.js';

let s3 = null;
async function client() {
  if (s3) return s3;
  const { S3Client } = await import('@aws-sdk/client-s3');
  s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${config.r2.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey },
  });
  return s3;
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Checks the real file signature, not just the declared type.
export function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export async function putImage(buf, ownerId) {
  const mime = sniff(buf);
  if (!mime) throw Object.assign(new Error('Please upload a JPG, PNG or WebP photo.'), { status: 400 });
  const id = crypto.randomUUID();
  if (r2Enabled()) {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    const key = `photos/${new Date().toISOString().slice(0, 7)}/${id}.${EXT[mime]}`;
    await (await client()).send(new PutObjectCommand({ Bucket: config.r2.bucket, Key: key, Body: buf, ContentType: mime, CacheControl: 'public, max-age=31536000, immutable' }));
    return `${config.r2.publicUrl}/${key}`;
  }
  await pool.query('INSERT INTO files (id, owner_id, mime, bytes) VALUES ($1,$2,$3,$4)', [id, ownerId, mime, buf]);
  return `${config.publicApiUrl}/api/files/${id}`;
}

export async function getFile(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { rows } = await pool.query('SELECT mime, bytes FROM files WHERE id = $1', [id]);
  return rows[0] || null;
}

// Only photo URLs that this server produced may be attached to a listing.
export function ownPhotoUrl(url) {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (r2Enabled() && url.startsWith(config.r2.publicUrl + '/photos/')) return true;
  return /\/api\/files\/[0-9a-f-]{36}$/.test(url) && (!config.publicApiUrl || url.startsWith(config.publicApiUrl + '/api/files/') || url.startsWith('/api/files/'));
}
