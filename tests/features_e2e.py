"""Browser test of the newer features: Get help (text without AI, photo with AI), Ask nearby pros (request ->
pro reply -> requester sees it), Available now, Featured / Top rated / Recently viewed rails, dark mode."""
import os, sys, json, struct, zlib
from playwright.sync_api import sync_playwright
import urllib.request

URL = os.environ.get('URL', 'http://localhost:4501/'); API = os.environ.get('API', 'http://localhost:8198')
ADMIN = (os.environ.get('ADMIN_EMAIL', 'admin@test.example'), os.environ.get('ADMIN_PASSWORD', 'Admin-e2e-pass-1'))
AI_BASE = os.environ.get('AI_BASE', 'http://127.0.0.1:8199/ai')
SHOTS = os.environ.get('SHOTS', '/tmp/q-shots'); os.makedirs(SHOTS, exist_ok=True)
GEO = {'latitude': 33.6250, 'longitude': 73.1100}
def mail_code(to):
    import urllib.request, json as _j
    for _ in range(20):
        try:
            m = _j.loads(urllib.request.urlopen('http://127.0.0.1:8199/mail/last?to=' + to).read())
            if m.get('code'): return m['code']
        except Exception: pass
        import time as _t; _t.sleep(0.3)
    return None
passed = 0; failed = []
def check(c, m):
    global passed
    if c: passed += 1
    else: failed.append(m); print('FAIL', m)
def wait_for(pg, js, t=12000):
    try: pg.wait_for_function(js, timeout=t); return True
    except Exception: return False
def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    with urllib.request.urlopen(req) as r: return json.loads(r.read() or b'{}')
def png():
    raw = b''.join(b'\x00' + bytes([30, 120, 200]) * 64 for _ in range(64))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 64, 64, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')

