# Deploying Find Help

Order: **1. Railway (API + database) → 2. Cloudflare R2 (photos, optional) → 3. Vercel (web app).**

## 1. Railway: API and PostgreSQL
1. Go to **New Project → Deploy from GitHub repo** and pick `shanu222/find-help`.
2. Click **+ New → Database → PostgreSQL**.
3. Go to **Settings → Networking → Generate Domain**, using port `8080`. Copy the address, for example `https://find-help-production.up.railway.app`.
4. In the find-help service, go to **Variables → Raw Editor** and paste:
```
DATABASE_URL=${{Postgres.DATABASE_URL}}
NODE_ENV=production
TOKEN_PEPPER=PASTE-A-LONG-RANDOM-SECRET
ALLOWED_ORIGINS=https://YOUR-APP.vercel.app,https://localhost
PUBLIC_API_URL=https://YOUR-RAILWAY-DOMAIN.up.railway.app
ADMIN_KEY=PASTE-ANOTHER-LONG-RANDOM-SECRET
CONTACT_EMAIL=shahnawaz@sustainablesolution360.com
```
   - Make each secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - **Never change `TOKEN_PEPPER`** after launch, or everyone is signed out.
   - `CONTACT_EMAIL` is sent to OpenStreetMap with map requests, as their usage policy asks.
5. **Deploy.** Open `https://YOUR-RAILWAY-DOMAIN/api/health` and check it shows `"ok":true,"db":true`. The tables are created automatically.

## 2. Cloudflare R2: photos (recommended, optional)
Without R2, photos are saved in PostgreSQL, which works fine at the start. Switch to R2 when you grow; it's cheaper and faster.
1. In the Cloudflare dashboard, go to **R2 → Create bucket** and name it `find-help-photos`.
2. Open the bucket, go to **Settings → Public access**, and turn on the **R2.dev subdomain** (or connect a custom domain such as `photos.yourdomain.com`). Copy the public URL.
3. Go to **R2 → Manage R2 API Tokens → Create API token** with permission **Object Read & Write**, restricted to this bucket. Copy the Access Key ID and the Secret Access Key.
4. Your **Account ID** is shown on the R2 overview page.
5. Add these variables in Railway, then redeploy:
```
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY_ID=your-access-key-id
R2_SECRET_ACCESS_KEY=your-secret-access-key
R2_BUCKET=find-help-photos
R2_PUBLIC_URL=https://pub-xxxxxxxx.r2.dev
```
`/api/health` will then show `"storage":"cloudflare-r2"`. Photos uploaded before R2 keep working from the database.

## 3. Vercel: web app
1. Go to **Add New → Project** and import `shanu222/find-help`. Leave the build settings as they are, because `vercel.json` sets them.
2. Go to **Settings → Environment Variables** and add:
```
API_URL=https://YOUR-RAILWAY-DOMAIN.up.railway.app
PUBLIC_URL=https://YOUR-APP.vercel.app
```
3. **Deploy.** After changing variables, go to **Deployments → ⋯ → Redeploy**, because the values are built into the page.
4. Put the final Vercel address into Railway's `ALLOWED_ORIGINS`.
5. Check country detection: open `https://YOUR-APP.vercel.app/api/where`. It should show your country, for example `{"country":"PK"}`. This small Vercel function (`api/where.js`) is deployed automatically; the app uses it on first open, before the user shares a location. The Android app calls it through `PUBLIC_URL`.

### Map tiles (when you grow)
By default the map uses OpenStreetMap's free tiles, which is fine for testing and light use. OpenStreetMap asks heavy users to use a tile provider. When traffic grows, create a free key at MapTiler or Stadia Maps and set these in Vercel:
```
TILE_URL=https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=YOUR_KEY
TILE_ATTRIBUTION=© MapTiler © OpenStreetMap contributors
```

### Address search and map data at worldwide scale
The server uses the free public OpenStreetMap services (Nominatim for address search, Overpass for nearby places). Results are cached, and the server keeps to their limits (about 1 address search per second for the whole server). That's fine while you grow. When many countries are using the app at once, point the server at a paid or self-hosted service with the same API, then redeploy:
```
NOMINATIM_URL=https://your-nominatim-provider.example.com
OVERPASS_URL=https://your-overpass-provider.example.com/api/interpreter
```

## Moderation
- List reported listings:
  `curl -H "X-Admin-Key: YOUR_ADMIN_KEY" https://YOUR-RAILWAY-DOMAIN/api/admin/reports`
- Restore or hide a listing:
  `curl -X POST -H "X-Admin-Key: YOUR_ADMIN_KEY" -H "Content-Type: application/json" -d '{"status":"active"}' https://YOUR-RAILWAY-DOMAIN/api/admin/businesses/ID`

## Variables reference
| Variable | Where | Required | Purpose |
|---|---|---|---|
| DATABASE_URL | Railway | yes | PostgreSQL |
| TOKEN_PEPPER | Railway | yes | Protects sign-in tokens (32+ characters, never change) |
| ALLOWED_ORIGINS | Railway | yes | Sites allowed to use the API (comma-separated) |
| PUBLIC_API_URL | Railway | recommended | Full links for photos stored in the database |
| ADMIN_KEY | Railway | for moderation | Admin endpoints |
| CONTACT_EMAIL | Railway | recommended | Contact sent to OpenStreetMap services |
| R2_* | Railway | optional | Cloudflare R2 photo storage |
| OSM_CACHE_DAYS | Railway | no (7) | How long map results are cached |
| API_URL | Vercel / Android | yes | Railway address |
| PUBLIC_URL | Vercel / Android | recommended | Website address for share links and country detection in the Android app |
| NOMINATIM_URL, OVERPASS_URL | Railway | optional | Your own map data services at large scale |
| TILE_URL, TILE_ATTRIBUTION | Vercel / Android | optional | Map tile provider |
