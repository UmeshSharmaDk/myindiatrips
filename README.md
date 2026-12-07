# My India Trips

One Expo codebase for the website (myindiatrips.com), the Android app and the iOS app,
plus the admin panel at `/admin` and a small Node server (`server/`) with no dependencies.

## Run locally

```sh
npm install
npx expo export --platform web            # builds dist/
ADMIN_PASSWORD=devpass DATA_DIR=/tmp/mit node server/index.js   # http://localhost:3000
npm start                                 # Expo dev server for the apps
npm test && npm run typecheck
```

## How releases work

| Workflow | When | What |
|---|---|---|
| `release.yml` | every push to `main` | builds the website, the over-the-air app update and the server into `release/`, force-pushes it to the `production` branch. Hostinger auto-deploys myindiatrips.com from `production`. |
| `android.yml` | app code changes on `main` | builds the APK (artifact `myindiatrips-android`); the next release serves it at `/download/android`. |
| `ios.yml` | app code changes on `main` | builds an unsigned IPA (artifact `myindiatrips-ios`). |
| `ci.yml` | pull requests | typecheck, server tests, web build. |

Installed apps check `https://myindiatrips.com/updates/manifest` on every launch and when
reopened, so every merge to `main` reaches them without a new APK. A new APK/IPA is only needed
when native modules or `runtimeVersion` in `app.json` change (bump `runtimeVersion` then).

## Hostinger setup (one time)

- Node.js app for myindiatrips.com, Git: this repo, branch `production`, entry `server/index.js`, no build command.
- Environment variables `ADMIN_PASSWORD` (the admin panel password) and `SITE_HOST=myindiatrips.com`
  (www. and the old new. subdomain, pointed at the same app, redirect to it). Optional: `DATA_DIR`
  (default `~/myindiatrips-data` in the account's home, outside the deploy folder so packages and enquiries survive deploys).
- `new.myindiatrips.com` is an alias of the main site: installed apps from before the move still call it for
  updates and the API, and old printed QR codes point at it. Keep its DNS record.

## Optional secrets

- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`: sign the APK with your own key
  (needed for Play Store and to install a new APK over an old one). Without them the APK is debug-signed.
- iOS signing (Apple Developer account) can be added to `ios.yml` later; until then the IPA is unsigned.
