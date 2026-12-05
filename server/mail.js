// Emails (verification and reset codes) through Resend. The sender only needs the domain verified in Resend:
// any address on it works, e.g. nearby@sustainablesolution360.com, so no extra subdomain is needed.
import { config } from './config.js';

export const mailEnabled = () => !!(config.resendKey && config.mailFrom);

export async function sendMail({ to, subject, html, text }) {
  if (!mailEnabled()) { if (!config.prod) console.log(`[mail not configured] to ${to}: ${subject}\n${text}`); return { skipped: true }; }
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(config.resendUrl, { method: 'POST', signal: ctl.signal, headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: config.mailFrom, to: [to], subject, html, text, ...(config.mailReplyTo ? { reply_to: config.mailReplyTo } : {}) }) });
    if (!r.ok) { const body = await r.text(); throw new Error(`email failed: ${r.status} ${body.slice(0, 200)}`); }
    return r.json();
  } finally { clearTimeout(t); }
}

const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** A simple branded email with a big code. */
export function codeEmail({ appName, color, code, purpose, minutes }) {
  const what = purpose === 'reset' ? 'reset your password' : 'verify your email';
  const subject = purpose === 'reset' ? `${code} is your ${appName} password reset code` : `${code} is your ${appName} verification code`;
  const text = `Your ${appName} code to ${what} is ${code}.\nIt expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f8f7;font-family:Arial,Helvetica,sans-serif;color:#10201b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8f7;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border-radius:18px;padding:28px">
<tr><td style="font-size:22px;font-weight:800;color:${escH(color)}">${escH(appName)}</td></tr>
<tr><td style="padding-top:18px;font-size:16px;line-height:1.5">Use this code to ${what}:</td></tr>
<tr><td style="padding:18px 0"><div style="font-size:34px;letter-spacing:10px;font-weight:800;background:#f0f5f3;border-radius:12px;padding:16px;text-align:center">${escH(code)}</div></td></tr>
<tr><td style="font-size:14px;color:#6b7c76;line-height:1.5">It expires in ${minutes} minutes. If you didn't ask for this code, you can ignore this email; nobody can sign in without it.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text };
}
