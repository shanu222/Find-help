# Android app (APK and AAB)

The app wraps the same web build with Capacitor. `capacitor.config.json` is included:
- app id `com.resiliencetechlabs.nearby`
- name `Nearby`

## One-time setup
```bash
npm install
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/app
API_URL=https://YOUR-RAILWAY-DOMAIN.up.railway.app PUBLIC_URL=https://YOUR-APP.vercel.app npm run build:android
npx cap add android
npx cap sync android
```
On Windows PowerShell, set the variables first: `$env:API_URL="https://…"; $env:PUBLIC_URL="https://…"; $env:NO_ADMIN="1"; node build.mjs`

### Location permission (required)
Add these lines inside `<manifest>` in `android/app/src/main/AndroidManifest.xml`:
```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```
The app asks for location the first time it opens. If the user says no, they can still choose their area by search.

### Allow the app to call the API
Railway's `ALLOWED_ORIGINS` must include `https://localhost`, which is what Capacitor apps use.

### Icons
- In Android Studio, go to **File → New → Image Asset** and use `public/icons/maskable-512.png`.
- For the Play Store listing, use `public/icons/icon-512.png`; a large version is in `public/icons/play-store-1024.png`.

## Every release
```bash
npm run build:android && npx cap sync android && npx cap open android
```
In Android Studio:
1. Raise `versionCode` and `versionName` in `android/app/build.gradle`.
2. Build the file you need:
   - **APK:** go to **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
   - **AAB for Google Play:** go to **Build → Generate Signed App Bundle / APK → Android App Bundle**. Keep your upload keystore safe.

## Play Store notes
- **Category:** Maps & Navigation (or Lifestyle).
- **Data safety:**
  - Location is used for app functionality and is not stored.
  - Name, email and phone are collected for an account.
  - Photos are collected when users upload them for their listings.
  - Users can delete their account in the app.
- **Privacy policy link:** `https://YOUR-APP.vercel.app/#/privacy`.

## Changes from the admin panel
The Android app downloads the admin settings every time it starts, exactly like the website. App name inside the app, colours, texts, banner, categories, features, pages and AI all change without a new APK/AAB. Only the launcher name and icon on the phone's home screen and the app ID (`com.resiliencetechlabs.nearby`) are fixed in the package; change those in Android Studio and upload a new version.

## Admin panel is not in the app
`npm run build:android` leaves the admin panel out of the APK/AAB. Manage everything from the website: `https://YOUR-APP.vercel.app/admin`.

## Google sign-in in the Android app
Google does not allow its sign-in page inside app web views, so the Android app uses the native plugin:
```
npm install @capacitor-firebase/authentication firebase
npx cap sync android
```
1. In Firebase → Project settings → **Add app → Android**, package name `com.resiliencetechlabs.nearby`, and add your app's **SHA-1** and **SHA-256** (Android Studio → Gradle → signingReport, and the Play Console → App integrity → App signing key).
2. Download `google-services.json` into `android/app/`.
3. In `capacitor.config.json` add: `"plugins": { "FirebaseAuthentication": { "skipNativeAuth": false, "providers": ["google.com"] } }`
The app detects the plugin automatically. Without it, the Android app shows email sign-in only for Google users ("Please use email for now").
