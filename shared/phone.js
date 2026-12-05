// Phone numbers for every country (libphonenumber metadata), stored as E.164: +923001234567, +14155552671, +447400123456.
import { parsePhoneNumberFromString, getExampleNumber } from 'libphonenumber-js/min';
import examples from 'libphonenumber-js/examples.mobile.json';

/** Typed number + the country it was typed in -> "+<country code><number>", or null if it isn't a real number. */
export function normalizePhone(raw, country = '') {
  if (!raw) return null;
  let s = String(raw).trim().slice(0, 40);
  if (s.startsWith('00')) s = '+' + s.slice(2);
  const cc = /^[A-Za-z]{2}$/.test(country || '') ? country.toUpperCase() : undefined;
  try {
    const p = parsePhoneNumberFromString(s, cc);
    if (p && p.isValid()) return p.number;
    // Allow numbers the metadata doesn't know yet, as long as they're in full international form.
    if (/^\+[1-9]\d{7,14}$/.test(s.replace(/[\s().-]/g, ''))) return s.replace(/[\s().-]/g, '');
  } catch (e) { /* not a number */ }
  return null;
}

/** "+923001234567" -> "+92 300 1234567". */
export function formatPhone(e164) {
  try { const p = parsePhoneNumberFromString(String(e164 || '')); return p ? p.formatInternational() : String(e164 || ''); } catch (e) { return String(e164 || ''); }
}

/** A local example number to show as a placeholder, e.g. "0300 1234567" in Pakistan. */
export function phoneExample(country) {
  try { const p = getExampleNumber(String(country || '').toUpperCase(), examples); return p ? p.formatNational() : '+1 555 123 4567'; } catch (e) { return '+1 555 123 4567'; }
}
