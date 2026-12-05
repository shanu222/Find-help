# Qareeb: find anything near you

Qareeb (قریب, "near") helps people find electricians, plumbers, mechanics, hotels, car washes, clinics, tutors and 60 other kinds of businesses and workers near them. Shop owners and skilled workers list themselves free, with an exact map pin, phone, WhatsApp, opening hours and photos.

Built by Resilience Technologies Labs.

## Features

**For people searching**
- **Location:** detects your location automatically, or you search any area ("Saddar Rawalpindi").
- **Never empty:** nearby businesses from OpenStreetMap are shown alongside owner listings, so the app is useful from day one. Each card says where it comes from ("On Qareeb" or "Map listing").
- **Categories and search:**
  - 60 categories in 9 groups: home services, food & stay, car & bike, health, shopping, beauty, education, services, places.
  - Search understands everyday local words: *bijli* → Electrician, *nai* → Barber, *darzi* → Tailor, *mistri* → Mechanic/Mason, *dawai* → Pharmacy.
- **Filters:** distance (1–25 km), Open now, Top rated, "Comes to you" (workers who travel to customers).
- **Map:** a full map view with category filters and a "Search this area" button, plus a map beside the results on bigger screens.
- **Business page:** Call, WhatsApp (with a ready greeting), Google Maps directions, share, photos, opening hours with live open/closed status, reviews and star ratings, and a report button.
- **Saved:** bookmark places for later, stored on the device.

**For businesses and workers**
- **6-step listing:**
  1. Shop or service.
  2. Category.
  3. Details: name, phone, WhatsApp, description, price range, website.
  4. Location: move the map under a fixed pin (accurate on phones), use your current location, or search an address. Workers also set how far they travel.
  5. Opening hours: custom hours, 24/7, or don't show.
  6. Photos: up to 6, shrunk on the phone before upload.
- **Draft saved automatically**, so nothing is lost if the app closes.
- **My listings:** edit, pause or go live, delete, and see how many views each listing gets.
- **Claim a map listing:** "Is this your business?" opens a pre-filled form.

**Safety and quality**
- **Checks on every listing:** phone numbers are checked and normalised (0300… → +92300…), offensive words are rejected, and only photos uploaded through the app are accepted (the real file type is checked).
- **Reports:** a listing reported 5 times is hidden automatically until an admin reviews it.
- **Limits:** rate limits are set so users sharing one mobile network (common in Pakistan) aren't blocked.
- **Accounts:** passwords are hashed with scrypt and sessions can be signed out. Users can delete their account and all their data.

## Stack
| Part | Where | Notes |
|---|---|---|
| Web app | Vercel | Vanilla JS + Leaflet maps, one fast page (about 370 KB), installable PWA, Android-ready via Capacitor |
| API | Railway | Node.js, no framework |
| Database | Railway PostgreSQL | Listings, accounts, reviews, reports, map cache |
| Photos | Cloudflare R2 | Optional. Without R2, photos are stored in PostgreSQL automatically |
| Map data | OpenStreetMap | Overpass (places) and Nominatim (addresses), cached on the server for 7 days |

## Commands
```bash
npm install
npm run build          # -> dist/  (set API_URL to your Railway URL)
npm start              # API server (needs DATABASE_URL, TOKEN_PEPPER)
npm test               # 54 server checks (needs PostgreSQL)
npm run test:e2e       # 70 browser checks (server + tests/mock-osm.mjs running)
```

See `docs/DEPLOYMENT.md` for Railway, Vercel and Cloudflare R2, and `docs/ANDROID.md` for the APK/AAB.
