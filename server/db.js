// PostgreSQL pool + migrations.
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

export let pool = null;
export function connect(url = config.databaseUrl) {
  pool = new pg.Pool({ connectionString: url, max: 12, ssl: config.dbSsl ? { rejectUnauthorized: false } : undefined, idleTimeoutMillis: 30000 });
  pool.on('error', (e) => console.error('pg pool error', e.message));
  return pool;
}

export async function migrate() {
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), 'migrations');
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock(737373)');
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      await c.query('BEGIN');
      try { await c.query(fs.readFileSync(path.join(dir, f), 'utf8')); await c.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]); await c.query('COMMIT'); console.log('migrated', f); } catch (e) { await c.query('ROLLBACK'); throw e; }
    }
  } finally { await c.query('SELECT pg_advisory_unlock(737373)').catch(() => {}); c.release(); }
}
