// Exports the shared categories, search words and country rules to the Android app (assets/catalog.json),
// so the website and the app always use the same 193 categories. Run: node android/tools/gen-catalog.mjs
import fs from 'node:fs';
import { CATEGORIES, GROUPS, SYN } from '../../shared/categories.js';
import { CURRENCY } from '../../shared/countries.js';
const src = fs.readFileSync(new URL('../../shared/countries.js', import.meta.url), 'utf8');
const grab = (name) => { const m = new RegExp(`const ${name} = new Set\\((\\[[^\\]]*\\])\\)`).exec(src); return JSON.parse(m[1].replace(/'/g, '"')); };
const objLit = (name) => { const m = new RegExp(`const ${name} = (\\{[\\s\\S]*?\\n\\});`).exec(src); return Function(`return ${m[1]}`)(); };
const out = {
  groups: GROUPS,
  categories: CATEGORIES.map((c) => ({ id: c.id, name: c.name, icon: c.icon, group: c.group, mobile: !!c.mobile, words: SYN[c.id] || [] })),
  currency: CURRENCY,
  miles: grab('MILES'),
  regions: { southAsia: grab('SOUTH_ASIA'), northAmerica: grab('NORTH_AMERICA'), uk: grab('UK_STYLE'), gulf: grab('GULF') },
  names: objLit('NAMES'),
  popular: objLit('POPULAR'),
};
fs.writeFileSync(new URL('../app/src/main/assets/catalog.json', import.meta.url), JSON.stringify(out));
console.log('catalog.json:', out.categories.length, 'categories,', Object.keys(out.currency).length, 'countries');
