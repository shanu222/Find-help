// AI providers. The admin adds API keys for any of these in the admin panel; requests try the enabled
// keys in priority order and fall back to the next one if a provider fails.
import { pool } from './db.js';
import { decrypt } from './store.js';

// vision: whether the default model can read photos (the admin can change this per key).
export const PROVIDERS = {
  openai: { name: 'OpenAI (ChatGPT)', style: 'openai', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini', vision: true },
  anthropic: { name: 'Anthropic (Claude)', style: 'anthropic', base: 'https://api.anthropic.com/v1', model: 'claude-haiku-5-5', vision: true },
  gemini: { name: 'Google Gemini', style: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', vision: true },
  groq: { name: 'Groq', style: 'openai', base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  mistral: { name: 'Mistral', style: 'openai', base: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
  deepseek: { name: 'DeepSeek', style: 'openai', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  xai: { name: 'xAI (Grok)', style: 'openai', base: 'https://api.x.ai/v1', model: 'grok-3-mini' },
  openrouter: { name: 'OpenRouter (many models)', style: 'openai', base: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', vision: true },
  together: { name: 'Together AI', style: 'openai', base: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  perplexity: { name: 'Perplexity', style: 'openai', base: 'https://api.perplexity.ai', model: 'sonar' },
  custom: { name: 'Other (OpenAI-compatible)', style: 'openai', base: '', model: '' },
};

async function post(url, headers, body, ms = 25000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctl.signal });
    const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch { /* not json */ }
    if (!r.ok) throw new Error(`${r.status} ${(j.error && (j.error.message || j.error)) || text.slice(0, 160)}`);
    return j;
  } catch (e) { if (e.name === 'AbortError') throw new Error('timed out'); throw e; } finally { clearTimeout(t); }
}

/** One request to one key row. Returns the reply text. */
export async function callOne(row, { system, user, maxTokens = 500, json = false, image = null }) {
  const p = PROVIDERS[row.provider] || PROVIDERS.custom;
  const base = String(row.base_url || p.base).replace(/\/+$/, ''); const key = decrypt(row.key_enc); const model = row.model || p.model;
  if (!base) throw new Error('No base URL set');
  if (p.style === 'anthropic') {
    const j = await post(`${base}/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: image ? [{ type: 'image', source: { type: 'base64', media_type: image.mime, data: image.data } }, { type: 'text', text: user }] : user }] });
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  }
  if (p.style === 'gemini') {
    const j = await post(`${base}/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key }, { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: image ? [{ inline_data: { mime_type: image.mime, data: image.data } }, { text: user }] : [{ text: user }] }], generationConfig: { maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) } });
    return (j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('');
  }
  const j = await post(`${base}/chat/completions`, { Authorization: `Bearer ${key}`, ...(row.provider === 'openrouter' ? { 'X-Title': 'Nearby' } : {}) }, { model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: image ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.data}` } }] : user }] });
  return j.choices?.[0]?.message?.content || '';
}

export async function aiAvailable() {
  const { rows } = await pool.query('SELECT bool_or(true) AS any, bool_or(vision) AS vision FROM ai_keys WHERE enabled');
  return { any: !!rows[0]?.any, vision: !!rows[0]?.vision };
}

/** Tries every enabled key by priority until one answers. */
export async function callAI(opts) {
  let { rows } = await pool.query('SELECT * FROM ai_keys WHERE enabled ORDER BY priority ASC, id ASC');
  if (!rows.length) { const e = new Error('AI is not set up yet.'); e.status = 503; throw e; }
  if (opts.image) { rows = rows.filter((r) => r.vision); if (!rows.length) { const e = new Error('No AI model that can read photos is set up.'); e.status = 503; e.code = 'no_vision'; throw e; } }
  let last = null;
  for (const row of rows) {
    try {
      const text = await callOne(row, opts);
      if (!text.trim()) throw new Error('empty reply');
      pool.query('UPDATE ai_keys SET uses = uses + 1, last_used = now(), last_error = NULL WHERE id = $1', [row.id]).catch(() => {});
      return { text, provider: row.provider, model: row.model };
    } catch (e) {
      last = e; pool.query('UPDATE ai_keys SET last_error = $2 WHERE id = $1', [row.id, String(e.message).slice(0, 300)]).catch(() => {});
    }
  }
  const e = new Error('The AI assistant is busy. Please try again.'); e.status = 503; e.cause = last; throw e;
}

/** First {...} block in a reply, parsed. */
export function parseJson(text) {
  const s = String(text || ''); const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
