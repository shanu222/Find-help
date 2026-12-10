// Environment configuration.
const env = process.env;
const prod = env.NODE_ENV === 'production';
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  prod,
  port: +(env.PORT || 8080),
  databaseUrl: env.DATABASE_URL || '',
  dbSsl: env.PGSSL === 'true',
  tokenPepper: env.TOKEN_PEPPER || (prod ? '' : 'dev-only-pepper-change-me-please'),
  allowedOrigins: list(env.ALLOWED_ORIGINS || (prod ? '' : '*')),
  adminKey: env.ADMIN_KEY || '',
  adminEmail: String(env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD || '',
  aiKeysSecret: env.AI_KEYS_SECRET || '',
  // Emails through Resend (verification and password reset codes)
  resendKey: env.RESEND_API_KEY || '',
  mailFrom: env.MAIL_FROM || '',
  mailReplyTo: env.MAIL_REPLY_TO || '',
  resendUrl: env.RESEND_URL || 'https://api.resend.com/emails',
  googleKeysUrl: env.GOOGLE_KEYS_URL || 'https://www.googleapis.com/oauth2/v3/certs',
  // OAuth client IDs whose Google ID tokens are accepted (the web client ID used by the Android app)
  googleClientIds: (env.GOOGLE_CLIENT_IDS || '202186714147-evkfc235tcp5onkbkcecrpfq8clbddrs.apps.googleusercontent.com').split(',').map((x) => x.trim()).filter(Boolean),
  firebaseKeysUrl: env.FIREBASE_KEYS_URL || 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  trustProxy: env.TRUST_PROXY !== 'false',
  publicApiUrl: (env.PUBLIC_API_URL || '').replace(/\/+$/, ''),
  // Cloudflare R2 (S3-compatible). If not set, photos are stored in PostgreSQL.
  r2: {
    accountId: env.R2_ACCOUNT_ID || '',
    accessKeyId: env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: env.R2_SECRET_ACCESS_KEY || '',
    bucket: env.R2_BUCKET || '',
    publicUrl: (env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  },
  // one or more Overpass servers, comma-separated; tried in order
  overpassHedgeMs: Number(env.OVERPASS_HEDGE_MS) || 6000,
  overpassUrl: env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  nominatimUrl: (env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, ''),
  contactEmail: env.CONTACT_EMAIL || 'support@example.com',
  osmCacheDays: +(env.OSM_CACHE_DAYS || 7),
};
export const r2Enabled = () => !!(config.r2.accountId && config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.bucket && config.r2.publicUrl);

export function checkConfig() {
  const missing = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.tokenPepper || config.tokenPepper.length < 24) missing.push('TOKEN_PEPPER (at least 24 characters)');
  if (prod && !config.allowedOrigins.length) missing.push('ALLOWED_ORIGINS');
  if (missing.length) { console.error('Missing required environment variables: ' + missing.join(', ')); process.exit(1); }
  if (!r2Enabled()) console.log('Cloudflare R2 not configured: photos are stored in PostgreSQL.');
}

export function originAllowed(origin) {
  if (!origin) return true;
  if (config.allowedOrigins.includes('*')) return true;
  return config.allowedOrigins.some((o) => o === origin || (o.startsWith('*.') && origin.endsWith(o.slice(1))));
}