admin = call('POST', '/api/auth/login', {'email': ADMIN[0], 'password': ADMIN[1]})['token']
for k in call('GET', '/api/admin/ai', token=admin)['results']: call('DELETE', '/api/admin/ai/' + k['id'], token=admin)
pro = call('POST', '/api/auth/login', {'email': 'seed@example.com', 'password': 'password123'})
ali = [b for b in call('GET', '/api/businesses/mine', token=pro['token'])['results'] if b['name'].startswith('Ali')][0]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    errors = []
    def ctx(w=400, h=860, session=None):
        c = b.new_context(viewport={'width': w, 'height': h}, geolocation=GEO, permissions=['geolocation'], locale='en-PK', timezone_id='Asia/Karachi')
        if session: c.add_init_script(f"localStorage.setItem('nearby.session', {json.dumps(json.dumps(session))})")
        pg = c.new_page(); pg.on('pageerror', lambda e: (errors.append(str(e)), print('PAGEERR', pg.url, str(e)[:300]))); return c, pg

    # 1. Get help without AI: words are matched to categories on the device
    c, v = ctx(); v.goto(URL)
    check(wait_for(v, "!!document.querySelector('.helpcard') && document.querySelector('.helpcard').innerText.includes('We find')"), 'home shows Get help (no AI yet)')
    v.click('.helpcard'); wait_for(v, "!!document.querySelector('#ai-q')")
    check(v.locator('label[for=hp-cam]').count() == 0, 'no photo buttons without a photo AI')
    v.fill('#ai-q', 'electric wiring problem in my house'); v.click('[data-ask]')
    check(wait_for(v, "!!document.querySelector('#ai-r a[href^=\"#/c/electrician\"]')"), 'text help works without AI (finds Electrician)')
    check(wait_for(v, "[...document.querySelectorAll('#ai-near .card h3')].some(h => h.textContent.includes('Ali Electric'))"), 'nearest electricians listed right away')
    v.screenshot(path=f'{SHOTS}/f1-help-text.png', full_page=True); c.close()

    # 2. With a photo AI key: photo -> diagnosis, emergency warning, tips, nearby list
    call('POST', '/api/admin/ai', {'provider': 'openai', 'model': 'vision-test', 'base_url': AI_BASE, 'key': 'sk-vision-1234567890', 'priority': 1}, admin)
    c, v = ctx(); v.goto(URL + '#/help')
    check(wait_for(v, "document.querySelectorAll('label[for=hp-cam], label[for=hp-file]').length === 2"), 'camera and gallery buttons with a photo AI')
    v.set_input_files('#hp-file', files=[{'name': 'leak.png', 'mimeType': 'image/png', 'buffer': png()}])
    check(wait_for(v, "!document.querySelector('#hp').hidden && !!document.querySelector('#hp img')"), 'photo preview')
    v.click('[data-ask]')
    check(wait_for(v, "document.querySelector('#ai-r .reply')?.innerText.includes('Burst water pipe')"), 'AI reads the photo and names the problem')
    check(v.locator('#ai-r .alert').count() == 1, 'emergency warning shown')
    check(v.locator('#ai-r .tips li').count() == 2, 'safe tips while waiting')
    check(v.locator('#ai-r [data-post]').count() == 1, '"Ask nearby pros" offered')
    v.screenshot(path=f'{SHOTS}/f2-help-photo.png', full_page=True)

    # 3. Ask nearby pros: sign up from the sheet, send the request with the photo
    v.click('[data-rmphoto]'); wait_for(v, "document.querySelector('#hp').hidden")
    v.fill('#ai-q', 'sparks from my kitchen socket'); v.click('[data-ask]')
    wait_for(v, "!!document.querySelector('#ai-r a[href^=\"#/c/electrician\"]')")
    v.click('#ai-r [data-post]'); wait_for(v, "!!document.querySelector('#authf')")
    import time
    hina_email = f'hina{int(time.time())}@example.com'
    check(v.locator('.sheet [data-google]').count() == 1, '"Continue with Google" shown')
    v.fill('#a-n', 'Hina'); v.fill('#a-e', hina_email); v.fill('#a-p', 'password123'); v.click('#authf button[type=submit]')
    check(wait_for(v, "!!document.querySelector('.sheet #v-code')"), 'verify-email step in the sheet')
    v.fill('#v-code', '000000'); check(wait_for(v, "!document.querySelector('#v-err').hidden"), 'wrong code shows an error')
    v.fill('#v-code', mail_code(hina_email) or '')
    check(wait_for(v, "!!document.querySelector('#rq-c') && document.querySelector('#rq-c').value === 'electrician' && document.querySelector('#rq-t').value === 'Sparking socket'"), 'request form prefilled (category, title)')
    v.set_input_files('#rq-f', files=[{'name': 'socket.png', 'mimeType': 'image/png', 'buffer': png()}])
    check(wait_for(v, "!!document.querySelector('#rq-ph img')"), 'photo added to the request')
    v.click('#rq-u [data-a="u:soon"]'); v.click('[data-a=send]')
    ok_sent = wait_for(v, "location.hash === '#/requests' && document.querySelector('#toasts').innerText.includes('Sent to 1 nearby pro')")
    if not ok_sent: print('SENT DEBUG', v.url, v.evaluate("document.querySelector('#toasts').innerText"), v.evaluate("document.querySelector('.sheet')?.innerText.slice(-200)"))
    check(ok_sent, 'request sent to the nearby pro')
    ok_m = wait_for(v, "document.querySelectorAll('#rq .rqcard').length === 1 && document.querySelector('#rq').innerText.includes('No replies yet') && !!document.querySelector('#rq .thumbs img')")
    if not ok_m: print('MINE DEBUG', v.url, v.evaluate("document.querySelector('#view').innerText.slice(0,300)"))
    check(wait_for(v, "document.querySelectorAll('#rq .rqcard').length === 1 && document.querySelector('#rq').innerText.includes('No replies yet') && !!document.querySelector('#rq .thumbs img')"), 'My requests shows it with the photo')
    hina = v.evaluate("JSON.parse(localStorage.getItem('nearby.session'))")

    # 4. The pro sees the job, a badge on Account, and replies
    pc, pp = ctx(session={'token': pro['token'], 'user': pro['user']}); pp.goto(URL)
    check(wait_for(pp, "!!document.querySelector('.bottomnav [data-nav=me] .dot:not([hidden])')"), 'pro gets a badge for the new job')
    pp.goto(URL + '#/requests?tab=jobs')
    check(wait_for(pp, "document.querySelector('#rq').innerText.includes('Sparking socket') || document.querySelector('#rq').innerText.includes('sparks')"), 'pro sees the job near them')
    pp.fill('#rq [data-msg]', 'I can come at 5 pm today'); pp.fill('#rq [data-price]', 'Rs 1500'); pp.click('#rq [data-reply]')
    check(wait_for(pp, "document.querySelector('#rq').innerText.includes('You replied')"), 'pro replies')
    pp.screenshot(path=f'{SHOTS}/f3-jobs.png', full_page=True)
    # Available now
    pp.goto(URL + '#/p/' + ali['id']); wait_for(pp, "!!document.querySelector('[data-avail]')")
    pp.click('[data-avail="4"]'); check(wait_for(pp, "document.querySelector('.dhead').innerText.includes('Available now')"), 'pro turns on "Available now"')
    pc.close()

    # 5. Requester sees the reply with Call / WhatsApp
    v.goto(URL + '#/me'); wait_for(v, "!!document.querySelector('.menu')")
    check(wait_for(v, "document.querySelector('[data-cnt=replies]')?.textContent === '1 new'"), 'requester sees "1 new" reply')
    v.goto(URL + '#/requests')
    check(wait_for(v, "!!document.querySelector('.reply-card.new') && document.querySelector('.reply-card').innerText.includes('Rs 1500') && !!document.querySelector('.reply-card a[href=\"tel:+923001234567\"]')"), 'reply shown with price and Call button')
    v.screenshot(path=f'{SHOTS}/f4-replies.png', full_page=True)
    v.click('#rq [data-act=closed]'); check(wait_for(v, "document.querySelector('#rq').innerText.includes('Closed')"), 'mark as solved')
    c.close()

    # 6. Home rails: available now, featured, recently viewed; filter chip
    call('PATCH', '/api/admin/businesses/' + ali['id'], {'featured': True}, admin)
    c, v = ctx(); v.goto(URL + '#/p/' + ali['id']); wait_for(v, "!!document.querySelector('.dacts')")
    v.goto(URL); wait_for(v, "document.querySelectorAll('#near .card').length >= 3")
    rails = v.eval_on_selector_all('#rails h2', 'e => e.map(x => x.textContent)')
    check(any('Available now' in r for r in rails) and any('Featured' in r for r in rails) and any('Recently viewed' in r for r in rails), 'home rails: Available now, Featured, Recently viewed')
    check(v.locator('#near .card .badge.live').count() >= 1, 'green Available badge on cards')
    v.screenshot(path=f'{SHOTS}/f5-home-rails.png', full_page=True)
    v.goto(URL + '#/c/electrician'); wait_for(v, "!!document.querySelector('#filters [data-f=avail]')"); v.click('#filters [data-f=avail]')
    check(wait_for(v, "document.querySelectorAll('#res .card').length === 1 && !!document.querySelector('#res .badge.live')"), '"Available now" filter')
    c.close()

    # 7. Dark mode
    c, v = ctx(session=hina); v.goto(URL + '#/me'); wait_for(v, "!!document.querySelector('[data-appearance]')")
    v.wait_for_timeout(1000)
    for _ in range(3):
        if v.evaluate("document.documentElement.dataset.theme === 'dark'"): break
        v.click('[data-appearance]'); v.wait_for_timeout(500)
    ok_dark = wait_for(v, "document.documentElement.dataset.theme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(14, 21, 19)'", 5000)
    if not ok_dark: print('DARK DEBUG', v.evaluate("[document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, localStorage.getItem('nearby.theme')]"))
    check(ok_dark, 'dark mode')
    v.goto(URL); wait_for(v, "document.querySelectorAll('#near .card').length >= 3"); v.screenshot(path=f'{SHOTS}/f6-dark.png', full_page=True)
    v.goto(URL + '#/help'); v.wait_for_timeout(500)
    check(v.evaluate("document.scrollingElement.scrollWidth <= innerWidth"), 'help page fits a phone')
    c.close()
    # forgot password + no admin in the user app
    c, v = ctx(); v.goto(URL + '#/me'); wait_for(v, "!!document.querySelector('#authf')")
    check(v.locator('a[href*=admin]').count() == 0 and 'Admin panel' not in v.inner_text('body'), 'no admin link in the user app')
    v.click('[data-mode=login]'); wait_for(v, "!!document.querySelector('[data-forgot]')"); v.click('[data-forgot]')
    v.fill('#r-e', hina_email); v.click('[data-r=send]'); wait_for(v, "!document.querySelector('#r-step2').hidden")
    import time as _t; _t.sleep(0.5); v.fill('#r-c', mail_code(hina_email) or ''); v.fill('#r-p', 'a-new-password-1'); v.click('[data-r=save]')
    check(wait_for(v, "document.querySelector('#toasts').innerText.includes('Password changed')"), 'reset password with an email code')
    v.goto(URL + '#/admin'); check(wait_for(v, "location.pathname.startsWith('/admin')"), '#/admin goes to the separate admin page')
    c.close()
    # admin requests tab
    c, a = ctx(1366, 900, session={'token': admin, 'user': {'role': 'admin', 'email': ADMIN[0], 'name': 'Admin', 'id': '0'}}); a.goto(URL + 'admin/#/requests')
    check(wait_for(a, "document.querySelectorAll('.adcard').length >= 1"), 'admin sees requests')
    c.close()
    check(not errors, 'no page errors: ' + '; '.join(errors[:3]))
    b.close()
for k in call('GET', '/api/admin/ai', token=admin)['results']: call('DELETE', '/api/admin/ai/' + k['id'], token=admin)
call('PATCH', '/api/admin/businesses/' + ali['id'], {'featured': False}, admin); call('PATCH', '/api/businesses/' + ali['id'], {'available_hours': 0}, pro['token'])
print(f'{passed}/{passed + len(failed)} feature checks passed')
sys.exit(1 if failed else 0)
