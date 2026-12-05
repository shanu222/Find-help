"""Browser test of the admin panel: sign in, branding, banner, features, categories, AI keys + AI features,
listings, users, pages, maintenance, and that changes reach a fresh visitor (like an Android install)."""
import os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:4501/')
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@test.example'); ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'Admin-e2e-pass-1')
AI_BASE = os.environ.get('AI_BASE', 'http://127.0.0.1:8199/ai')
SHOTS = os.environ.get('SHOTS', '/tmp/q-shots'); os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
GEO = {'latitude': 33.6250, 'longitude': 73.1100}
passed = 0; failed = []
def check(c, m):
    global passed
    if c: passed += 1
    else: failed.append(m); print('FAIL', m)
def wait_for(pg, js, t=12000):
    try: pg.wait_for_function(js, timeout=t); return True
    except Exception: return False

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    errors = []
    def ctx(w=1366, h=900):
        c = b.new_context(viewport={'width': w, 'height': h}, geolocation=GEO, permissions=['geolocation'], locale='en-PK', timezone_id='Asia/Karachi')
        pg = c.new_page(); pg.on('pageerror', lambda e: (errors.append(str(e)), print('PAGEERR', pg.url, str(e)[:300]))); return c, pg
    def visitor(path='#/'):
        c, v = ctx(400, 860); v.goto(URL + path); return c, v

    c, pg = ctx()
    pg.goto(URL + 'admin/')
    check(wait_for(pg, "!!document.querySelector('#adf')"), 'admin page asks for sign-in')
    pg.fill('#ad-e', ADMIN_EMAIL); pg.fill('#ad-p', 'wrong-password'); pg.click('#adf button')
    check(wait_for(pg, "!document.querySelector('#ad-err').hidden"), 'wrong admin password rejected')
    pg.fill('#ad-p', ADMIN_PASSWORD); pg.click('#adf button')
    check(wait_for(pg, "document.querySelectorAll('.tile').length >= 8"), 'admin signs in and sees the dashboard')
    check(wait_for(pg, "document.body.innerText.includes('Pakistan')"), 'dashboard shows listings by country')
    pg.screenshot(path=f'{SHOTS}/a1-dashboard.png')

    # branding + banner
    pg.goto(URL + 'admin/#/app'); wait_for(pg, "!!document.querySelector('[data-k=appName]')")
    pg.fill('[data-k=appName]', 'Nearby Test'); pg.fill('[data-k=heroTitle]', 'Get help'); pg.fill('[data-k=heroHighlight]', 'fast')
    pg.evaluate("const i=document.querySelector('[data-k=brandColor]'); i.value='#6a1b9a'; i.dispatchEvent(new Event('input'))")
    pg.click('[data-k="banner.on"]'); pg.fill('[data-k="banner.text"]', 'Welcome to our new app!')
    pg.fill('[data-k="map.tileUrl"]', 'https://tiles.example.com/{z}/{x}/{y}.png?key=test'); pg.fill('[data-k="map.attribution"]', '© Example Maps')
    pg.click('[data-save]'); check(wait_for(pg, "document.querySelector('#toasts').innerText.includes('Saved')"), 'branding saved')
    check(wait_for(pg, "document.querySelector('[data-appname]').textContent === 'Nearby Test'"), 'admin sees the new name at once')
    pg.screenshot(path=f'{SHOTS}/a2-branding.png')
    vc, v = visitor()
    check(wait_for(v, "document.querySelector('.brand b').textContent === 'Nearby Test'"), 'new visitor (or Android app) gets the new name')
    check(wait_for(v, "!document.querySelector('#banner').hidden && document.querySelector('#banner').innerText.includes('Welcome to our new app')"), 'announcement bar shown to visitors')
    check(wait_for(v, "getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() === '#6a1b9a'"), 'brand colour applied')
    check(wait_for(v, "document.querySelector('.hero h1').innerText.startsWith('Get help')"), 'home title changed')
    v.goto(URL + '#/map'); check(wait_for(v, "!!document.querySelector('.leaflet-tile[src^=\"https://tiles.example.com/\"]') && document.querySelector('.leaflet-control-attribution').innerText.includes('Example Maps')"), 'map tiles from the admin panel')
    v.screenshot(path=f'{SHOTS}/a3-visitor-branded.png'); vc.close()

    # categories
    pg.goto(URL + 'admin/#/cats'); wait_for(pg, "!!document.querySelector('#nc-name')")
    pg.fill('#nc-icon', '🔆'); pg.fill('#nc-name', 'Solar panel cleaning'); pg.select_option('#nc-group', 'home'); pg.check('#nc-mobile'); pg.fill('#nc-words', 'panel wash, solar clean')
    pg.click('#nc-add'); check(wait_for(pg, "!!document.querySelector('.catrow[data-id=solar-panel-cleaning]')"), 'custom category added')
    pg.fill('.catrow[data-id=mason] [data-f=name]', 'Builder'); pg.check('.catrow[data-id=parking] [data-f=hidden]')
    pg.click('[data-save]'); wait_for(pg, "document.querySelector('#toasts').innerText.includes('Saved')")
    pg.screenshot(path=f'{SHOTS}/a4-categories.png')
    vc, v = visitor(); wait_for(v, "!!document.querySelector('[data-allcats]') && document.querySelector('.brand b').textContent === 'Nearby Test'")
    v.click('[data-allcats]')
    check(wait_for(v, "[...document.querySelectorAll('.sheet .cat')].some(a => a.textContent.includes('Solar panel cleaning'))"), 'visitor sees the new category')
    check(v.evaluate("[...document.querySelectorAll('.sheet .cat')].some(a => a.textContent.trim().endsWith('Builder'))"), 'renamed category shown')
    check(not v.evaluate("[...document.querySelectorAll('.sheet .cat')].some(a => a.textContent.includes('Parking'))"), 'hidden category removed')
    vc.close()

    # AI keys
    pg.goto(URL + 'admin/#/ai'); wait_for(pg, "!!document.querySelector('#ai-p')")
    pg.select_option('#ai-p', 'custom'); pg.fill('#ai-m', 'test-model'); pg.fill('#ai-b', AI_BASE); pg.fill('#ai-k', 'sk-test-1234567890'); pg.fill('#ai-l', 'Test provider')
    pg.click('#ai-add'); check(wait_for(pg, "document.querySelectorAll('#ai-list .adcard').length === 1 && document.querySelector('#ai-list').innerText.includes('7890')"), 'AI key added, only last 4 shown')
    check('sk-test-1234567890' not in pg.content(), 'full key never shown again')
    pg.click('#ai-list [data-act=test]'); check(wait_for(pg, "document.querySelector('.ai-test').innerText.includes('Works')"), 'AI key test works')
    pg.screenshot(path=f'{SHOTS}/a5-ai.png')
    vc, v = visitor()
    check(wait_for(v, "!!document.querySelector('[data-ai]') && document.querySelector('[data-ai]').innerText.includes('AI finds')"), 'AI help shown to visitors once a key exists')
    v.click('[data-ai]'); wait_for(v, "!!document.querySelector('#ai-q')"); v.fill('#ai-q', 'water is leaking under my sink, need someone tonight'); v.click('[data-ask]')
    check(wait_for(v, "document.querySelector('#ai-r').innerText.includes('plumber') && !!document.querySelector('#ai-r a[href^=\"#/c/plumber\"]')"), 'AI suggests the right category')
    v.screenshot(path=f'{SHOTS}/a6-ai-search.png')
    v.click('#ai-r a[href^="#/c/plumber"]')
    ok_ai = wait_for(v, "location.hash.startsWith('#/c/plumber') && document.querySelector('#filters [data-f=open]')?.classList.contains('on')")
    if not ok_ai: print('AI DEBUG', v.evaluate("location.hash"), v.evaluate("[...document.querySelectorAll('#filters button')].map(b=>b.textContent+':'+b.className).join('|')"), v.evaluate("document.querySelector('.sheet') ? 'sheet open' : 'no sheet'"))
    check(ok_ai, 'AI result opens the category with "Open now" on')
    vc.close()
    # AI writes a description (admin is signed in, so can open the wizard)
    pg.goto(URL + '#/add'); wait_for(pg, "!!document.querySelector('[data-kind]')")
    pg.click('[data-kind=worker]'); pg.click('#w-cats button[data-cat=ac-repair]'); pg.click('[data-w=next]'); wait_for(pg, "!!document.querySelector('#w-name')")
    pg.fill('#w-name', 'Cool Breeze'); pg.click('[data-w=aiwrite]')
    check(wait_for(pg, "document.querySelector('#w-desc').value.includes('AC repair')"), 'AI writes the business description')
    pg.evaluate("localStorage.removeItem('nearby.draft')")

    # listings + users
    pg.goto(URL + 'admin/#/listings'); wait_for(pg, "document.querySelectorAll('#lres .adcard').length >= 3")
    pg.fill('#lq', 'Ali Electric'); pg.click('#lgo'); wait_for(pg, "document.querySelectorAll('#lres .adcard').length === 1")
    pg.click('#lres [data-act=verify]'); check(wait_for(pg, "!!document.querySelector('#lres .verified')"), 'admin verifies a listing')
    pg.click('#lres [data-act=edit]'); wait_for(pg, "!!document.querySelector('#e-n')"); pg.fill('#e-n', 'Ali Electric Works & Solar'); pg.click('[data-a=save]')
    check(wait_for(pg, "document.querySelector('#lres').innerText.includes('Ali Electric Works & Solar')"), 'admin edits a listing')
    pg.screenshot(path=f'{SHOTS}/a7-listings.png')
    vc, v = visitor('#/c/electrician')
    check(wait_for(v, "[...document.querySelectorAll('#res .card h3')].some(h => h.textContent.includes('Ali Electric Works & Solar') && h.querySelector('.verified'))"), 'visitor sees the edited, verified listing')
    vc.close()
    pg.goto(URL + 'admin/#/users'); check(wait_for(pg, "document.querySelectorAll('#ures .adcard').length >= 2 && document.querySelector('#ures').innerText.includes('This is you')"), 'users list (own account protected)')
    pg.click('#ures .adcard:has-text("Seed Owner") [data-act=ban]'); check(wait_for(pg, "document.querySelector('#ures').innerText.includes('Suspended')"), 'suspend a user')
    pg.click('#ures .adcard:has-text("Seed Owner") [data-act=ban]'); wait_for(pg, "!document.querySelector('#ures').innerText.includes('Suspended')")
    pg.goto(URL + 'admin/#/listings'); wait_for(pg, "document.querySelectorAll('#lres .adcard').length >= 3")
    for i in range(pg.locator('#lres [data-act=active]').count()): pg.locator('#lres [data-act=active]').first.click(); pg.wait_for_timeout(400)

    # pages + maintenance
    pg.goto(URL + 'admin/#/pages'); wait_for(pg, "!!document.querySelector('[data-k=\"pages.about\"]')")
    pg.fill('[data-k="pages.about"]', '# About our team\nWe help people find **local help**.\n- Fast\n- Free'); pg.click('[data-save]'); wait_for(pg, "document.querySelector('#toasts').innerText.includes('Saved')")
    vc, v = visitor('#/about')
    check(wait_for(v, "document.querySelector('.page h1') && [...document.querySelectorAll('.page h1')].some(h => h.textContent === 'About our team') && document.querySelectorAll('.page li').length === 2"), 'custom About page shown')
    vc.close()
    pg.goto(URL + 'admin/#/app'); wait_for(pg, "!!document.querySelector('[data-k=\"maintenance.on\"]')")
    pg.click('[data-k="maintenance.on"]'); pg.fill('[data-k="maintenance.text"]', 'Back in 10 minutes'); pg.click('[data-save]'); wait_for(pg, "document.querySelector('#toasts').innerText.includes('Saved')")
    vc, v = visitor()
    check(wait_for(v, "document.body.innerText.includes('Back in 10 minutes')"), 'maintenance message for visitors')
    vc.close()
    pg.goto(URL + 'admin/#/dash'); check(wait_for(pg, "document.querySelectorAll('.tile').length >= 8"), 'admin still works during maintenance')
    pg.goto(URL + 'admin/#/advanced'); wait_for(pg, "!!document.querySelector('#js')")
    check('"appName": "Nearby Test"' in pg.input_value('#js'), 'advanced JSON shows every setting')
    pg.click('#js-reset'); pg.click('[data-a=yes]'); check(wait_for(pg, "document.querySelector('#js').value.includes('\"appName\": \"Nearby\"')"), 'reset to defaults')
    pg.goto(URL + 'admin/#/security'); check(wait_for(pg, "document.querySelector('.adbody').innerText.includes('settings.update')"), 'admin activity log')
    pg.goto(URL + 'admin/#/ai'); wait_for(pg, "!!document.querySelector('#ai-list [data-act=delete]')"); pg.click('#ai-list [data-act=delete]'); pg.click('[data-a=yes]')
    check(wait_for(pg, "document.querySelectorAll('#ai-list .adcard').length === 0"), 'AI key removed')
    c.close()

    # responsive admin
    for (w, h, tag) in [(360, 740, 'phone'), (768, 1024, 'tablet'), (1366, 768, 'laptop')]:
        c, q = ctx(w, h); q.goto(URL + 'admin/'); wait_for(q, "!!document.querySelector('#adf')"); q.fill('#ad-e', ADMIN_EMAIL); q.fill('#ad-p', ADMIN_PASSWORD); q.click('#adf button')
        wait_for(q, "document.querySelectorAll('.tile').length >= 8")
        for t in ['dash', 'cats', 'listings', 'ai']:
            q.goto(URL + 'admin/#/' + t); q.wait_for_timeout(700)
            check(q.evaluate("document.scrollingElement.scrollWidth <= innerWidth + 1"), f'{tag} {t}: fits the width')
        q.screenshot(path=f'{SHOTS}/a-{tag}.png'); c.close()
    check(not errors, 'no page errors: ' + '; '.join(errors[:3]))
    b.close()
print(f'{passed}/{passed + len(failed)} admin checks passed')
sys.exit(1 if failed else 0)
