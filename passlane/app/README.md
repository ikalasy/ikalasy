# PassLane app

PassLane is an Android app for people studying for the US CDL (commercial driver's licence)
knowledge tests. It is an exam-prep engine driven by content packs: a daily session of about
10 questions with an explanation after every answer, spaced repetition for missed questions,
a forgiving streak (one automatic freeze per week, never sold), readiness per topic, practice
tests and a timed exam simulator. PassLane Plus (annual with a 7-day free trial, or monthly)
unlocks every pack, unlimited practice tests, the exam simulator, missed-question review and
AI "explain this differently". The binding product contract is `../SPEC.md`.

Built with Expo SDK 58, React Native 0.88, React 19.3, expo-router, TypeScript (strict), Jest
(`jest-expo`) and ESLint 9.

## Architecture

```
src/
  domain/         pure TypeScript, no React/Expo: types.ts (shared contract), dates, rng,
                  validatePack, srs (spaced repetition), session (daily/test/review/topic/demo
                  builders), scoring, readiness, streak (automatic weekly freeze), gating
                  (free vs Plus), pricing (paywall copy), plan (packs per licence/endorsement),
                  share, reminder, progress (state transitions, cumulative stats)
  content/        index.ts (getPacks/getPack/getFreePack/findQuestion, validates every pack),
                  generated.ts (written by scripts/sync-packs.js), fixtures/ (fallback packs)
  state/          AppStore.tsx (AppStoreProvider, useApp()), persistence.ts (AsyncStorage key
                  passlane/progress/v1, debounced writes), storage.ts
  billing/        BillingProvider/useBilling(); RevenueCat (react-native-purchases) on Android
                  with a key, in-memory mock on web/dev, "unavailable" service otherwise
  ai/             explainClient.ts: POST {EXPO_PUBLIC_PROXY_URL}/v1/explain per SPEC.md; never
                  throws; no proxy URL = feature shown as unavailable
  notifications/  reminders.ts: one opt-in daily local notification (expo-notifications)
  ui/             theme tokens and components (Text, Screen, Button, Card, OptionRow,
                  QuestionCard, LaneProgress, ToggleRow, ...)
  features/       onboarding (quiz), study (session helpers, ExplainBlock), share (result card)
  app/            expo-router routes:
                  _layout, index (redirect), onboarding -> demo -> paywall?from=onboarding,
                  (tabs)/ index (Today), practice, progress, settings,
                  session?mode=daily|practice|exam|review|topic&packId=&topicId=, result
scripts/sync-packs.js   bundles the content packs (see below)
e2e/serve.js            static server for the web export (SPA fallback)
e2e/run.js              Playwright end-to-end run against the web export
```

Free tier (enforced in `src/domain/gating.ts`, checked again inside `session.tsx` so deep
links cannot bypass it): the General Knowledge daily session plus one full practice test.
The free practice test is spent when its first question is answered (not at completion), so
quitting, reloading or killing the app mid-test cannot be used to take it again. Entitlement
is never persisted locally: it is read from the billing service on every start.
Everything else opens `/paywall?from=<feature>`.

## Run

```sh
npm install
npm start          # Expo dev server (runs sync-packs first)
npm run android    # dev server + Android device/emulator
npm run web        # web preview (uses the mock billing service)
```

## Test

```sh
npm test                          # Jest (runs sync-packs first)
npm run typecheck                 # tsc --noEmit
npm run lint                      # expo lint
npm run export:web && npm run e2e # web export + Playwright end-to-end run
npm run e2e:proxy                 # optional: second export with a stub proxy URL, AI explain flow
```

`npm run e2e` needs Playwright with Chromium, which is not an app dependency. `e2e/run.js`
resolves `playwright` from the app, from `NODE_PATH`, then from `/usr/lib/node_modules`,
`/usr/local/lib/node_modules` and `/opt/node22/lib/node_modules`. If it is installed elsewhere:
`NODE_PATH=/path/to/global/node_modules npm run e2e`. The run uses a 412x915 mobile viewport,
fails (exit code 1) on the first failed assertion or on any page error or `console.error`,
checks every visible control for an accessible name and a 44x44 px box, and writes screenshots
to `e2e/artifacts/` (git-ignored).

What the e2e run covers: fresh profile -> onboarding quiz -> demo (3 questions with
explanations) -> paywall honesty checks -> Today; a free daily session with right and wrong
answers and an explanation after each; result, share (clipboard on web); streak 1 and today's
progress; reload persistence; paywall for the exam simulator, missed review, topic sessions,
non-free packs, AI explain and deep links; one free practice test with the pass mark shown and
the second one gated (also after quitting the first one early, via deep link); mock purchase; exam simulator with a running timer and no feedback until
the end; missed-question review containing exactly the questions answered wrong; AI explain
unavailable without a proxy; Progress totals; reminder toggle reporting "not supported" on web.
`npm run e2e:proxy` also checks the AI explanation request body/headers against SPEC.md with a
stubbed proxy, the "AI-generated" label, the "Report this explanation" mail link and the 429
quota copy.

## Content packs

The app bundles packs at build time. `scripts/sync-packs.js` (run automatically before start,
test, web, export and `build:aab`) writes `src/content/generated.ts`:

- if `../content/packs/` holds pack files (every `*.json` except `index.json`), it imports each
  of them directly (`import p0 from '../../../content/packs/<packId>.json'`) and sets
  `CONTENT_SOURCE = 'bundled'`. New packs are picked up automatically;
- otherwise it imports the two small fixtures in `src/content/fixtures/` and sets
  `CONTENT_SOURCE = 'fixture'`.

`metro.config.js` adds `../content` to Metro's watch folders. Every pack is validated at
startup (`validatePack`/`validatePackSet`); an invalid pack is dropped with a warning instead
of crashing. Jest fails if a bundled pack is invalid, if `generated.ts` is stale, if a pack id
is unknown to `src/domain/plan.ts`, if a question id does not match `^[a-z0-9]+-[0-9]{4}$`, or
if `content/packs/index.json` disagrees with the packs. Pack ids in `PACK_IDS`
(`src/domain/plan.ts`): `cdl-general-knowledge` (the only free pack), `cdl-air-brakes`,
`cdl-combination-vehicles`, `cdl-hazardous-materials`, `cdl-passenger-transport`,
`cdl-tanker-vehicles`, `cdl-doubles-triples`, `cdl-school-bus`.

## Environment variables

Both are inlined at build time (Expo `EXPO_PUBLIC_*`), so set them before `expo start`,
`expo export` or the EAS build (for EAS: in `eas.json` `build.production.env` or as EAS
environment variables).

| Variable | Purpose | When unset |
| --- | --- | --- |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat public Android SDK key | dev builds and web use the mock billing service; a **release** Android build uses the "unavailable" service: prices are shown, purchase is disabled, Plus can never be granted |
| `EXPO_PUBLIC_PROXY_URL` | base URL of the AI explain proxy (`../proxy`), no trailing slash | "Explain this differently" shows "not available in this build"; everything else works offline |

No API key for the language model ships in the app; the proxy holds it.

## Building the Android App Bundle

```sh
npm run build:aab   # sync-packs, then eas build --platform android --profile production
```

- `eas.json` profile `production` builds an `app-bundle`; `preview` builds an installable APK.
  `app.json`: package `com.passlane.app`, `versionCode` 1 (bump it for every upload,
  `appVersionSource` is `local`), target SDK 36 via `expo-build-properties`; the compile SDK is left at the Expo SDK default (its libraries require 37 or later).
- Signing: let EAS generate and keep the upload keystore (first `eas build` asks), and enrol in
  Play App Signing. Keep a backup of the upload key (`eas credentials`).
- The app imports `../content/packs`, which is outside `passlane/app`. EAS uploads the whole git
  repository and builds in the `passlane/app` subdirectory, so run the build from a clean
  checkout where `passlane/content/packs` is committed (and `src/content/generated.ts` is
  current: `build:aab` regenerates it before uploading). Do not add `../content` to an
  `.easignore`.
- Local alternative (needs Android SDK + JDK 17):
  `npx expo prebuild --platform android` then `cd android && ./gradlew bundleRelease`
  (configure your own release signing in `android/app/build.gradle`; `android/` is
  git-ignored and regenerated by prebuild).
- `app.json` blocks `SYSTEM_ALERT_WINDOW` and the legacy storage permissions that the template
  would add; the merged manifest keeps `INTERNET`, `VIBRATE`, `com.android.vending.BILLING`,
  and (from expo-notifications) `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`.

## What a human must still do before release

- [ ] RevenueCat: create the project and Android app, entitlement `plus`, an offering with
      `passlane_plus_annual` and `passlane_plus_monthly`.
- [ ] Play Console: create the subscriptions `passlane_plus_annual` ($39.99/year with a 7-day
      free-trial offer) and `passlane_plus_monthly` ($7.99/month, no trial); link Play to
      RevenueCat (service account credentials).
- [ ] Set `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` for the production build (without it a release
      build cannot sell or grant Plus).
- [ ] Deploy the proxy (`../proxy`), give it the model API key and RevenueCat secret, and set
      `EXPO_PUBLIC_PROXY_URL` for the build.
- [ ] Replace the placeholder icon, adaptive icon and splash artwork in `assets/` (no splash
      screen plugin is configured yet; `expo-system-ui` is not installed, so prebuild warns that
      `userInterfaceStyle` is ignored on Android).
- [ ] Publish the privacy policy and fill in the Data safety form (`../store/`); confirm the
      support mailbox `support@passlane.app` (used by "Report this explanation" in
      `src/features/study/helpers.ts`) exists.
- [ ] Have a person check every question against its `source` section of the CDL manual before
      release.
- [ ] On real Android devices: test purchase, trial, cancel and restore through RevenueCat;
      notification permission, the daily reminder and its time; the native share sheet with the
      result image; the hardware back button; TalkBack and font scaling; fonts and layout.
      None of this was verified here (no emulator was available; see below).
- [ ] Play closed test with at least 12 testers opted in for 14 continuous days before applying
      for production access.

## What was verified, and how

Verified in this repository without a device: Jest unit/component tests, `tsc --noEmit`,
`expo lint`, `expo export --platform web`, the Playwright run above against the web export
(Chromium, 412x915), `npx expo config --type public` (package `com.passlane.app`) and an
offline `npx expo prebuild --platform android --no-install` in a throwaway copy
(`targetSdkVersion=36`, manifest permissions as listed above). `compileSdkVersion` was 36 in that run and has since been left at the Expo default, because Expo SDK 58 libraries require compiling against 37 or later.
The web preview uses the mock billing service and has no notifications; RevenueCat, local
notifications, native sharing, AsyncStorage on device and the real proxy were not exercised.
`npx expo-doctor` could not complete its two online checks (Expo API and React Native
Directory are not reachable from the build machine); the 18 offline checks passed.
