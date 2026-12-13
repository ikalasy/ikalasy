# PassLane app

PassLane is an Android app for people studying for the US CDL (commercial driver's licence)
knowledge tests. It is an exam-prep engine driven by content packs: a daily session of about
10 questions with an explanation after every answer, spaced repetition for missed questions,
a forgiving streak (one automatic freeze per week, never sold), readiness per topic, practice
tests and a timed exam simulator. The binding product contract is `../SPEC.md`.

## Tiers

| | Free | Full Unlock | PassLane Pro |
| --- | --- | --- | --- |
| Price | free | $4.99 one-time (`passlane_full_unlock`, non-consumable) | `passlane_pro_annual` $39.99/yr with a 7-day free trial (pre-selected), or `passlane_pro_monthly` $7.99/mo |
| Entitlement | none | `unlock` | `pro` (the app treats `pro` as implying `unlock`) |
| Packs | General Knowledge | all eight | all eight |
| Practice tests | 10 in total (spent on the first answer) | unlimited | unlimited |
| Exam simulator, missed-question review | no | yes | yes |
| Study mode (daily, topic and missed-review sessions) | 30 answered questions per local day | 30 per local day | no limit |
| Ads | yes | yes | no |
| AI "explain this differently" | no | no | yes |

Rules live in pure modules: `src/domain/gating.ts` (`canAccess`, `studyPacks`), `src/domain/limits.ts`
(daily study cap, free practice tests, reset time, limit copy) and `src/domain/pricing.ts` (product
ids, offers, paywall copy). `session.tsx` checks the same gate again, so deep links cannot bypass it.

- **Daily study cap.** Daily, topic and missed-review answers are counted in `progress.studyCount`
  (`{ day, answered }`, latest local day only). Practice tests and the exam simulator never count. The
  count resets at local midnight; if the clock is moved backwards (or the user flies west past
  midnight) the stored later day is kept, so no fresh allowance is handed out. When the cap is hit
  mid-session the question is still explained, then the session ends with a result for what was
  answered and a notice saying what the limit is, when it resets and that only Pro removes it. Starting
  a capped session opens `/limit` (the honest limit screen). Nothing is deleted.
- **Free practice tests.** `progress.freePracticeTestsUsed` is spent on the first answer of a test, so
  quitting or reloading cannot retake one. Saves from the previous release (limit 1, no `studyCount`)
  hydrate unchanged: a user who used their one test has 9 left.
- **Entitlement** is never persisted locally; it is read from the billing service on every start.
- **Paywall** (`/paywall?from=<reason>`): close button from the first frame; a Free / Full Unlock / Pro
  comparison in side-by-side columns, then the Full Unlock offer ("One-time purchase, not a
  subscription", what it includes and what it does not) and the Pro offer (annual pre-selected with
  its per-month price, body-size disclosure with price after trial, renewal and "Cancel anytime in
  Google Play"). `from` = `lockedPack`, `practiceTest`, `examSimulator`, `missedReview` say "Full Unlock
  is enough"; `aiExplain`, `dailyCap`, `removeAds` say only Pro helps. The Full Unlock price is not
  credited toward Pro and the app never says it is. Settings shows the current tier, Restore purchases,
  an upgrade path from Full Unlock to Pro, "Remove ads with Pro", and "Privacy choices".
- **Privacy policy.** Settings ("Your data") and the paywall (below the offers) each have a "Privacy
  policy" link (`settings-privacy-policy`, `paywall-privacy-policy`; role link, at least 48dp) that opens
  `PRIVACY_POLICY_URL` = `https://getpasslane.app/privacy` (`src/features/links.ts`, the only place the
  URL lives). If nothing can open it (no browser), the screen stays and shows the address instead.
- **Support ID.** Settings > Support shows the RevenueCat app user id (`useBilling().appUserId`) as the
  "Support ID" (`settings-support-id`) with a "Copy Support ID" button (`settings-support-id-copy`,
  `expo-clipboard`) and the line "Quote this ID when you ask about a purchase or request deletion of
  your data." It is the only way to tie a support request to a purchase, since there is no account.
  Builds with the "unavailable" billing service (no RevenueCat key) show "Not available in this build"
  and no copy button; web and dev builds (mock billing service) show `mock-user`.

Built with Expo SDK 58, React Native 0.88, React 19.3, expo-router, TypeScript (strict), Jest
(`jest-expo`) and ESLint 9.

## Architecture

```
src/
  domain/         pure TypeScript, no React/Expo: types.ts (shared contract), dates, rng,
                  validatePack, srs (spaced repetition), session (daily/test/review/topic/demo
                  builders), scoring, readiness, streak (automatic weekly freeze), gating
                  (free / unlock / pro), limits (daily study cap, free tests), pricing (products,
                  paywall copy), plan (packs per licence/endorsement), share, reminder, progress
  content/        index.ts (getPacks/getPack/getFreePack/findQuestion, validates every pack),
                  generated.ts (written by scripts/sync-packs.js), fixtures/ (fallback packs)
  state/          AppStore.tsx (AppStoreProvider, useApp()), persistence.ts (AsyncStorage key
                  passlane/progress/v1, debounced writes), storage.ts
  billing/        BillingProvider/useBilling() -> { tier: 'free'|'unlock'|'pro', isPro, hasUnlock, ... };
                  RevenueCat (react-native-purchases) on Android with a key, in-memory mock on
                  web/dev, "unavailable" service otherwise
  ads/            AdsProvider/useAds(), <AdBanner placement>; policy.ts (pure rules);
                  backend.android.tsx (react-native-google-mobile-ads); backend.tsx (no-op: web,
                  iOS, Jest never import the native module)
  ai/             explainClient.ts: POST {EXPO_PUBLIC_PROXY_URL}/v1/explain per SPEC.md; never
                  throws; no proxy URL = feature shown as unavailable
  notifications/  reminders.ts: one opt-in daily local notification (expo-notifications)
  ui/             theme tokens and components (Text, Screen, Button, Card, OptionRow,
                  QuestionCard, LaneProgress, ToggleRow, ...)
  features/       onboarding (quiz), study (session helpers, ExplainBlock), share (result card)
  app/            expo-router routes:
                  _layout, index (redirect), onboarding -> demo -> paywall?from=onboarding,
                  (tabs)/ index (Today), practice, progress, settings,
                  session?mode=daily|practice|exam|review|topic&packId=&topicId=, result, limit
scripts/sync-packs.js   bundles the content packs (see below)
e2e/serve.js            static server for the web export (SPA fallback)
e2e/run.js              Playwright end-to-end run against the web export
```

## Ads (AdMob)

Free and Full Unlock users only, exactly as SPEC.md "Ads": a banner at the end of the Today, Practice
and result screens (inline, never over a control) and at most one interstitial after a finished
practice test or exam (not after one stopped early). Never during a question, on onboarding, the demo,
the paywall or the limit screen; no rewarded ads; nothing on web.

- Library: `react-native-google-mobile-ads` 17.6.0 (peer `react-native >= 0.86`), Expo config plugin
  in `app.json`. All ad code is in `src/ads/`; only `backend.android.tsx` imports the library (a Jest
  test enforces this), so the web bundle and Jest never load it.
- Start: the SDK is started lazily, the first time a placement mounts, and only once billing has
  reported the tier; never for Pro. It runs the UMP consent flow (`AdsConsent.gatherConsent()`)
  first, then `setRequestConfiguration({ maxAdContentRating: G, tagForChildDirectedTreatment: false,
  tagForUnderAgeOfConsent: false })` (general, non-child audience), then `mobileAds().initialize()`.
  No request is made unless UMP says `canRequestAds`. Settings > "Privacy choices" reopens the form
  (`AdsConsent.showPrivacyOptionsForm()`).
- Any failure (consent, load, show, a crashing view) renders nothing; no screen waits for an ad.
- App id: `app.json` carries the real PassLane AdMob app id `ca-app-pub-6458693514840635~6079428693`
  (`androidAppId` of the `react-native-google-mobile-ads` plugin). The `ADMOB_ANDROID_APP_ID`
  environment variable still overrides it at build time (`app.config.js` swaps it in). The iOS app id
  is still Google's sample; there is no iOS build.
- Unit ids: the library's `TestIds` unless `EXPO_PUBLIC_ADMOB_BANNER_ID` /
  `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID` are set. Only the `production` profile in `eas.json` sets them
  (see "Release configuration"), so every other build shows Google's test ads.
- The merged manifest keeps `com.google.android.gms.permission.AD_ID` (added by the Google Mobile
  Ads SDK); do not add it to `blockedPermissions`.

## Release configuration

The identifiers below are public (they ship inside the app), so they are committed.

| What | Value | Where it lives |
| --- | --- | --- |
| AdMob Android app id | `ca-app-pub-6458693514840635~6079428693` | `app.json` (plugin `androidAppId`); `ADMOB_ANDROID_APP_ID` overrides it |
| AdMob banner unit | `ca-app-pub-6458693514840635/5801720384` | `eas.json` `build.production.env.EXPO_PUBLIC_ADMOB_BANNER_ID` |
| AdMob interstitial unit | `ca-app-pub-6458693514840635/6107348852` | `eas.json` `build.production.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID` |
| RevenueCat Google Play public SDK key | `goog_keTCZLRJUQUSfEqaOjAikwWEHWa` | `eas.json` `build.production.env` and `build.preview.env` (`EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`) |
| AI explain proxy URL | `https://passlane-proxy.williambroberts13.workers.dev` | `eas.json` `build.production.env.EXPO_PUBLIC_PROXY_URL` (not in `preview`: the proxy is not deployed yet, so test builds show "not available in this build") |

- **Test builds use test ads.** The `preview` profile (installable APK for testers) sets the RevenueCat
  key but deliberately not the ad unit ids, so it shows Google's test ads. Never put the real unit ids
  in a test build or tap the real ads yourself: clicks on your own live ads break AdMob policy and can
  get the account suspended. (`eas.json` is plain JSON and cannot carry this note, hence it is here.)
  Register test devices in AdMob if you must check live ads on a release build.
- **Release builds fail loudly when anything is missing.** `scripts/release-config.js` exports
  `checkReleaseConfig(env, expoConfig)`, a pure function that returns every problem: the AdMob app
  id, `EXPO_PUBLIC_ADMOB_BANNER_ID`, `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID` or
  `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` missing; `EXPO_PUBLIC_PROXY_URL` missing or not an https URL; Google's sample app id or any
  `ca-app-pub-3940256099942544` unit id; a malformed id (app id `ca-app-pub-<16 digits>~<10 digits>`,
  unit ids `ca-app-pub-<16 digits>/<10 digits>`); unit ids from another publisher than the app id; a
  RevenueCat key that does not start with `goog_`. `app.config.js` calls it and throws one error
  listing every problem when the build is a release build: `EAS_BUILD_PROFILE=production` or
  `PASSLANE_RELEASE=1`. Any other build, Jest, lint, the web export and `expo config` are unaffected.
  Tests: `scripts/__tests__/release-config.test.ts`.
- `npm run check:release` (`PASSLANE_RELEASE=1 node scripts/release-config.js`) runs the same check
  against `app.json` + `app.config.js` and the current environment; CI runs it with the production
  values. Example:

  ```sh
  EXPO_PUBLIC_ADMOB_BANNER_ID=ca-app-pub-6458693514840635/5801720384 \
  EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID=ca-app-pub-6458693514840635/6107348852 \
  EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_keTCZLRJUQUSfEqaOjAikwWEHWa \
  EXPO_PUBLIC_PROXY_URL=https://passlane-proxy.williambroberts13.workers.dev \
  npm run check:release   # exit 0: "Release configuration OK: ..."
  npm run check:release   # without them: exit 1, lists the four missing variables
  ```
- `android.allowBackup` is `false` in `app.json`: study data stays on the phone (as the privacy policy
  says) and is not copied to Google Drive backups or device-to-device transfer.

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

What the e2e run covers: fresh profile -> onboarding quiz -> demo -> paywall honesty checks for the
new layout (Free / Full Unlock / Pro columns side by side, what each includes, one-time label,
annual pre-selected with per-month price, body-size disclosures, no timers/discounts/weekly/ads, a
"Privacy policy" link on every paywall, and "Full Unlock is enough" vs "only Pro" by entry point;
the link opens the policy in a new tab) -> Today; a free daily session (counts 10
toward the cap), result, share, reload persistence; paywall for the exam simulator, missed review,
locked packs, AI explain and deep links; a free GK topic session opens; one free practice test that
does not touch the cap; the 11th practice test gated (state seeded with 10 used, tab and deep link);
the daily cap reached mid-session (seeded with 28 study answers): the session ends after 2 answers
with a 2/2 result and a limit notice, Today shows the limit, `/limit` says what, when it resets and
what removes it, deep links to daily/topic go there too; a mock Full Unlock purchase opens every pack
but keeps the cap (missed review is capped too); exam simulator with a running timer; Settings shows
"Full Unlock", the upgrade path to Pro, "Privacy choices", the "Privacy policy" link and the Support ID
`mock-user` (the copy button puts it on the clipboard); a mock Pro purchase removes the cap;
missed-question review with exactly the questions answered wrong; Progress totals; Settings shows
"PassLane Pro" and its "Privacy policy" link opens `https://getpasslane.app/privacy` in a new tab
(answered by a local stub, no network); no ad element ever renders on web; the 10th free test is spent on its first answer
(quit, then the deep link goes to the paywall). `npm run e2e:proxy` checks that a Full Unlock user
gets the Pro paywall for AI explain without any proxy call, then (after a mock Pro purchase) the
request body/headers against SPEC.md, the "AI-generated" label, the report link and the 429 copy.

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

The `EXPO_PUBLIC_*` ones are inlined at build time (Expo `EXPO_PUBLIC_*`), so set them before `expo start`,
`expo export` or the EAS build (for EAS: in `eas.json` `build.production.env` or as EAS
environment variables).

| Variable | Purpose | When unset |
| --- | --- | --- |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat public Android SDK key (set in `eas.json` for `production` and `preview`) | dev builds and web use the mock billing service; a **release** Android build uses the "unavailable" service: prices are shown, purchase is disabled, Full Unlock and Pro can never be granted |
| `EXPO_PUBLIC_PROXY_URL` | base URL of the AI explain proxy (`../proxy`), no trailing slash (set in `eas.json` for `production` only; required for a release build) | "Explain this differently" shows "not available in this build"; everything else works offline |
| `EXPO_PUBLIC_ADMOB_BANNER_ID` | real AdMob banner unit id (set in `eas.json` for `production` only) | Google's test banner unit |
| `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID` | real AdMob interstitial unit id (set in `eas.json` for `production` only) | Google's test interstitial unit |
| `ADMOB_ANDROID_APP_ID` | override for the AdMob app id, read by `app.config.js` at build time (not `EXPO_PUBLIC_`, not in the JS bundle) | the real app id in `app.json` |
| `PASSLANE_RELEASE` | `1` makes `app.config.js` enforce the release check (as `EAS_BUILD_PROFILE=production` does) | no check |

The AI proxy request carries `Authorization: Bearer <RevenueCat app user id>`; the proxy checks the
`pro` entitlement only, so a Full Unlock user gets 401, which the app shows as "needs PassLane Pro"
(the app never calls the proxy unless the tier is Pro).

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

- [ ] Play Console: create the subscriptions `passlane_pro_annual` ($39.99/year, base plan with a
      7-day free-trial offer) and `passlane_pro_monthly` ($7.99/month, no trial), and the one-time
      in-app product `passlane_full_unlock` ($4.99, managed product, not consumed). Link Play to
      RevenueCat (service account credentials).
- [ ] RevenueCat: project and Android app; entitlements `pro` (attach both subscriptions) and
      `unlock` (attach `passlane_full_unlock`; attaching the Pro products to it too is optional, the
      app treats `pro` as implying `unlock`); a current offering with packages for
      `passlane_pro_annual` (annual), `passlane_pro_monthly` (monthly) and `passlane_full_unlock`
      (the lifetime package). If the unlock is not in the offering, the app fetches it by product id.
      The old `plus` entitlement and `passlane_plus_*` products are no longer read.
- [x] RevenueCat key, AdMob app id and unit ids are wired in (see "Release configuration"); a
      production build without them fails.
- [ ] AdMob: in Privacy & messaging, publish a GDPR (and US states) consent message, which the UMP
      flow shows; set the app's audience as not child-directed and the max content rating to G;
      add `app-ads.txt` on the developer website.
- [ ] Deploy the proxy (`../proxy`) at `https://passlane-proxy.williambroberts13.workers.dev` (the
      production build's `EXPO_PUBLIC_PROXY_URL`) and give it the model API key and RevenueCat secret.
- [ ] Replace the placeholder icon, adaptive icon and splash artwork in `assets/` (no splash
      screen plugin is configured yet; `expo-system-ui` is not installed, so prebuild warns that
      `userInterfaceStyle` is ignored on Android).
- [ ] Publish the privacy policy at `https://getpasslane.app/privacy` (the app links there) and fill in
      the Data safety form (`../store/`); confirm the
      support mailbox `support@getpasslane.app` (used by "Report this explanation" in
      `src/features/study/helpers.ts`) exists.
- [ ] Have a person check every question against its `source` section of the CDL manual before
      release.
- [ ] On real Android devices: test the Full Unlock purchase and its restore on a reinstall, the Pro
      purchase, trial, cancel and restore through RevenueCat; the consent form (with a debug EEA
      geography), Privacy choices, banners on Today/Practice/result and the interstitial after a test;
      notification permission, the daily reminder and its time; the native share sheet with the
      result image; the hardware back button; TalkBack and font scaling; fonts and layout.
      None of this was verified here (no emulator was available; see below).
- [ ] Play closed test with at least 12 testers opted in for 14 continuous days before applying
      for production access.

## What was verified, and how

Verified in this repository without a device: Jest unit/component tests (including the daily cap
in several time zones, run in child Node processes with `TZ` set, DST days, a clock moved back, and
hydration of saves from the previous release), `tsc --noEmit`,
`expo lint`, `expo export --platform web`, the Playwright run above against the web export
(Chromium, 412x915), `npx expo config --type public` (package `com.passlane.app`), `npm run
check:release` (passes with the production values, fails without them) and an
offline `npx expo prebuild --platform android --no-install` in a throwaway copy
(`targetSdkVersion=36`, manifest permissions as listed above, `android:allowBackup="false"`; with
the AdMob plugin the manifest gets `com.google.android.gms.ads.APPLICATION_ID` =
`ca-app-pub-6458693514840635~6079428693` and `DELAY_APP_MEASUREMENT_INIT`; the only
`tools:node="remove"` entries are the three blocked permissions, never `AD_ID`, which the ads library
adds at Gradle manifest-merge time and CI checks in the built APK). `compileSdkVersion` was 36 in that run and has since been left at the Expo default, because Expo SDK 58 libraries require compiling against 37 or later.
The web preview uses the mock billing service and has no notifications or ads; RevenueCat (including
the non-consumable unlock and its restore), Google Mobile Ads (consent form, banners,
interstitials), local notifications, native sharing, AsyncStorage on device and the real proxy were
not exercised. The ad behaviour is covered by unit tests against a fake ads backend only.
`npx expo-doctor` could not complete its two online checks (Expo API and React Native
Directory are not reachable from the build machine); the 18 offline checks passed.
