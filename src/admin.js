// Admin panel (the separate /admin page): everything the owner can change without a new build. Settings are saved on the
// server and every web visitor and every Android install picks them up on its next start.
import { CATEGORIES, CAT, GROUPS, BASE_CATEGORY_IDS, catIcon } from '../shared/categories.js';
import { countryProfile, countryName } from '../shared/countries.js';
import { setSession } from './api.js';

const TABS = [
  ['dash', '📊', 'Dashboard'], ['app', '🎨', 'App & branding'], ['features', '🔧', 'Features & limits'], ['cats', '🗂️', 'Categories'],
  ['listings', '🏪', 'Listings'], ['requests', '📣', 'Requests'], ['users', '👥', 'Users'], ['reports', '⚑', 'Reports'], ['ai', '✨', 'AI models'],
  ['pages', '📄', 'Pages'], ['advanced', '🧩', 'Advanced'], ['security', '🔒', 'Security'],
];
const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const put = (o, path, v) => { const ks = path.split('.'); let a = o; for (const k of ks.slice(0, -1)) { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; } a[ks.at(-1)] = v; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const when = (d) => (d ? new Date(d).toLocaleString() : '—');

export function viewAdmin(ctx) {
  const { view, esc, toast, sheet, closeSheet, api, session, render, setConfig, cfg } = ctx;
  let $ = (s, r = view) => r.querySelector(s); let $$ = (s, r = view) => [...r.querySelectorAll(s)];

  if (!session.token || session.user?.role !== 'admin') {
    view.innerHTML = `<div class="wrap"><div class="auth"><h1>🛠 Admin sign in</h1>${session.token ? `<p class="err">You're signed in as ${esc(session.user?.email || '')}, which is not an admin account. Sign in with the admin email below.</p>` : '<p class="muted">Only the app owner can open this page.</p>'}
      <form id="adf" novalidate><div class="field"><label for="ad-e">Admin email</label><input class="inp" id="ad-e" type="email" autocomplete="username" required></div>
      <div class="field"><label for="ad-p">Password</label><input class="inp" id="ad-p" type="password" autocomplete="current-password" required></div>
      <p class="err" id="ad-err" hidden></p><button class="btn primary wide" type="submit">Sign in to admin</button></form></div></div>`;
    $('#adf').onsubmit = async (e) => {
      e.preventDefault(); const btn = $('#adf button'); const err = $('#ad-err'); err.hidden = true; btn.disabled = true;
      try {
        const r = await api('/api/auth/login', { method: 'POST', body: { email: $('#ad-e').value, password: $('#ad-p').value } });
        if (r.user.role !== 'admin') { err.hidden = false; err.textContent = 'This account is not an admin.'; btn.disabled = false; return; }
        setSession(r.token, r.user); render();
      } catch (ex) { err.hidden = false; err.textContent = ex.message; btn.disabled = false; }
    };
    return;
  }

  const tab = (location.hash.replace(/^#\/?(admin\/)?/, '').split('/')[0] || 'dash').split('?')[0];
  view.innerHTML = `<div class="admin"><aside class="adnav">${TABS.map(([id, ic, name]) => `<a href="#/${id}" class="${id === tab ? 'on' : ''}"><span>${ic}</span>${name}</a>`).join('')}<a href="/" target="_blank" rel="noopener">↗ Open the app</a><button type="button" class="adout" data-signout>↩ Sign out</button></aside>
    <section class="adbody" id="adbody"><div class="adloading"><span class="spin"></span> Loading…</div></section></div>`;
  const body = $('#adbody');
  view.querySelector('[data-signout]').onclick = async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* offline */ } setSession(null, null); render(); };
  // lookups stay inside this page's body, so a slow tab finishing after the admin moved on can't touch the new page
  $ = (s, r = body) => r.querySelector(s); $$ = (s, r = body) => [...r.querySelectorAll(s)];
  const fail = (e) => {
    if (e && e.status === 401) { render(); return; } // signed out: show the sign-in form
    body.innerHTML = `<div class="box aderr"><h2>⚠️ Couldn't load this page</h2><p>${esc(e && e.message ? e.message : String(e))}</p>
      <p class="muted" style="font-size:13px">Server: ${esc(window.NB_API || '(not set: add API_URL in Vercel and redeploy)')}${e && e.status ? ` · error ${e.status}` : ''}${e && e.code ? ` · ${esc(e.code)}` : ''}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" data-retry>Try again</button><a class="btn" href="${esc((window.NB_API || '') + '/api/health')}" target="_blank" rel="noopener">Check server</a></div></div>`;
    const r = body.querySelector('[data-retry]'); if (r) r.onclick = () => render();
  };
  const head = (title, sub = '', right = '') => `<div class="adhead"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${right}</div>`;

  // ---------- settings editor shared by several tabs ----------
  let S = null;
  async function loadSettings() { const r = await api('/api/admin/settings'); S = r.settings; return r; }
  async function saveSettings(btn, patch) {
    btn && (btn.disabled = true);
    try { const r = await api('/api/admin/settings', { method: 'PUT', body: patch || S }); S = r.settings; setConfig(S); toast('Saved. The website and the Android app pick this up within a minute.', 'ok'); return true; }
    catch (e) { toast(e.message, 'bad'); return false; } finally { btn && (btn.disabled = false); }
  }
  const field = (path, label, opts = {}) => {
    const v = get(S, path);
    if (opts.type === 'bool') return `<div class="field"><div class="row" style="justify-content:space-between;gap:12px"><span><b>${label}</b>${opts.help ? `<br><small class="muted">${opts.help}</small>` : ''}</span><button type="button" class="switch ${v ? 'on' : ''}" data-k="${path}" data-t="bool" role="switch" aria-checked="${!!v}" aria-label="${esc(label)}" style="flex:none"></button></div></div>`;
    if (opts.type === 'area') return `<div class="field"><label>${label}</label><textarea class="inp" data-k="${path}" rows="${opts.rows || 4}" maxlength="${opts.max || 20000}" placeholder="${esc(opts.ph || '')}">${esc(v ?? '')}</textarea>${opts.help ? `<small>${opts.help}</small>` : ''}</div>`;
    if (opts.type === 'select') return `<div class="field"><label>${label}</label><select class="inp" data-k="${path}">${opts.options.map(([val, l]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    return `<div class="field"><label>${label}</label><input class="inp" data-k="${path}" type="${opts.type || 'text'}" value="${esc(v ?? '')}" ${opts.min != null ? `min="${opts.min}"` : ''} ${opts.max ? `max="${opts.max}"` : ''} maxlength="${opts.maxlen || 300}" placeholder="${esc(opts.ph || '')}">${opts.help ? `<small>${opts.help}</small>` : ''}</div>`;
  };
  const bindFields = (root) => {
    $$('[data-k]', root).forEach((el) => {
      if (el.dataset.t === 'bool') el.onclick = () => { const v = !get(S, el.dataset.k); put(S, el.dataset.k, v); el.classList.toggle('on', v); el.setAttribute('aria-checked', v); };
      else el.addEventListener('input', () => put(S, el.dataset.k, el.type === 'number' ? Number(el.value) : el.value));
    });
  };
  const saveBar = () => '<div class="adsave"><button class="btn primary" data-save>Save changes</button></div>';
  const bindSave = () => { const b = $('[data-save]'); if (b) b.onclick = () => saveSettings(b); };

  const tabs = {
    async dash() {
      const d = await api('/api/admin/stats');
      const tile = (n, l, sub = '') => `<div class="tile"><b>${Number(n).toLocaleString()}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
      body.innerHTML = head('Dashboard', `Signed in as ${esc(session.user.email)}`) + `<div class="tiles">
        ${tile(d.users.total, 'Users', `+${d.users.week} this week`)}${tile(d.listings.active, 'Live listings', `${d.listings.total} total · +${d.listings.week} this week`)}
        ${tile(d.listings.views, 'Listing views')}${tile(d.reviews.total, 'Reviews')}${tile(d.reports.open, 'Reported listings', d.reports.open ? '<a href="#/reports">Review now</a>' : '')}
        ${tile(d.requests.open, 'Open requests', `${d.requests.total} total · ${d.requests.replies} replies`)}${tile(d.listings.verified, 'Verified listings')}${tile(d.listings.hidden, 'Hidden listings')}${tile(d.ai.enabled, 'AI keys on', `${d.ai.uses} AI answers`)}</div>
        <div class="adgrid"><div class="box"><h2>Listings by country</h2>${d.countries.length ? d.countries.map((c) => `<div class="barrow"><span>${countryProfile(c.country).flag} ${esc(countryName(c.country))}</span><b>${c.n}</b></div>`).join('') : '<p class="muted">No listings yet.</p>'}</div>
        <div class="box"><h2>Top categories</h2>${d.categories.length ? d.categories.map((c) => `<div class="barrow"><span>${catIcon(c.category)} ${esc(ctx.catName(c.category) || c.category)}</span><b>${c.n}</b></div>`).join('') : '<p class="muted">No listings yet.</p>'}</div></div>`;
    },

    async app() {
      await loadSettings(); S.map = S.map || { tileUrl: '', attribution: '' }; S.ads = S.ads || {};
      body.innerHTML = head('App & branding', 'Name, colours, texts and the announcement bar. Changes reach the website and the Android app within a minute, no new build needed.') + `<div class="box">
        ${field('appName', 'App name', { maxlen: 40 })}${field('tagline', 'Tagline (browser tab and share text)', { maxlen: 80 })}
        <div class="field"><label>Brand colour</label><div class="row" style="gap:10px"><input type="color" data-k="brandColor" value="${esc(S.brandColor)}" style="width:56px;height:44px;border:0;background:none"><span class="muted">${esc(S.brandColor)}</span></div></div>
        ${field('heroTitle', 'Home title', { maxlen: 60 })}${field('heroHighlight', 'Home title, coloured part', { maxlen: 40 })}${field('heroText', 'Home subtitle', { maxlen: 200 })}
        ${field('whatsappGreeting', 'WhatsApp greeting', { maxlen: 200, help: '{name} = business name, {app} = app name' })}${field('contactEmail', 'Contact email shown in the app', { type: 'email', maxlen: 120 })}</div>
        <div class="box"><h2>Announcement bar</h2>${field('banner.on', 'Show the announcement bar', { type: 'bool' })}${field('banner.text', 'Text', { maxlen: 200, ph: 'e.g. Ramadan timings: many shops open after Iftar' })}${field('banner.link', 'Link (optional)', { maxlen: 300, ph: 'https://… or #/c/restaurant' })}
        ${field('banner.tone', 'Style', { type: 'select', options: [['info', 'Brand colour'], ['ok', 'Green'], ['warn', 'Orange (warning)']] })}</div>
        <div class="box"><h2>Map tiles</h2><p class="muted" style="margin-top:0">Leave empty to use free OpenStreetMap tiles. For heavy traffic, paste a provider's address, e.g. MapTiler: <code>https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=YOUR_KEY</code></p>
          ${field('map.tileUrl', 'Tile address (https, with {z} {x} {y})', { maxlen: 400, ph: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=…' })}${field('map.attribution', 'Credit shown on the map', { maxlen: 200, ph: '© MapTiler © OpenStreetMap contributors' })}
          <small class="muted">The key in this address is visible to visitors (that's normal for map tiles); restrict it to your domains in the provider's dashboard.</small></div>
        <div class="box"><h2>Ads in the Android app (Google AdMob)</h2><p class="muted" style="margin-top:0">The website shows no ads. Changes reach the app within a minute. AdMob app ID (built into the app): <code>ca-app-pub-3753880887983252~9484238110</code></p>
          ${field('ads.enabled', 'Show ads in the app', { type: 'bool' })}${field('ads.testMode', 'Test mode (Google test ads; use while testing on your own phone)', { type: 'bool' })}
          ${field('ads.bannerId', 'Banner ad unit (bottom of Explore)', { maxlen: 100, ph: 'ca-app-pub-…/…' })}${field('ads.nativeId', 'Native ad unit (inside result lists)', { maxlen: 100, ph: 'ca-app-pub-…/…' })}${field('ads.interstitialId', 'Full-screen ad unit (after publishing a listing or a job)', { maxlen: 100, ph: 'ca-app-pub-…/…' })}
          ${field('ads.nativeEvery', 'One native ad after every N results (0 = none)', { type: 'number', min: 0, max: 50 })}${field('ads.interstitialMinutes', 'At most one full-screen ad every N minutes (0 = none)', { type: 'number', min: 0, max: 1440 })}
          <small class="muted">Leave a unit empty to turn that ad type off. Never tap your own live ads — turn on test mode instead.</small></div>
        <div class="box"><h2>Maintenance mode</h2>${field('maintenance.on', 'Turn on maintenance mode', { type: 'bool', help: 'Visitors see the message below. You can still use the admin panel.' })}${field('maintenance.text', 'Message', { type: 'area', rows: 2, max: 300 })}</div>${saveBar()}`;
      bindFields(body); bindSave();
    },

    async features() {
      await loadSettings();
      S.firebase = S.firebase || {};
      body.innerHTML = head('Features & limits', 'Turn parts of the app on or off and set limits.') + `<div class="box"><h2>Sign-in</h2>
        ${field('features.googleSignIn', '"Continue with Google"', { type: 'bool', help: 'Uses your Firebase project below. Add your website in Firebase → Authentication → Settings → Authorized domains.' })}
        ${field('features.emailVerification', 'Verify emails with a 6-digit code', { type: 'bool', help: 'Needs RESEND_API_KEY and MAIL_FROM on the server. Users verify before listing, posting requests or reviewing.' })}
        ${field('firebase.apiKey', 'Firebase apiKey', { maxlen: 200 })}${field('firebase.authDomain', 'Firebase authDomain', { maxlen: 200, ph: 'your-project.firebaseapp.com' })}${field('firebase.projectId', 'Firebase projectId', { maxlen: 200 })}${field('firebase.appId', 'Firebase appId', { maxlen: 200 })}</div>
        <div class="box"><h2>Features</h2>
        ${field('features.signups', 'New sign-ups', { type: 'bool' })}${field('features.listings', 'People can add listings', { type: 'bool' })}${field('features.reviews', 'Reviews', { type: 'bool' })}
        ${field('features.mapListings', 'Show OpenStreetMap places', { type: 'bool', help: 'Places from the public map, next to listings added in the app.' })}
        ${field('features.aiSearch', 'AI search ("describe your problem")', { type: 'bool', help: 'Needs at least one AI key in AI models.' })}${field('features.aiWrite', 'AI writes business descriptions', { type: 'bool' })}
        ${field('features.aiPhotos', 'AI reads photos of problems', { type: 'bool', help: 'Needs an AI key marked "Reads photos".' })}${field('features.requests', 'Requests: people post a problem, nearby pros reply', { type: 'bool' })}
        ${field('features.availableNow', '"Available now" badge for businesses and workers', { type: 'bool' })}</div>
        <div class="box"><h2>Limits</h2>${field('limits.maxPhotos', 'Photos per listing', { type: 'number', min: 1, max: 12 })}${field('limits.maxListingsPerUser', 'Listings per user', { type: 'number', min: 1, max: 500 })}
        ${field('limits.autoHideReports', 'Hide a listing automatically after this many reports', { type: 'number', min: 1, max: 100 })}${field('limits.aiSearchesPerHour', 'AI searches per visitor per hour (0 = off)', { type: 'number', min: 0, max: 1000 })}
        ${field('limits.requestsPerDay', 'Requests a user can post per day', { type: 'number', min: 0, max: 100 })}${field('limits.requestRadiusKm', 'Requests reach pros within (km, or their own travel distance if larger)', { type: 'number', min: 1, max: 100 })}</div>
        <div class="box"><h2>AI instructions</h2>${field('ai.instructions', 'Extra instructions added to every AI request', { type: 'area', rows: 3, max: 2000, ph: 'e.g. Always answer in simple English. Prefer workers who come to the home.' })}</div>${saveBar()}`;
      bindFields(body); bindSave();
    },

    async cats() {
      await loadSettings();
      const ov = S.categories.overrides; const custom = S.categories.custom;
      const row = (c) => { const o = ov[c.id] || {}; return `<div class="catrow ${o.hidden ? 'off' : ''}" data-id="${c.id}"><input class="inp ic" data-f="icon" value="${esc(o.icon || '')}" placeholder="${esc(c.icon)}" maxlength="8" aria-label="Icon">
        <input class="inp" data-f="name" value="${esc(o.name || '')}" placeholder="${esc(c.name)}" maxlength="40" aria-label="Name"><label class="chk"><input type="checkbox" data-f="hidden" ${o.hidden ? 'checked' : ''}> Hide</label>
        <label class="chk"><input type="checkbox" data-f="popular" ${S.popular.includes(c.id) ? 'checked' : ''}> Popular</label>${c.custom ? `<button class="btn sm" data-del="${c.id}" style="color:var(--danger)">Delete</button>` : ''}</div>`; };
      const groups = GROUPS.map((g) => `<div class="grp">${g.icon} ${g.name}</div>${CATEGORIES.filter((c) => c.group === g.id).map(row).join('')}`).join('');
      body.innerHTML = head('Categories', 'Rename any category, change its icon, hide it, choose the Popular list, or add new ones. Leave a box empty to keep the default (and the local name for each country).') + `
        <div class="box"><h2>Add a category</h2><div class="adform"><input class="inp" id="nc-icon" placeholder="Icon, e.g. 🔆" maxlength="8" style="max-width:110px"><input class="inp" id="nc-name" placeholder="Name, e.g. Solar panel cleaning" maxlength="40">
          <select class="inp" id="nc-group">${GROUPS.map((g) => `<option value="${g.id}">${g.icon} ${g.name}</option>`).join('')}</select><label class="chk"><input type="checkbox" id="nc-mobile"> Workers go to customers</label>
          <input class="inp" id="nc-words" placeholder="Search words, comma-separated (any language)"><input class="inp" id="nc-osm" placeholder="OpenStreetMap tags (optional), e.g. shop=solar"><button class="btn primary" id="nc-add">Add category</button></div></div>
        <p class="muted" style="font-size:13px">Popular: ${S.popular.length ? `${S.popular.length} chosen` : 'automatic for each region'}. Tick "Popular" on up to 16 categories to set your own list.</p>
        <div class="box">${groups}</div>${saveBar()}`;
      $$('.catrow').forEach((r) => {
        const id = r.dataset.id;
        $$('[data-f]', r).forEach((el) => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => {
          if (el.dataset.f === 'popular') { S.popular = S.popular.filter((x) => x !== id); if (el.checked) S.popular.push(id); return; }
          const o = { ...(ov[id] || {}) }; if (el.type === 'checkbox') { if (el.checked) o.hidden = true; else delete o.hidden; r.classList.toggle('off', el.checked); } else if (el.value.trim()) o[el.dataset.f] = el.value.trim(); else delete o[el.dataset.f];
          if (Object.keys(o).length) ov[id] = o; else delete ov[id];
        }));
      });
      $$('[data-del]').forEach((b) => (b.onclick = async () => { S.categories.custom = custom.filter((c) => c.id !== b.dataset.del); delete ov[b.dataset.del]; S.popular = S.popular.filter((x) => x !== b.dataset.del); if (await saveSettings(b)) tabs.cats(); }));
      $('#nc-add').onclick = async (e) => {
        const name = $('#nc-name').value.trim(); if (name.length < 2) { toast('Enter a name for the category', 'bad'); return; }
        S.categories.custom = [...custom, { name, icon: $('#nc-icon').value.trim() || '📍', group: $('#nc-group').value, mobile: $('#nc-mobile').checked, words: $('#nc-words').value, osm: $('#nc-osm').value }];
        if (await saveSettings(e.target)) tabs.cats();
      };
      bindSave();
    },

    async listings() {
      const qs = new URLSearchParams(location.hash.split('?')[1] || '');
      body.innerHTML = head('Listings', 'Search, edit, verify, hide or delete any listing.') + `<div class="adform"><input class="inp" id="lq" placeholder="Name, phone, city or owner email" value="${esc(qs.get('q') || '')}">
        <select class="inp" id="ls" style="max-width:180px">${[['', 'All'], ['active', 'Live'], ['paused', 'Paused'], ['hidden', 'Hidden'], ['reported', 'Reported'], ['verified', 'Verified'], ['featured', 'Featured']].map(([v, l]) => `<option value="${v}" ${qs.get('status') === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" id="lgo">Search</button></div><div id="lres"><div class="skel"></div></div>`;
      const load = async () => {
        const r = await api(`/api/admin/businesses?q=${encodeURIComponent($('#lq').value)}&status=${$('#ls').value}`);
        $('#lres').innerHTML = r.results.length ? r.results.map((b) => `<div class="adcard" data-id="${b.id}"><div class="adcard-main"><b>${catIcon(b.category)} ${esc(b.name)}</b> ${b.verified ? '<span class="verified">✔</span>' : ''} ${b.featured ? '<span class="badge feat">⭐ Featured</span>' : ''}
          <small>${esc(ctx.catName(b.category))} · ${b.country ? countryProfile(b.country).flag + ' ' : ''}${esc(b.city || '')} · ${esc(b.phone)} · ${b.views} views${b.reports ? ` · <span class="closed">⚑ ${b.reports} reports</span>` : ''}</small>
          <small>Owner: ${esc(b.owner.name)} (${esc(b.owner.email)}) · <span class="${b.status === 'active' ? 'open' : 'closed'}">${b.status}</span></small></div>
          <div class="adacts"><a class="btn sm" href="/#/p/${b.id}" target="_blank" rel="noopener">Open</a><button class="btn sm" data-act="edit">Edit</button><button class="btn sm" data-act="verify">${b.verified ? 'Unverify' : 'Verify'}</button><button class="btn sm" data-act="feature">${b.featured ? 'Unfeature' : '⭐ Feature'}</button>
          <button class="btn sm" data-act="${b.status === 'hidden' ? 'active' : 'hidden'}">${b.status === 'hidden' ? 'Restore' : 'Hide'}</button><button class="btn sm" data-act="delete" style="color:var(--danger)">Delete</button></div></div>`).join('') : '<p class="muted">No listings found.</p>';
        $('#lres').onclick = async (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const card = b.closest('[data-id]'); const id = card.dataset.id; const it = r.results.find((x) => x.id === id);
          const act = b.dataset.act;
          if (act === 'delete') { if (!confirmSheet(`Delete "${it.name}"?`, 'This cannot be undone.', async () => { await api('/api/admin/businesses/' + id, { method: 'DELETE' }); toast('Deleted'); load(); })) return; return; }
          if (act === 'edit') return editListing(it, load);
          try { await api('/api/admin/businesses/' + id, { method: 'PATCH', body: act === 'verify' ? { verified: !it.verified } : act === 'feature' ? { featured: !it.featured } : { status: act } }); toast('Updated', 'ok'); load(); } catch (ex) { toast(ex.message, 'bad'); }
        };
      };
      $('#lgo').onclick = load; $('#lq').onkeydown = (e) => { if (e.key === 'Enter') load(); }; $('#ls').onchange = load;
      await load();
    },

    async requests() {
      const r = await api('/api/admin/requests');
      body.innerHTML = head('Requests', 'Problems people posted for nearby pros. Hide anything that breaks the rules.') + (r.results.length ? r.results.map((x) => `<div class="adcard" data-id="${x.id}"><div class="adcard-main"><b>${catIcon(x.category)} ${esc(x.title)}</b>
        <small>${esc(ctx.catName(x.category))} · ${esc(x.area)} ${x.country ? countryProfile(x.country).flag : ''} · ${x.urgency} · <span class="${x.status === 'open' ? 'open' : 'closed'}">${x.status}</span> · ${x.replies} replies · ${when(x.created_at)}</small>
        <small>${esc(x.details)}</small><small>By ${esc(x.user.name)} (${esc(x.user.email)})</small></div>
        <div class="adacts">${x.status === 'hidden' ? '<button class="btn sm" data-act="open">Restore</button>' : '<button class="btn sm" data-act="hidden">Hide</button>'}<button class="btn sm" data-act="delete" style="color:var(--danger)">Delete</button></div></div>`).join('') : '<div class="empty"><span class="big">📣</span><b>No requests yet</b></div>');
      body.onclick = async (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('[data-id]').dataset.id;
        try { if (b.dataset.act === 'delete') await api('/api/admin/requests/' + id, { method: 'DELETE' }); else await api('/api/admin/requests/' + id, { method: 'PATCH', body: { status: b.dataset.act } }); toast('Done', 'ok'); tabs.requests(); } catch (ex) { toast(ex.message, 'bad'); }
      };
    },

    async users() {
      body.innerHTML = head('Users', 'Make admins, suspend or delete accounts. Suspending signs the user out and hides their listings.') + `<div class="adform"><input class="inp" id="uq" placeholder="Name, email or phone"><button class="btn" id="ugo">Search</button></div><div id="ures"><div class="skel"></div></div>`;
      const load = async () => {
        const r = await api('/api/admin/users?q=' + encodeURIComponent($('#uq').value));
        $('#ures').innerHTML = r.results.map((u) => `<div class="adcard" data-id="${u.id}"><div class="adcard-main"><b>${esc(u.name)} ${u.role === 'admin' ? '<span class="badge own">Admin</span>' : ''} ${u.google ? '<span class="badge osm">Google</span>' : ''} ${u.emailVerified ? '<span class="badge live">✓ Email verified</span>' : '<span class="badge soon">Email not verified</span>'} ${u.banned ? '<span class="badge osm" style="color:var(--danger)">Suspended</span>' : ''}</b>
          <small>${esc(u.email)}${u.phone ? ' · ' + esc(u.phone) : ''}${u.country ? ' · ' + countryProfile(u.country).flag : ''} · ${u.listings} listings · joined ${new Date(u.created_at).toLocaleDateString()}</small></div>
          <div class="adacts"><a class="btn sm" href="#/listings?q=${encodeURIComponent(u.email)}">Listings</a>${u.id === session.user.id ? '<span class="muted" style="font-size:13px">This is you</span>' : `<button class="btn sm" data-act="role">${u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
          ${u.emailVerified ? '' : '<button class="btn sm" data-act="verify">Mark verified</button>'}<button class="btn sm" data-act="ban">${u.banned ? 'Unsuspend' : 'Suspend'}</button><button class="btn sm" data-act="delete" style="color:var(--danger)">Delete</button>`}</div></div>`).join('') || '<p class="muted">No users found.</p>';
        $('#ures').onclick = async (e) => {
          const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('[data-id]').dataset.id; const u = r.results.find((x) => x.id === id);
          if (b.dataset.act === 'delete') return confirmSheet(`Delete ${u.email}?`, 'Their account, listings and reviews are deleted for good.', async () => { await api('/api/admin/users/' + id, { method: 'DELETE' }); toast('User deleted'); load(); });
          try { await api('/api/admin/users/' + id, { method: 'PATCH', body: b.dataset.act === 'role' ? { role: u.role === 'admin' ? 'user' : 'admin' } : b.dataset.act === 'verify' ? { emailVerified: true } : { banned: !u.banned } }); toast('Updated', 'ok'); load(); } catch (ex) { toast(ex.message, 'bad'); }
        };
      };
      $('#ugo').onclick = load; $('#uq').onkeydown = (e) => { if (e.key === 'Enter') load(); };
      await load();
    },

    async reports() {
      const r = await api('/api/admin/reports');
      body.innerHTML = head('Reports', 'Listings that people reported. Restoring clears the reports.') + (r.results.length ? r.results.map((b) => `<div class="adcard" data-id="${b.id}"><div class="adcard-main"><b>${esc(b.name)}</b> <small>${esc(ctx.catName(b.category))} · ${esc(b.phone)} · <span class="${b.status === 'active' ? 'open' : 'closed'}">${b.status}</span> · ${b.reports} reports</small>
        <small>${b.items.slice(0, 5).map((x) => esc(x.reason)).join(' · ')}</small></div><div class="adacts"><a class="btn sm" href="/#/p/${b.id}" target="_blank" rel="noopener">Open</a><button class="btn sm" data-act="active">Restore</button><button class="btn sm" data-act="hidden">Hide</button><button class="btn sm" data-act="delete" style="color:var(--danger)">Delete</button></div></div>`).join('') : '<div class="empty"><span class="big">✅</span><b>No reports</b></div>');
      body.onclick = async (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('[data-id]').dataset.id;
        try { if (b.dataset.act === 'delete') await api('/api/admin/businesses/' + id, { method: 'DELETE' }); else await api('/api/admin/businesses/' + id, { method: 'PATCH', body: { status: b.dataset.act } }); toast('Done', 'ok'); tabs.reports(); } catch (ex) { toast(ex.message, 'bad'); }
      };
    },

    async ai() {
      const r = await api('/api/admin/ai'); const P = r.providers;
      body.innerHTML = head('AI models', 'Add API keys for any AI provider. The app uses enabled keys in priority order (lowest number first) and moves to the next one if a provider fails. Keys are encrypted on the server and never shown again.') + `
        <div class="box"><h2>Add a key</h2><div class="adform"><select class="inp" id="ai-p">${Object.entries(P).map(([id, p]) => `<option value="${id}">${esc(p.name)}</option>`).join('')}</select>
          <input class="inp" id="ai-m" placeholder="Model"><input class="inp" id="ai-b" placeholder="Base URL (only for Other / custom endpoints)"><input class="inp" id="ai-k" type="password" autocomplete="off" placeholder="API key">
          <input class="inp" id="ai-l" placeholder="Label (optional)"><label class="chk"><input type="checkbox" id="ai-v"> Reads photos</label><input class="inp" id="ai-pr" type="number" min="1" max="1000" value="10" style="max-width:110px" aria-label="Priority"><button class="btn primary" id="ai-add">Add key</button></div>
          <small class="muted">Model names change often. Check the provider's website for the current model name and edit it here at any time.</small></div>
        <div id="ai-list">${r.results.length ? r.results.map((k) => `<div class="adcard" data-id="${k.id}"><div class="adcard-main"><b>${esc(k.providerName)}${k.label ? ' · ' + esc(k.label) : ''}</b> <small>Model <input class="inp sm" data-f="model" value="${esc(k.model)}"> · Priority <input class="inp sm" data-f="priority" type="number" value="${k.priority}" style="width:80px"> · Key ${esc(k.key)} · <label class="chk" style="display:inline-flex"><input type="checkbox" data-f="vision" ${k.vision ? 'checked' : ''}> Reads photos</label></small>
          <small>${k.uses} answers · last used ${when(k.last_used)}${k.last_error ? ` · <span class="closed">Last error: ${esc(k.last_error)}</span>` : ''}</small><small class="ai-test"></small></div>
          <div class="adacts"><button class="switch ${k.enabled ? 'on' : ''}" data-act="toggle" aria-label="Enabled" role="switch" aria-checked="${k.enabled}"></button><button class="btn sm" data-act="test">Test</button><button class="btn sm" data-act="save">Save</button><button class="btn sm" data-act="rekey">New key</button><button class="btn sm" data-act="delete" style="color:var(--danger)">Remove</button></div></div>`).join('') : '<div class="empty"><span class="big">✨</span><b>No AI keys yet</b><p>Add one above to turn on AI search and AI writing in the app.</p></div>'}</div>`;
      const fill = () => { const p = P[$('#ai-p').value]; $('#ai-m').value = p.model; $('#ai-v').checked = !!p.vision; $('#ai-b').placeholder = p.base ? `Default: ${p.base}` : 'Base URL, e.g. https://api.example.com/v1 (required)'; };
      $('#ai-p').onchange = fill; fill();
      $('#ai-add').onclick = async (e) => {
        e.target.disabled = true;
        try { await api('/api/admin/ai', { method: 'POST', body: { provider: $('#ai-p').value, model: $('#ai-m').value, base_url: $('#ai-b').value, key: $('#ai-k').value, label: $('#ai-l').value, vision: $('#ai-v').checked, priority: +$('#ai-pr').value } }); toast('Key added. Press Test to check it.', 'ok'); refreshConfig(); tabs.ai(); }
        catch (ex) { toast(ex.message, 'bad'); e.target.disabled = false; }
      };
      $('#ai-list').onclick = async (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const card = b.closest('[data-id]'); const id = card.dataset.id; const k = r.results.find((x) => x.id === id);
        try {
          if (b.dataset.act === 'toggle') { await api('/api/admin/ai/' + id, { method: 'PATCH', body: { enabled: !k.enabled } }); refreshConfig(); return tabs.ai(); }
          if (b.dataset.act === 'save') { await api('/api/admin/ai/' + id, { method: 'PATCH', body: { model: $('[data-f="model"]', card).value, priority: +$('[data-f="priority"]', card).value, vision: $('[data-f="vision"]', card).checked } }); toast('Saved', 'ok'); return tabs.ai(); }
          if (b.dataset.act === 'test') { const out = $('.ai-test', card); out.innerHTML = '<span class="spin"></span> Testing…'; const t = await api(`/api/admin/ai/${id}/test`, { method: 'POST' }); out.innerHTML = t.ok ? `<span class="open">✓ Works (${t.ms} ms): ${esc(t.reply)}</span>` : `<span class="closed">✗ ${esc(t.error)}</span>`; return; }
          if (b.dataset.act === 'rekey') {
            const el = sheet('<h2>Replace API key</h2><div class="field"><input class="inp" id="rk" type="password" autocomplete="off" placeholder="New API key"></div><button class="btn primary wide" data-a="ok">Save new key</button>', { onAction: async (a) => { if (a !== 'ok') return; try { await api('/api/admin/ai/' + id, { method: 'PATCH', body: { key: el.querySelector('#rk').value } }); closeSheet(); toast('Key replaced', 'ok'); tabs.ai(); } catch (ex) { toast(ex.message, 'bad'); } } });
            return;
          }
          if (b.dataset.act === 'delete') return confirmSheet('Remove this AI key?', 'The app stops using it straight away.', async () => { await api('/api/admin/ai/' + id, { method: 'DELETE' }); toast('Removed'); refreshConfig(); tabs.ai(); });
        } catch (ex) { toast(ex.message, 'bad'); }
      };
    },

    async pages() {
      await loadSettings();
      const help = 'Leave empty to use the built-in text. Simple formatting: # Heading, ## Subheading, - list item, **bold**, [link text](https://…).';
      body.innerHTML = head('Pages', help) + `<div class="box">${field('pages.about', 'About', { type: 'area', rows: 8 })}${field('pages.privacy', 'Privacy policy', { type: 'area', rows: 10 })}${field('pages.terms', 'Terms of use', { type: 'area', rows: 10 })}</div>${saveBar()}`;
      bindFields(body); bindSave();
    },

    async advanced() {
      const r = await loadSettings();
      body.innerHTML = head('Advanced', 'Every setting as JSON. Unknown keys and invalid values are ignored when you save.') + `<div class="box"><textarea class="inp mono" id="js" rows="22" spellcheck="false">${esc(JSON.stringify(S, null, 2))}</textarea><p class="err" id="js-e" hidden></p>
        <div class="row" style="gap:10px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="js-save">Save JSON</button><button class="btn" id="js-reset" style="color:var(--danger)">Reset everything to defaults</button></div></div>`;
      void r;
      $('#js-save').onclick = async (e) => { let v; try { v = JSON.parse($('#js').value); } catch (ex) { const x = $('#js-e'); x.hidden = false; x.textContent = 'This is not valid JSON: ' + ex.message; return; } $('#js-e').hidden = true; if (await saveSettings(e.target, v)) tabs.advanced(); };
      $('#js-reset').onclick = () => confirmSheet('Reset all settings?', 'App name, colours, texts, categories, features and pages go back to the defaults. Listings, users and AI keys are not touched.', async () => { const x = await api('/api/admin/settings/reset', { method: 'POST' }); setConfig(x.settings); toast('Settings reset'); tabs.advanced(); });
    },

    async security() {
      const a = await api('/api/admin/audit');
      body.innerHTML = head('Security', 'Change your admin password and see what admins changed.') + `<div class="box"><h2>Change password</h2>
        <div class="field"><label for="pw-c">Current password</label><input class="inp" id="pw-c" type="password" autocomplete="current-password"></div>
        <div class="field"><label for="pw-n">New password</label><input class="inp" id="pw-n" type="password" autocomplete="new-password" minlength="10"><small>At least 10 characters. Other devices are signed out.</small></div>
        <button class="btn primary" id="pw-go">Change password</button></div>
        <div class="box"><h2>Admin activity</h2>${a.results.length ? a.results.map((x) => `<div class="barrow"><span><b>${esc(x.action)}</b> <small class="muted">${esc(x.email || 'admin key')}</small></span><small class="muted">${when(x.created_at)}</small></div>`).join('') : '<p class="muted">Nothing yet.</p>'}</div>`;
      $('#pw-go').onclick = async (e) => { e.target.disabled = true; try { await api('/api/admin/password', { method: 'POST', body: { current: $('#pw-c').value, next: $('#pw-n').value } }); toast('Password changed', 'ok'); $('#pw-c').value = ''; $('#pw-n').value = ''; } catch (ex) { toast(ex.message, 'bad'); } e.target.disabled = false; };
    },
  };

  function confirmSheet(title, text, fn) {
    sheet(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><button class="btn wide" style="color:#fff;background:var(--danger);border:0" data-a="yes">Yes, continue</button>`, { onAction: async (a) => { if (a !== 'yes') return; try { await fn(); closeSheet(); } catch (e) { toast(e.message, 'bad'); } } });
    return false;
  }
  function editListing(it, done) {
    const el = sheet(`<h2>Edit listing</h2>
      <div class="field"><label>Name</label><input class="inp" id="e-n" value="${esc(it.name)}" maxlength="60"></div>
      <div class="field"><label>Category</label><select class="inp" id="e-c">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === it.category ? 'selected' : ''}>${esc(ctx.catName(c.id))}</option>`).join('')}</select></div>
      <div class="field"><label>Phone</label><input class="inp" id="e-p" value="${esc(it.phone)}"></div>
      <div class="field"><label>WhatsApp</label><input class="inp" id="e-w" value="${esc(it.whatsapp || '')}"></div>
      <div class="field"><label>Address</label><input class="inp" id="e-a" value="${esc(it.address || '')}" maxlength="160"></div>
      <div class="field"><label>Description</label><textarea class="inp" id="e-d" maxlength="600">${esc(it.description || '')}</textarea></div>
      <p class="err" id="e-err" hidden></p><button class="btn primary wide" data-a="save">Save</button>`, {
      onAction: async (a) => {
        if (a !== 'save') return;
        try { await api('/api/admin/businesses/' + it.id, { method: 'PATCH', body: { name: el.querySelector('#e-n').value, category: el.querySelector('#e-c').value, phone: el.querySelector('#e-p').value, whatsapp: el.querySelector('#e-w').value || null, address: el.querySelector('#e-a').value, description: el.querySelector('#e-d').value } }); closeSheet(); toast('Listing saved', 'ok'); done(); }
        catch (e) { const x = el.querySelector('#e-err'); x.hidden = false; x.textContent = e.message; }
      },
    });
  }
  function refreshConfig() { api('/api/config').then((j) => { cfg.ai = j.ai; }).catch(() => {}); }
  void BASE_CATEGORY_IDS; void CAT; void clone;

  (tabs[tab] || tabs.dash)().catch(fail);
}
