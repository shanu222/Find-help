"""Browser test of Nearby: location, explore, categories, search, map, details, save, account, add-business wizard
with map pin and photo upload, edit, reviews, report, responsive layouts. Needs server + mock OSM + build served."""
import os, sys, io
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:4501/')
SHOTS = os.environ.get('SHOTS', '/tmp/q-shots'); os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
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
def wait_for(pg, js, t=15000):
    try: pg.wait_for_function(js, timeout=t); return True
    except Exception: return False

def png_bytes():
    # small real PNG made with the browser canvas is not available here; build one by hand (1x1 green)
    import zlib, struct
    raw = b'\x00' + b'\x0b\x8f\x6c'
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    errors = []
    # device says en-US: the app must still switch to Pakistan once the location is known
    ctx = b.new_context(viewport={'width': 400, 'height': 860}, has_touch=True, is_mobile=True, geolocation=GEO, permissions=['geolocation'], locale='en-US', timezone_id='Asia/Karachi')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: (errors.append(str(e)), print('PAGEERR at', pg.url, (e.stack or '')[:600])))
    pg.goto(URL)
    # first open: location found automatically (permission already granted)
    check(wait_for(pg, "document.querySelector('#loclabel').textContent.includes('Rawal Enclave')"), 'location detected and named')
    check(wait_for(pg, "NB.country.cc === 'PK' && document.querySelector('#locflag').textContent === '🇵🇰'"), 'country follows the location (en-US device in Pakistan -> PK)')
    check(wait_for(pg, "document.querySelectorAll('#near .card').length >= 6"), 'nearby list loads (owner listings + map listings)')
    check(pg.evaluate("[...document.querySelectorAll('#near .meta span')].some(s => / (m|km)$/.test(s.textContent))"), 'distances in km/m in Pakistan')
    names = pg.eval_on_selector_all('#near .card h3', 'e => e.map(x => x.textContent)')
    check('Ali Electric Works' in names and 'Shan Car Wash' in names, 'owner listings and OpenStreetMap places together')
    check(pg.locator('#near .badge.own').count() >= 1 and pg.locator('#near .badge.osm').count() >= 1, 'badges show where each listing comes from')
    pg.screenshot(path=f'{SHOTS}/1-home.png', full_page=True)
    # search suggestions with local words
    pg.fill('#q', 'bijli')
    check(wait_for(pg, "[...document.querySelectorAll('#sug button')].some(b => b.textContent.includes('Electrician'))", 4000), 'search understands local words (bijli -> Electrician)')
    pg.screenshot(path=f'{SHOTS}/2-suggest.png')
    pg.click('#sug button[data-cat="electrician"]')
    check(wait_for(pg, "location.hash === '#/c/electrician' && document.querySelectorAll('#res .card').length >= 1"), 'category page lists electricians')
    check(pg.locator('#res .badge.go').count() >= 1, 'worker shows "Comes to you"')
    pg.click('#filters [data-f="map"]')
    check(wait_for(pg, "!document.querySelector('#rmap').hidden && document.querySelectorAll('#rmap .mpin').length >= 1"), 'results on the map')
    pg.screenshot(path=f'{SHOTS}/3-category.png', full_page=True)
    # open details
    pg.click('#res .card h3')
    check(wait_for(pg, "location.hash.startsWith('#/p/') && !!document.querySelector('.dacts')"), 'detail page')
    check(pg.locator('.dacts a[href^="tel:+92"]').count() == 1 and pg.locator('.dacts a[href^="https://wa.me/92"]').count() == 1, 'call and WhatsApp buttons with correct numbers')
    check(pg.locator('.dacts a[href*="google.com/maps/dir"]').count() == 1, 'directions button')
    check(pg.locator('.hours tr').count() == 7, 'opening hours table')
    check(pg.evaluate("document.querySelector('.hours tr td').textContent") == 'Sunday', 'week starts on Sunday in Pakistan')
    check(pg.evaluate("document.querySelector('.hours').innerText.includes('9 am – 9 pm')"), '12-hour clock in Pakistan')
    pg.screenshot(path=f'{SHOTS}/4-detail.png', full_page=True)
    pg.click('.pagehead [data-save]')
    check(pg.evaluate("JSON.parse(localStorage.getItem('nearby.saved')).length") == 1, 'save a place')
    # OSM place detail + claim
    pg.goto(URL + '#/c/car-wash'); wait_for(pg, "document.querySelectorAll('#res .card').length >= 2")
    pg.click('#res .card:has(.badge.osm) h3')
    check(wait_for(pg, "location.hash.startsWith('#/o/') && !!document.querySelector('.claim')"), 'map listing detail with "Is this your business?"')
    # text search
    pg.goto(URL + '#/s/karahi')
    check(wait_for(pg, "[...document.querySelectorAll('#res .card h3')].some(h => h.textContent.includes('Monal Karahi'))"), 'text search finds a listing by its description')
    # change area by search
    pg.click('#locbtn'); pg.fill('#area-q', 'Saddar')
    check(wait_for(pg, "document.querySelectorAll('#area-res button').length >= 1"), 'area search results')
    pg.click('#area-res button >> nth=0')
    check(wait_for(pg, "document.querySelector('#loclabel').textContent.includes('Saddar')"), 'area changed')
    pg.evaluate("NB.setLoc({lat:33.625,lng:73.11,label:'Rawal Enclave, Islamabad'})")
    # full map
    pg.goto(URL + '#/map')
    check(wait_for(pg, "document.querySelectorAll('#fmap .mpin').length >= 5"), 'map tab shows pins')
    pg.click('#mbar [data-cat="car-wash"]')
    check(wait_for(pg, "document.querySelectorAll('#fmap .mpin').length >= 2 && document.querySelectorAll('#fmap .mpin').length <= 4"), 'map category filter')
    pg.wait_for_timeout(800)
    pg.evaluate("document.querySelector('#fmap .mpin').closest('.leaflet-marker-icon').click()")
    check(wait_for(pg, "!!document.querySelector('#mcard .card')"), 'tap a pin shows a card')
    pg.screenshot(path=f'{SHOTS}/5-map.png')

    # account + add business wizard
    pg.goto(URL + '#/add')
    check(wait_for(pg, "!!document.querySelector('#authf')"), 'adding needs an account')
    pg.fill('#a-n', 'Shahnawaz'); import time; owner_email = f'owner{int(time.time())}@test.pk'; pg.fill('#a-e', owner_email); pg.fill('#a-p', 'password123'); pg.fill('#a-ph', '03401234567')
    pg.click('#authf button[type=submit]')
    check(wait_for(pg, "!!document.querySelector('#v-code')"), 'after sign-up: enter the email code')
    code = mail_code(owner_email); check(bool(code), 'verification email sent'); pg.fill('#v-code', code or '')
    check(wait_for(pg, "document.querySelector('#toasts').innerText.includes('Email verified')"), 'email verified with the code')
    check(wait_for(pg, "!!document.querySelector('[data-kind]')"), 'account created, wizard opens')
    pg.click('[data-kind="worker"]'); pg.fill('#w-cs', 'ac'); pg.click('#w-cats button[data-cat="ac-repair"]')
    pg.screenshot(path=f'{SHOTS}/6-add-step1.png')
    pg.click('[data-w="next"]')
    check(wait_for(pg, "!!document.querySelector('#w-name')"), 'step 2 details')
    check(pg.input_value('#w-phone') == '+923401234567', 'phone prefilled from account')
    pg.click('[data-w="next"]'); check(wait_for(pg, "!document.querySelector('#w-err').hidden"), 'name required')
    check(pg.locator('[data-price]:has-text("Rs Budget")').count() == 1, 'price range in local currency (Rs)')
    pg.fill('#w-name', 'Cool Breeze AC Services'); pg.fill('#w-desc', 'AC installation, gas refill and service. Fridge repair too.')
    pg.click('[data-w="next"]')
    check(wait_for(pg, "!!document.querySelector('#w-map .leaflet-pane')"), 'step 3 map pin picker')
    check(wait_for(pg, "document.querySelector('#w-addrl').textContent.includes('Rawal Enclave')", 8000), 'address found for the pin')
    pg.fill('#w-addrq', 'Saddar'); wait_for(pg, "!document.querySelector('#w-addrs').hidden", 6000); pg.click('#w-addrs button >> nth=0')
    pg.wait_for_timeout(800)
    lat = pg.evaluate("JSON.parse(localStorage.getItem('nearby.draft')).lat")
    check(abs(lat - 33.5973) < 0.01, 'address search moves the pin')
    pg.fill('#w-addr', 'Shop 4, Bank Road, Saddar')
    pg.evaluate("document.querySelector('#w-km').value=20; document.querySelector('#w-km').dispatchEvent(new Event('input'))")
    pg.screenshot(path=f'{SHOTS}/7-add-pin.png')
    pg.click('[data-w="next"]')
    check(wait_for(pg, "document.querySelectorAll('.dayrow').length === 7"), 'step 4 hours')
    pg.click('[data-day="sun"]'); pg.click('[data-w="copy"]')
    pg.screenshot(path=f'{SHOTS}/8-add-hours.png')
    pg.click('[data-w="next"]')
    check(wait_for(pg, "!!document.querySelector('#w-file')"), 'step 5 photos')
    pg.set_input_files('#w-file', files=[{'name': 'shop.png', 'mimeType': 'image/png', 'buffer': png_bytes()}])
    check(wait_for(pg, "document.querySelectorAll('#w-ph .p img').length === 1", 15000), 'photo shrunk and uploaded')
    pg.click('[data-w="next"]')
    check(wait_for(pg, "[...document.querySelectorAll('.wiz h1')].some(h => h.textContent.includes('publish'))"), 'step 6 review')
    pg.screenshot(path=f'{SHOTS}/9-add-review.png')
    pg.click('[data-w="next"]')
    ok_pub = wait_for(pg, "location.hash.startsWith('#/p/') && !!document.querySelector('.dhead h1') && document.querySelector('.dhead h1').textContent === 'Cool Breeze AC Services'", 40000)
    if not ok_pub: print('PUB DEBUG', pg.url, pg.evaluate("[...document.querySelectorAll('h1')].map(h=>h.textContent).join(' | ')"))
    check(ok_pub, 'listing published')
    check(pg.locator('.box:has-text("This is your listing")').count() == 1, 'owner panel on own listing')
    check(pg.locator('.gallery img').count() == 1, 'photo shows on listing')
    check(pg.evaluate("localStorage.getItem('nearby.draft')") is None, 'draft cleared after publish')
    bid = pg.evaluate("location.hash.split('/')[2]")
    # edit
    pg.click('a[href^="#/edit/"]'); check(wait_for(pg, "!!document.querySelector('[data-kind].on')"), 'edit opens filled')
    for _ in range(5): pg.click('[data-w="next"]'); pg.wait_for_timeout(300)
    pg.click('#w-live'); pg.click('[data-w="next"]')
    check(wait_for(pg, "location.hash === '#/p/" + bid + "' && document.body.innerText.includes('Paused')"), 'edit + pause saved')
    # my listings
    pg.goto(URL + '#/me'); check(wait_for(pg, "document.querySelectorAll('#mine .card').length === 1"), 'my listings')
    pg.click('#mine [data-toggle]'); check(wait_for(pg, "document.querySelector('#mine').innerText.includes('Live')"), 'go live from account')
    pg.screenshot(path=f'{SHOTS}/10-account.png')
    # review someone else's listing
    pg.goto(URL + '#/c/electrician'); wait_for(pg, "document.querySelectorAll('#res .card').length >= 1")
    pg.click('#res .card:has-text("Ali Electric") h3'); wait_for(pg, "!!document.querySelector('[data-review]')")
    pg.click('[data-review]'); pg.click('[data-a="r5"]'); pg.fill('#rv-t', 'Came within an hour, fixed the wiring properly.'); pg.click('[data-a="send"]')
    check(wait_for(pg, "document.body.innerText.includes('Came within an hour')"), 'review posted and shown')
    pg.click('[data-report]'); pg.click('[data-a="x0"]'); check(wait_for(pg, "document.querySelector('#toasts').innerText.includes('review this listing')"), 'report listing')
    # ---- worldwide: move to London, the app switches to the UK ----
    pg.goto(URL + '#/'); wait_for(pg, "!!document.querySelector('#near')")
    pg.click('#locbtn'); pg.fill('#area-q', 'London')
    wait_for(pg, "document.querySelectorAll('#area-res button').length >= 1"); pg.click('#area-res button >> nth=0')
    check(wait_for(pg, "NB.country.cc === 'GB' && document.querySelector('#locflag').textContent === '🇬🇧'"), 'picking London switches the country to the UK')
    check(wait_for(pg, "document.querySelector('#toasts').innerText.includes('United Kingdom')", 4000), 'user is told the country changed')
    pg.goto(URL + '#/c/plumber')
    check(wait_for(pg, "[...document.querySelectorAll('#res .card h3')].some(h => h.textContent === 'Camden Plumbing Co')"), 'London search shows London listings')
    check(not pg.evaluate("[...document.querySelectorAll('#res .card h3')].some(h => h.textContent.includes('Ali'))"), 'Pakistani listings not shown in London')
    check(pg.eval_on_selector_all('#filters [data-r]', 'e => e.map(x => x.textContent)') == ['1 mi', '2 mi', '5 mi', '10 mi', '15 mi'], 'distance filters in miles in the UK')
    check(pg.evaluate("[...document.querySelectorAll('#res .meta span')].some(s => / (mi|ft)$/.test(s.textContent))"), 'distances shown in miles')
    pg.screenshot(path=f'{SHOTS}/11-london.png', full_page=True)
    pg.click('#res .card h3')
    check(wait_for(pg, "!!document.querySelector('.dacts a[href^=\"tel:+44\"]')"), 'UK phone number in international form')
    check(pg.evaluate("document.querySelector('.hours').innerText.includes('09:00 – 21:00')"), '24-hour clock in the UK')
    check(pg.evaluate("document.querySelector('.hours tr td').textContent") == 'Monday', 'week starts on Monday in the UK')
    check(pg.evaluate("document.body.innerText.includes('local to this business (Europe/London)')"), 'hours note the business time zone')
    pg.goto(URL + '#/'); wait_for(pg, "!!document.querySelector('[data-allcats]')"); pg.click('[data-allcats]')
    check(pg.locator('.sheet .cat:has-text("Petrol station")').count() == 1, 'UK name for fuel: Petrol station')
    pg.go_back(); pg.wait_for_timeout(300)
    # choose a country by hand + units
    pg.click('#locbtn'); pg.click('[data-a="country"]'); pg.fill('#cq', 'united states')
    wait_for(pg, "!!document.querySelector('#clist [data-a=\"c:US\"]')"); pg.click('#clist [data-a="c:US"]')
    check(wait_for(pg, "NB.country.cc === 'US'"), 'pick a country by hand')
    pg.goto(URL + '#/'); wait_for(pg, "!!document.querySelector('[data-allcats]')"); pg.click('[data-allcats]')
    check(pg.locator('.sheet .cat:has-text("Gas station")').count() == 1 and pg.locator('.sheet .cat:has-text("Tire shop")').count() == 1, 'US names: Gas station, Tire shop')
    pg.go_back(); pg.wait_for_timeout(300)
    pg.click('#locbtn'); pg.click('[data-a="country"]'); pg.click('[data-a="u:km"]'); pg.click('.sheet [data-a="close"]')
    pg.goto(URL + '#/c/plumber'); wait_for(pg, "!!document.querySelector('#filters [data-r]')")
    check(pg.eval_on_selector_all('#filters [data-r]', 'e => e.map(x => x.textContent)') == ['1 km', '3 km', '5 km', '10 km', '25 km'], 'units can be set to km by hand')
    pg.screenshot(path=f'{SHOTS}/12-country.png')
    pg.evaluate("NB.prefs.units='auto'; localStorage.setItem('nearby.prefs', JSON.stringify(NB.prefs)); NB.setLoc({lat:33.625,lng:73.11,label:'Rawal Enclave, Islamabad'}); NB.setCountry('PK','location')")
    # saved page
    pg.goto(URL + '#/saved'); check(wait_for(pg, "document.querySelectorAll('#sv .card').length === 1"), 'saved page')
    # back button closes sheets
    pg.goto(URL + '#/'); wait_for(pg, "!!document.querySelector('[data-allcats]')"); pg.click('[data-allcats]')
    check(pg.is_visible('.sheet'), 'all categories sheet'); pg.go_back(); pg.wait_for_timeout(300)
    check(not pg.is_visible('.sheet') and pg.evaluate("location.hash") in ('#/', ''), 'back closes the sheet, stays on the page')
    check(not errors, 'no page errors: ' + '; '.join(errors[:3]))
    ctx.close()

    # responsive
    for (w, h, tag) in [(320, 568, 'se'), (360, 740, 'android'), (412, 915, 'pixel'), (768, 1024, 'ipad'), (1366, 768, 'laptop'), (1920, 1080, 'fhd')]:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 900, is_mobile=w < 900, geolocation=GEO, permissions=['geolocation'])
        q = c.new_page(); errs = []; q.on('pageerror', lambda e: errs.append(str(e)))
        q.goto(URL); wait_for(q, "document.querySelectorAll('#near .card').length >= 3")
        check(q.evaluate("document.scrollingElement.scrollWidth <= innerWidth"), f'{tag}: home fits the width')
        q.screenshot(path=f'{SHOTS}/r-{tag}-home.png')
        q.goto(URL + '#/c/restaurant'); wait_for(q, "document.querySelectorAll('#res .card').length >= 1"); q.wait_for_timeout(500)
        check(q.evaluate("document.scrollingElement.scrollWidth <= innerWidth"), f'{tag}: results fit the width')
        q.screenshot(path=f'{SHOTS}/r-{tag}-results.png')
        q.goto(URL + '#/p/1'); wait_for(q, "!!document.querySelector('.dacts')")
        check(q.evaluate("document.scrollingElement.scrollWidth <= innerWidth"), f'{tag}: detail fits the width')
        check(not errs, f'{tag}: no errors {errs[:2]}')
        c.close()
    b.close()
print(f'{passed}/{passed + len(failed)} browser checks passed')
sys.exit(1 if failed else 0)
