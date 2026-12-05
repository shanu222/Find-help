# Nearby: find anything near you, anywhere in the world

Nearby helps people in any country find electricians, plumbers, mechanics, hotels, car washes, clinics, tutors and 60 other kinds of businesses and workers near them. Shop owners and skilled workers list themselves free, with an exact map pin, phone, WhatsApp, opening hours and photos.

Built by Resilience Technologies Labs.

## Get help with any problem
- **Snap, speak or type:** take a photo of the problem (leaking pipe, broken socket, flat tyre…), speak it, or type it in any language. AI works out the problem, how urgent it is, safe things to do while waiting, and the right kind of pro, then lists the nearest ones straight away (available and open first). An emergency shows a clear safety warning. Without an AI key, typed problems still work by matching words on the device.
- **Ask nearby pros:** post the problem (with a photo); pros in that category nearby get it under **Jobs near me**, with a badge, and reply with a time and price. The requester sees replies under **My requests** with Call and WhatsApp buttons. Their own phone number is never shown.
- **Available now:** businesses and workers switch on a green badge for 2, 4 or 8 hours and appear first; customers can filter by it.
- **Home rails:** Available now, Featured (set by the admin), Top rated near you and Recently viewed.
- **Dark mode:** automatic, or chosen in Account → Appearance.

## Accounts
- **Continue with Google** (Firebase Authentication; tokens verified on the server) or email and password.
- **Email verification code** (6 digits, from `nearby@sustainablesolution360.com` through Resend) before listing, posting or reviewing; **Forgot password** by email code.

## Admin panel and AI
- **Admin panel** at `/admin` (its own page, not linked from the user app or included in the Android build): change the app name, colours, texts, announcement bar, maintenance mode, features, limits, categories, pages and every other setting; manage listings, users and reports; see stats. Changes reach the website and the Android app on their next start, with no new build.
- **AI from any provider:** add or remove API keys for OpenAI, Anthropic (Claude), Google Gemini, Groq, Mistral, DeepSeek, xAI, OpenRouter, Together, Perplexity or any OpenAI-compatible service. Keys are encrypted and tried in priority order with automatic fallback.
- **AI features:** "Describe your problem" finds the right categories (with Open now / Comes to you) in any language, and AI writes listing descriptions for owners.

## Works worldwide, adapts to each country
When the app opens it works out the country (device language, then the visitor's network country from Vercel, then the real location once shared or chosen) and changes its behaviour to match:

| | Example: Pakistan | Example: United Kingdom | Example: United States |
|---|---|---|---|
| Service names | Petrol pump, Property dealer, Tuition | Petrol station, Estate agent, Tyre fitter | Gas station, Tire shop, Coffee shop |
| Popular categories | Electrician, plumber, AC repair, tuition… | Restaurant, café, pharmacy, cleaner… | Restaurant, café, pharmacy, cleaner… |
| Distance | km / m | miles / ft | miles / ft |
| Price range | Rs, Rs, Rs | £, ££, £££ | $, $$, $$$ |
| Clock | 9 am – 9 pm | 09:00 – 21:00 | 9 am – 9 pm |
| Week starts | Sunday | Monday | Sunday |
| Phone format | 0300 1234567 → +923001234567 | 07400 123456 → +447400123456 | (415) 555-2671 → +14155552671 |

- Moving to a place in another country (GPS or area search) switches the country automatically and tells the user.
- Users can also pick their country and km/miles by hand (location sheet or Account → Country & units).
- Each listing stores its **country** (for phone checks) and **time zone**, so "Open now" is right for someone viewing from anywhere.
- Search understands words in many languages: English, Urdu/Hindi (Latin and native script), Arabic, Spanish, French, Portuguese, German, Turkish, Indonesian/Malay and Swahili (*bijli*, *fontanero*, *plombier*, *صيدلية*, *tukang listrik*…).
- Phone numbers are validated for all 245 countries and regions with libphonenumber.
- The interface text is English for now.

## Features

**For people searching**
- **Location:** detects your location automatically, or you search any city or area in the world.
- **Never empty:** nearby businesses from OpenStreetMap are shown alongside owner listings, so the app is useful from day one. Each card says where it comes from ("On Nearby" or "Map listing").
- **Categories and search:**
  - 60 categories in 9 groups: home services, food & stay, car & bike, health, shopping, beauty, education, services, places.
  - Search understands everyday local words in many languages (see above).
- **Filters:** distance (1–25 km or 1–15 miles), Open now, Top rated, "Comes to you" (workers who travel to customers).
- **Map:** a full map view with category filters and a "Search this area" button, plus a map beside the results on bigger screens.
- **Business page:** Call, WhatsApp (with a ready greeting), Google Maps directions, share, photos, opening hours with live open/closed status, reviews and star ratings, and a report button.
- **Saved:** bookmark places for later, stored on the device.

**For businesses and workers**
- **6-step listing:**
  1. Shop or service.
  2. Category.
  3. Details: name, phone, WhatsApp, description, price range, website.
  4. Location: move the map under a fixed pin (accurate on phones), use your current location, or search an address. Workers also set how far they travel.
  5. Opening hours: custom hours with the business's time zone, 24/7, or don't show.
  6. Photos: up to 6, shrunk on the phone before upload.
- **Draft saved automatically**, so nothing is lost if the app closes.
- **My listings:** edit, pause or go live, delete, and see how many views each listing gets.
- **Claim a map listing:** "Is this your business?" opens a pre-filled form.

**Safety and quality**
- **Checks on every listing:** phone numbers are checked for the listing's country and stored in international form, offensive words are rejected, and only photos uploaded through the app are accepted (the real file type is checked).
- **Reports:** a listing reported 5 times is hidden automatically until an admin reviews it.
- **Limits:** rate limits are set so users sharing one mobile network (common on mobile networks worldwide) aren't blocked.
- **Accounts:** passwords are hashed with scrypt and sessions can be signed out. Users can delete their account and all their data.

## Stack
| Part | Where | Notes |
|---|---|---|
| Web app | Vercel | Vanilla JS + Leaflet maps, one fast page (about 520 KB with phone metadata for every country), installable PWA, Android-ready via Capacitor |
| API | Railway | Node.js, no framework |
| Database | Railway PostgreSQL | Listings, accounts, reviews, reports, map cache |
| Photos | Cloudflare R2 | Optional. Without R2, photos are stored in PostgreSQL automatically |
| Country detection | Vercel function `api/where.js` | Returns only the visitor's country code from Vercel's network; nothing stored |
| Map data | OpenStreetMap | Overpass (places) and Nominatim (addresses), cached on the server for 7 days |

## Commands
```bash
npm install
npm run build          # -> dist/  (set API_URL to your Railway URL)
npm start              # API server (needs DATABASE_URL, TOKEN_PEPPER)
npm test               # 162 server checks (needs PostgreSQL)
node tests/seed.mjs    # demo listings in Pakistan and London for the browser test
npm run test:e2e       # 92 browser checks (server + tests/mock-osm.mjs running)
python3 tests/admin_e2e.py  # 47 admin panel checks
python3 tests/features_e2e.py  # 34 checks: sign-in, photo help, requests, available now, rails, dark mode
python3 tests/responsive_audit.py  # every page on 11 screen sizes, 280px to 2560px and landscape
```

See `docs/DEPLOYMENT.md` for Railway, Vercel and Cloudflare R2, and `docs/ANDROID.md` for the APK/AAB.
