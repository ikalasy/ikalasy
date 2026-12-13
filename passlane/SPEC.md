# PassLane — shared build contract

PassLane is a CDL (US commercial driver's licence) permit-test prep app for Android.
It is an exam-prep engine driven by content packs, so other exams can be added later.

## Product rules (from the research)

- One job: pass the CDL knowledge tests. Adults only. No medical, legal or guarantee claims
  ("pass guaranteed" is banned; say "practice until you're ready").
- Core loop: a daily session of about 10 questions (under 3 minutes) with an explanation
  after every answer. Missed questions return through spaced repetition.
- Retention: forgiving streak (one automatic freeze per week, never sold), a readiness
  score per topic, visible cumulative progress. Notifications are opt-in, capped at one a
  day, at a time the user picks, with informative copy and no guilt.
- Monetisation, three tiers (owner's decision, 2026-12-13; replaces the earlier two-tier plan):
  - **Free**: the General Knowledge pack; study mode (daily session, topic sessions, missed-question review) capped at
    30 answered questions per local day; 10 practice tests in total (a test is spent on its
    first answer); ads shown.
  - **Full Unlock**, one-time purchase, $4.99 (product `passlane_full_unlock`, non-consumable,
    entitlement `unlock`): all eight packs, unlimited practice tests, the exam simulator and
    missed-question review. The daily study cap and ads still apply.
  - **PassLane Pro**, subscription (entitlement `pro`; products `passlane_pro_annual` $39.99
    with a 7-day free trial, pre-selected and shown with its per-month equivalent, and
    `passlane_pro_monthly` $7.99 with no trial): everything in Full Unlock, plus no daily
    study cap, no ads, and AI "explain this differently".
- Limits are honest: the screen that stops the user says what the limit is, when it resets
  (midnight local time) and what removes it; questions already answered stay reviewable.
  Missed questions due for review still appear inside the cap; the cap never deletes progress.
- Ads (free and Full Unlock users only): a banner on the Today, Practice and result screens
  and at most one interstitial after a finished practice test or exam. Never during a
  question, never on onboarding, the demo or the paywall, no rewarded ads, no ad that covers
  controls. Google Mobile Ads with Google's consent (UMP) flow before the first request; ads
  marked for a general, non-child audience. Test ad unit ids are used unless real ids are
  supplied by environment variables. No ads on web.
- Paywall honesty: shown after a 3-5 screen onboarding quiz and a first-value demo; visible
  close button from the first frame; the one-time unlock and the Pro plans are shown side by
  side with what each includes; for Pro, price after trial, renewal period and "cancel
  anytime in Google Play" in body-size text; the one-time price is labelled "one-time
  purchase, not a subscription"; no countdown timers, no fake discounts, no weekly plan.
- Sharing: a result card (score, topic, streak) the user can share, carrying the app name
  and link.
- No loot boxes, paid randomness, rewarded ads, or timers that sell refills (the daily study cap
  resets by itself and nothing consumable is sold to extend it).

## Layout

```
passlane/
  SPEC.md            this file
  content/           owned by Team B: packs, schema, validator
  app/               owned by Team A: Expo (TypeScript) app
  web/               owned by Team B: static SEO site generator
  proxy/             owned by Team B: serverless LLM proxy (Cloudflare Worker)
  store/             owned by Team B: Play listing copy, privacy policy, data-safety notes
```

Each team writes only inside its own directories. Neither team runs git commands that
change state (no commit, push, checkout, stash); the lead session commits.

## Content pack contract (Team B produces, Team A consumes)

`content/packs/<packId>.json`, validated by `content/schema/pack.schema.json`:

```jsonc
{
  "packId": "cdl-general-knowledge",       // kebab-case, equals file name
  "exam": "cdl",
  "title": "General Knowledge",
  "description": "one sentence",
  "version": 1,
  "free": true,                             // true only for cdl-general-knowledge (the free tier's pack)
  "passMark": 0.8,
  "examQuestionCount": 50,                  // length of a simulated test
  "topics": [ { "id": "vehicle-inspection", "title": "Vehicle inspection" } ],
  "questions": [
    {
      "id": "gk-0001",                      // unique across all packs
      "topicId": "vehicle-inspection",
      "prompt": "question text",
      "choices": ["A", "B", "C", "D"],      // 3 or 4 strings, exactly one correct
      "answerIndex": 2,
      "explanation": "1-3 sentences on why the answer is right",
      "source": "CDL Manual section 2.1"    // section of the AAMVA/FMCSA model manual
    }
  ]
}
```

`content/packs/index.json` lists `{ packId, title, description, free, questionCount }`
for every pack. The app bundles the packs by importing these JSON files directly from
`../content/packs/`.

Packs for v1: general knowledge, air brakes, combination vehicles, hazardous materials,
passenger transport, tanker vehicles, doubles and triples, school bus. Questions are
original wording written from the public model CDL manual, never copied from other prep
products, and every one carries a `source` so a human can check it before release.

## AI proxy contract (Team B produces, Team A consumes)

`POST {PROXY_URL}/v1/explain`
Request: `{ "questionId": string, "chosenIndex": number, "installId": string }`
Header: `Authorization: Bearer <RevenueCat app user id>` (the proxy checks the `pro` entitlement
server-side and enforces a daily per-user quota).
Response 200: `{ "explanation": string, "remainingToday": number }`
Errors: 401 not entitled, 429 quota reached, 400 unknown question; body `{ "error": string }`.
The proxy looks the question up in its own copy of the packs; the client never sends
free-form prompt text. No API key ships in the app. The app must work fully offline
without the proxy (the feature just shows as unavailable).

## Billing contract

The app talks to a `BillingService` interface with implementations for RevenueCat
(`react-native-purchases`) on device builds, an in-memory mock for tests and the web
preview, and an "unavailable" service for builds without a key. Entitlements: `pro`
(subscription) and `unlock` (one-time). Products: `passlane_pro_annual`,
`passlane_pro_monthly`, `passlane_full_unlock`. Pro implies everything `unlock` grants.

## Verification

No Android emulator is available. Verify with unit tests plus a web preview driven by
Playwright (Chromium is preinstalled; `require('playwright')` works; do not run
`playwright install`). Report honestly what was and was not verified.
