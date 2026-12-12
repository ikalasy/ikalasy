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
- Monetisation: free tier = General Knowledge daily session plus one full practice test.
  PassLane Plus unlocks all topics, unlimited practice tests, exam simulator, missed-question
  review and AI "explain this differently". Plans: annual $39.99 with 7-day free trial
  (pre-selected, shown with its per-month equivalent) and monthly $7.99 with no trial.
- Paywall honesty: shown after a 3-5 screen onboarding quiz and a first-value demo; visible
  close button from the first frame; price after trial, renewal period and "cancel anytime
  in Google Play" in body-size text; no countdown timers, no fake discounts, no weekly plan.
- Sharing: a result card (score, topic, streak) the user can share, carrying the app name
  and link.
- No loot boxes, energy timers, ads, or paid randomness.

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
  "free": true,                             // true only for cdl-general-knowledge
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
Header: `Authorization: Bearer <RevenueCat app user id>` (the proxy checks the Plus entitlement
server-side and enforces a daily per-user quota).
Response 200: `{ "explanation": string, "remainingToday": number }`
Errors: 401 not entitled, 429 quota reached, 400 unknown question; body `{ "error": string }`.
The proxy looks the question up in its own copy of the packs; the client never sends
free-form prompt text. No API key ships in the app. The app must work fully offline
without the proxy (the feature just shows as unavailable).

## Billing contract

The app talks to a `BillingService` interface with two implementations: RevenueCat
(`react-native-purchases`) for device builds and an in-memory mock for tests and the web
preview. Entitlement id `plus`; product ids `passlane_plus_annual`, `passlane_plus_monthly`.

## Verification

No Android emulator is available. Verify with unit tests plus a web preview driven by
Playwright (Chromium is preinstalled; `require('playwright')` works; do not run
`playwright install`). Report honestly what was and was not verified.
