// Mock OpenStreetMap services for offline testing (Overpass + Nominatim).
import http from 'node:http';
const port = +(process.argv[2] || 8199);
const places = [
  { type: 'node', id: 11, lat: 33.6262, lon: 73.1093, tags: { name: 'Shan Car Wash', amenity: 'car_wash', phone: '+92 51 5550101', 'addr:street': 'Lehtrar Road' } },
  { type: 'node', id: 12, lat: 33.6231, lon: 73.1121, tags: { name: 'Pak Pharmacy', amenity: 'pharmacy', opening_hours: '24/7' } },
  { type: 'node', id: 13, lat: 33.6290, lon: 73.1140, tags: { name: 'Savour Foods', amenity: 'restaurant', phone: '+92 51 5550199' } },
  { type: 'way', id: 14, center: { lat: 33.6205, lon: 73.1060 }, tags: { name: 'Hotel Grand Rawal', tourism: 'hotel' } },
  { type: 'node', id: 15, lat: 33.6250, lon: 73.1150, tags: { name: 'Ali Barber Shop', shop: 'hairdresser' } },
];
http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/interpreter')) {
      const q = decodeURIComponent(body);
      const keep = places.filter((p) => Object.entries(p.tags).some(([k, v]) => q.includes(`"${k}"="${v}"`)) || !/"(amenity|shop|craft|tourism)"="/.test(q));
      return res.end(JSON.stringify({ elements: keep }));
    }
    const u = new URL(req.url, 'http://x');
    // fake Resend: keeps the emails so tests can read the codes
    if (u.pathname === '/emails') { const m = JSON.parse(body); (globalThis.MAILS ||= []).push(m); return res.end('{"id":"test"}'); }
    if (u.pathname === '/mail/last') { const to = u.searchParams.get('to'); const m = [...(globalThis.MAILS || [])].reverse().find((x) => x.to[0] === to); return res.end(JSON.stringify({ code: m ? /(\d{6})/.exec(m.text)[1] : null, from: m?.from, subject: m?.subject })); }
    if (u.pathname === '/ai/chat/completions') {
      const msgs = JSON.parse(body).messages; const sys = msgs[0].content; const um = msgs[1].content;
      const hasImg = Array.isArray(um) && um.some((c) => c.type === 'image_url'); const txt = Array.isArray(um) ? um.map((c) => c.text || '').join(' ') : um;
      let out = 'Friendly AC repair and gas refill at your home, with honest prices.';
      if (sys.includes('Pick the categories')) out = JSON.stringify(hasImg ? { categories: ['plumber'], problem: 'Burst water pipe', openNow: true, comesToYou: true, urgency: 'emergency', reply: 'I can see water leaking from a pipe. A plumber can fix this.', tips: ['Turn off the main water valve', 'Move things away from the water'] }
        : /spark|wire|electric/i.test(txt) ? { categories: ['electrician'], problem: 'Sparking socket', openNow: true, comesToYou: true, urgency: 'soon', reply: 'An electrician should check the socket.', tips: ['Do not use the socket'] }
        : { categories: ['plumber'], openNow: true, comesToYou: true, search: 'leak', reply: 'A plumber can fix a leaking pipe.', tips: [] });
      return res.end(JSON.stringify({ choices: [{ message: { content: out } }] }));
    }
    if (u.pathname === '/search') {
      if (/london/i.test(u.searchParams.get('q') || '')) return res.end(JSON.stringify([{ display_name: 'Camden Town, London, England, United Kingdom', lat: '51.5390', lon: '-0.1426', address: { city: 'London', country_code: 'gb' } }]));
      return res.end(JSON.stringify([{ display_name: 'Saddar, Rawalpindi, Punjab, Pakistan', lat: '33.5973', lon: '73.0479', address: { city: 'Rawalpindi', country_code: 'pk' } }, { display_name: 'Rawal Enclave, Islamabad, Pakistan', lat: '33.6250', lon: '73.1100', address: { city: 'Islamabad', country_code: 'pk' } }]));
    }
    if (u.pathname === '/reverse') {
      if (+u.searchParams.get('lat') > 45) return res.end(JSON.stringify({ display_name: 'Camden High Street, Camden Town, London, United Kingdom', address: { suburb: 'Camden Town', city: 'London', country_code: 'gb' } }));
      return res.end(JSON.stringify({ display_name: 'Street 7, Rawal Enclave, Islamabad, Pakistan', address: { suburb: 'Rawal Enclave', city: 'Islamabad', country_code: 'pk' } }));
    }
    res.statusCode = 404; res.end('{}');
  });
}).listen(port, () => console.log('mock osm on', port));
