# PassLane: Google Play listing copy (v1)

Package: `com.passlane.app`. Everything between `<!-- check:… -->` markers is the exact text to
paste into Play Console; `node store/check.mjs` verifies the lengths and the banned-phrase rules
(the marker convention is documented at the top of `check.mjs`). Character counts below were
produced by that script.

## App title (max 30)

<!-- check:title -->PassLane: CDL Permit Test Prep<!-- /check:title -->

Count: 30 / 30

## Short description (max 80)

<!-- check:short -->CDL permit test practice: daily questions, clear explanations, works offline.<!-- /check:short -->

Count: 77 / 80

## Full description (max 4000)

<!-- check:full -->
Get ready for your CDL knowledge tests with short daily practice that fits around work and family.

PassLane is a CDL practice test app for adults studying for a commercial learner's permit (CLP). A daily session is about 10 questions and takes under three minutes. After every answer you see a plain-language explanation, and the questions you miss come back later through spaced repetition, so you keep working on what you do not know yet. Practice until you're ready.

WHAT YOU CAN STUDY
• General Knowledge: the core CDL permit test material for Class A and Class B applicants: vehicle inspection, basic control, shifting, seeing and communicating, speed and space management, night and winter driving, emergencies, cargo and more.
• Air Brakes
• Combination Vehicles
• Hazardous Materials (hazmat)
• Passenger Transport
• Tanker Vehicles
• Doubles and Triples
• School Bus

HOW IT WORKS
• Daily session: about 10 questions, an explanation after every answer.
• Spaced repetition: missed questions return until you get them right.
• Readiness score for each topic, so you can see where you stand.
• Forgiving streak: one automatic streak freeze every week, never sold.
• Full practice tests with a pass mark, so you can see when you're ready.
• Works offline: study in the cab, at the yard or anywhere without signal.

FREE
• General Knowledge daily session
• One full practice test

PASSLANE PLUS
• All eight topics, including air brakes, combination vehicles, hazmat, tanker, doubles and triples, passenger and school bus
• Unlimited practice tests
• Exam simulator
• Missed-question review
• "Explain this differently": an optional AI explanation of a question, only when you tap it

Plans: $39.99 per year with a 7-day free trial (about $3.33 per month), or $7.99 per month with no trial. After the free trial the annual plan renews at $39.99 per year unless you cancel before the trial ends. Subscriptions renew automatically; cancel anytime in Google Play. Prices are in US dollars; Google Play shows the price in your local currency before you buy.

PRIVATE BY DESIGN
• No account and no sign-in.
• No ads and no third-party analytics or advertising SDKs.
• Your progress, streak and settings stay on your phone.
• Reminders are optional, at most one a day, at a time you choose.
• Purchases are handled by Google Play and RevenueCat. The optional AI explanation sends the question id, the answer you picked and anonymous IDs to PassLane's server, which sends only the question and its answer choices to Anthropic's Claude. Nothing you type is sent.

ABOUT THE QUESTIONS
PassLane is an independent study aid. It is not affiliated with any government agency, including any state DMV or licensing office or the FMCSA. The questions are original practice questions written from the public model CDL manual; they are not copies of real test questions. Rules differ by state, so always read your state's CDL manual too. PassLane is a study tool only and does not give legal or medical advice.

Made for adults preparing for a commercial driver's license.
<!-- /check:full -->

Count: 3060 / 4000 (as reported by `node store/check.mjs`; re-run after any edit).

## A/B test alternatives (Play Console store listing experiments)

| # | Title | Short description |
|---|---|---|
| A | <!-- check:alt-title -->CDL Practice Test: PassLane<!-- /check:alt-title --> | <!-- check:alt-short -->Short daily CDL permit questions with an explanation after every answer.<!-- /check:alt-short --> |
| B | <!-- check:alt-title -->PassLane CDL Test Practice<!-- /check:alt-title --> | <!-- check:alt-short -->Study for your CLP: general knowledge, air brakes, hazmat, tanker and more.<!-- /check:alt-short --> |
| C | <!-- check:alt-title -->PassLane: CDL Prep Class A & B<!-- /check:alt-title --> | <!-- check:alt-short -->3-minute CDL practice sessions. Offline, no account, no ads.<!-- /check:alt-short --> |

Counts (from `node store/check.mjs`): A title 27, short 72; B title 26, short 75; C title 30, short 60. Test one variable at a time
(title or short description), not both.

## Category and tags

- Category: **Education**
- Tags (pick up to five in Play Console from Google's list; suggested): Education, Test preparation,
  Driving, Study tools, Exam prep. Confirm against the tag list Play Console actually offers.
- Contact email on the listing: placeholder `support@passlane.app` [TO CONFIRM].
- Privacy policy URL: the public URL where `privacy-policy.md` is hosted [TO CONFIRM].

## What's new (v1.0.0, max 500)

```
Welcome to PassLane. Daily CDL permit practice with an explanation after every answer, spaced review of missed questions, readiness scores and a forgiving streak. General Knowledge is free; PassLane Plus adds air brakes, combination vehicles, hazmat, tanker, doubles and triples, passenger and school bus.
```

## Screenshot caption ideas (phone, 9:16)

1. "10 questions. Under 3 minutes." (daily session screen)
2. "An explanation after every answer" (answer feedback)
3. "Missed questions come back until they stick" (review queue)
4. "See your readiness for each topic" (readiness screen)
5. "Air brakes, hazmat, tanker, combination and more" (topic list, Plus badges visible)
6. "Full practice tests with a pass mark" (practice test result; show a realistic, not perfect, score)
7. "Works offline. No account. No ads." (home screen)
8. "Explain it differently, when you want" (AI explanation, Plus)

Screenshot rules: show real app screens only; every Plus-only feature shown must be labelled as Plus;
no scores, streaks or numbers that suggest how many users pass; no government seals, state DMV logos or
truck-company brands.

## Content rating questionnaire notes (IARC)

- Category: Reference, News, or Educational.
- Violence, sexuality, language, controlled substances, gambling: none. Hazmat and emergency-driving
  questions describe safety procedures in neutral, textbook language; answer "no" to violence
  questions unless the reviewer disagrees after reading the packs.
- User-generated content / user interaction: none. Users cannot post, chat or share content with
  other users inside the app. Sharing a result card uses the Android share sheet at the user's request
  (this is not in-app user interaction).
- Location sharing: no. Personal information sharing: no.
- Digital purchases: yes (subscriptions through Google Play Billing).
- Ads: no (also answer "no" on the Ads declaration in App content).
- Unrestricted internet: no browser; the app calls only Google Play, RevenueCat and PassLane's proxy.
- AI-generated content: yes, the optional "explain this differently" feature. Play's AI-generated
  content policy expects a way for users to report or flag offensive AI output inside the app.
  **Open question for the human / Team A:** confirm the app has a "report this explanation" control
  (or add one) before release.
- Target audience and content (App content section): 18 and over only. The app is not designed for
  children; do not opt into the Families programme.
- Expected rating: the lowest age rating (Everyone / PEGI 3 / USK 0), with the target audience set to
  adults separately. Confirm with the questionnaire result.

## Do-not-use list (copy rules)

<!-- banned-list -->
Never use in any listing text, screenshot or ad: "guaranteed", "pass guaranteed", "guarantee",
"pass or your money back", "money-back", "100%", "official", "DMV-approved", "approved by" any agency,
"endorsed by", "#1",
"number one", "best", invented pass rates or "% of users pass" statistics, testimonials or star quotes,
government seals or agency logos. Say "practice until you're ready" instead of promising a pass.
<!-- /banned-list -->
