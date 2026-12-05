"""Checks every page and sheet on 11 screen sizes (280px fold to 2560px, plus a phone on its side) for anything wider than the screen."""
import json, urllib.request, sys
from playwright.sync_api import sync_playwright
import os
SHOTS=os.environ.get('SHOTS','/tmp/aud'); os.makedirs(SHOTS, exist_ok=True)
URL=os.environ.get('URL','http://localhost:4501/'); API=os.environ.get('API','http://localhost:8198')
def call(m,p,b=None,t=None):
    r=urllib.request.Request(API+p,method=m,data=json.dumps(b).encode() if b is not None else None,headers={'content-type':'application/json',**({'authorization':'Bearer '+t} if t else {})})
    return json.loads(urllib.request.urlopen(r).read() or b'{}')
pro=call('POST','/api/auth/login',{'email':'seed@example.com','password':'password123'})
adm=call('POST','/api/auth/login',{'email':os.environ.get('ADMIN_EMAIL','admin@test.example'),'password':os.environ.get('ADMIN_PASSWORD','Admin-e2e-pass-1')})
VP=[(280,653,'fold'),(320,568,'se'),(360,740,'a360'),(390,844,'ip14'),(430,932,'pmax'),(740,360,'land'),(768,1024,'ipad'),(1024,768,'ipadL'),(1280,800,'lap'),(1920,1080,'fhd'),(2560,1440,'2k')]
PAGES=[('#/','home'),('#/c/electrician','results'),('#/map','map'),('#/p/1','detail'),('#/help','help'),('#/requests','requests'),('#/requests?tab=jobs','jobs'),('#/add','add'),('#/me','me'),('#/saved','saved'),('#/about','about'),('admin/#/dash','adash'),('admin/#/app','aapp'),('admin/#/cats','acats'),('admin/#/listings','alist'),('admin/#/ai','aai')]
JS="""() => { const W = innerWidth; const out = [];
 if (document.scrollingElement.scrollWidth > W + 1) out.push('PAGE scrollWidth ' + document.scrollingElement.scrollWidth);
 for (const el of document.querySelectorAll('#app *, #sheet-root *')) { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
   const r = el.getBoundingClientRect(); if (!r.width) continue;
   let p = el.parentElement, clipped = false; while (p) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { clipped = true; break; } p = p.parentElement; }
   if (!clipped && (r.right > W + 1 || r.left < -1)) out.push((el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : el.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
 return [...new Set(out)].slice(0, 6); }"""
bad=0
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w,h,tag in VP:
        c=b.new_context(viewport={'width':w,'height':h},geolocation={'latitude':33.625,'longitude':73.11},permissions=['geolocation'],has_touch=w<900,is_mobile=w<900)
        c.add_init_script(f"localStorage.setItem('nearby.session', {json.dumps(json.dumps(adm))}); localStorage.setItem('nearby.loc', JSON.stringify({{lat:33.625,lng:73.11,label:'Rawal Enclave, Islamabad'}}))")
        pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        for hsh,name in PAGES:
            pg.goto(URL+hsh); pg.wait_for_timeout(1200)
            o=pg.evaluate(JS)
            if o: bad+=1; print(tag,name,o)
            if tag in ('fold','land','ipad','2k'): pg.screenshot(path=f'{SHOTS}/{tag}-{name}.png')
        for sheet in ['#locbtn','[data-allcats]']:
            pg.goto(URL); pg.wait_for_timeout(900)
            try: pg.click(sheet,timeout=3000); pg.wait_for_timeout(500); o=pg.evaluate(JS); 
            except Exception as e: o=['click failed '+sheet]
            if o: bad+=1; print(tag,'sheet',sheet,o)
            if tag in ('fold','land'): pg.screenshot(path=f'{SHOTS}/{tag}-sheet{sheet[1:4]}.png')
        if errs: print(tag,'ERR',errs[:2])
        c.close()
print('problems', bad); sys.exit(1 if bad else 0)
