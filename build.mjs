// Builds one self-contained dist/index.html (JS, CSS, fonts inlined) + PWA files.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const clean = (v) => String(v || '').trim().replace(/\/+$/, '');
const API_URL = clean(process.env.API_URL);
const PUBLIC_URL = clean(process.env.PUBLIC_URL);
const TILE_URL = String(process.env.TILE_URL || '').trim();
const TILE_ATTR = String(process.env.TILE_ATTRIBUTION || '').trim();
if (API_URL && !/^https?:\/\//.test(API_URL)) { console.error('API_URL must start with https://'); process.exit(1); }

const js = (await esbuild.build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: ['es2020'], write: false, legalComments: 'none' })).outputFiles[0].text;
const font = (pkg, file) => fs.readFileSync(path.join(root, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64');
const fonts = [['Plus Jakarta Sans', 700, 'plus-jakarta-sans', 'plus-jakarta-sans-latin-700-normal.woff2'], ['Plus Jakarta Sans', 800, 'plus-jakarta-sans', 'plus-jakarta-sans-latin-800-normal.woff2'],
  ['Inter', 400, 'inter', 'inter-latin-400-normal.woff2'], ['Inter', 600, 'inter', 'inter-latin-600-normal.woff2'], ['Inter', 700, 'inter', 'inter-latin-700-normal.woff2']]
  .map(([f, w, pkg, file]) => `@font-face{font-family:'${f}';font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${font(pkg, file)}) format('woff2')}`).join('');
const leafletCss = fs.readFileSync(path.join(root, 'node_modules/leaflet/dist/leaflet.css'), 'utf8');
const css = fonts + (await esbuild.transform(leafletCss + '\n' + fs.readFileSync(path.join(root, 'src/style.css'), 'utf8'), { loader: 'css', minify: true })).code;
const cfg = (api) => `window.NB_API=${JSON.stringify(api)};window.NB_PUBLIC_URL=${JSON.stringify(PUBLIC_URL)};${TILE_URL ? `window.NB_TILE_URL=${JSON.stringify(TILE_URL)};` : ''}${TILE_ATTR ? `window.NB_TILE_ATTR=${JSON.stringify(TILE_ATTR)};` : ''}`;
const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const page = (pwa, api) => tpl.replace('<!--MANIFEST-->', () => (pwa ? '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png">' : ''))
  .replace('/*CSS*/', () => css).replace('/*CONFIG*/', () => cfg(api)).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
const html = page(true, API_URL);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.mkdirSync(path.join(root, 'standalone'), { recursive: true }); fs.writeFileSync(path.join(root, 'standalone/nearby.html'), page(false, API_URL));
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
// Admin panel: its own page at /admin (not inside the user app). Left out of Android builds: NO_ADMIN=1.
if (!process.env.NO_ADMIN) {
  const ajs = (await esbuild.build({ entryPoints: [path.join(root, 'src/admin-main.js')], bundle: true, minify: true, format: 'iife', target: ['es2020'], write: false, legalComments: 'none' })).outputFiles[0].text;
  fs.mkdirSync(path.join(out, 'admin'), { recursive: true });
  fs.writeFileSync(path.join(out, 'admin/index.html'), fs.readFileSync(path.join(root, 'src/admin.html'), 'utf8').replace('/*CSS*/', () => css).replace('/*CONFIG*/', () => cfg(API_URL)).replace('/*JS*/', () => ajs.replace(/<\/script/gi, '<\\/script')));
}
const version = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(root, 'src/sw.js'), 'utf8').replace('__VERSION__', version));
console.log(`API_URL: ${API_URL || '(not set)'}`);
console.log(`built dist/index.html ${(html.length / 1024).toFixed(0)} KB (js ${(js.length / 1024).toFixed(0)} KB) ${version}`);
