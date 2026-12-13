# PassLane: Google Play listing copy (v1, three-tier model with ads)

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
• Practice tests with a pass mark, so you can see when you're ready.
• Study works offline: in the cab, at the yard or anywhere without signal.

FREE (WITH ADS)
• General Knowledge pack
• Up to 30 study questions a day; the limit resets at midnight your local time
• 10 practice tests in total
• Ads: a banner on some screens and at most one full-screen ad after a finished practice test or exam. Never during a question.

FULL UNLOCK: $4.99, ONE-TIME PURCHASE (NOT A SUBSCRIPTION)
• All eight packs
• Unlimited practice tests
• Exam simulator
• Missed-question review
• The 30-questions-a-day study limit and ads still apply

PASSLANE PRO: SUBSCRIPTION
• Everything in Full Unlock
• No daily study limit
• No ads
• "Explain this differently": an optional AI explanation of a question, only when you tap it (daily limit applies)

Pro plans: $39.99 per year with a 7-day free trial (about $3.33 per month), or $7.99 per month with no trial. After the free trial the annual plan renews at $39.99 per year unless you cancel before the trial ends. Subscriptions renew automatically; cancel anytime in Google Play. Prices are in US dollars; Google Play shows the price in your local currency before you buy.

The daily limit never deletes progress: questions you already answered stay reviewable, and missed questions due for review still come up inside the limit.

PRIVACY
• No account and no sign-in.
• Your progress, streak and settings stay on your phone.
• Ads are served by Google AdMob, which collects device and advertising identifiers, approximate location from your IP address, app interactions and diagnostics for advertising. In the EEA, UK and Switzerland you are asked for consent first; you can change it anytime in Settings > Privacy choices. Pro has no ads.
• Reminders are optional, at most one a day, at a time you choose.
• Purchases are handled by Google Play and RevenueCat. The optional AI explanation (Pro) sends the question id, the answer you picked and anonymous IDs to PassLane's server, which sends only the question and its answer choices to Anthropic's Claude. Nothing you type is sent.
• For purchase questions or data-deletion requests, quote the Support ID shown in Settings.
• Privacy policy: https://getpasslane.app/privacy

ABOUT THE QUESTIONS
PassLane is an independent study aid. It is not affiliated with any government agency, including any state DMV or licensing office or the FMCSA. The questions are original practice questions written from the public model CDL manual; they are not copies of real test questions. Rules differ by state, so always read your state's CDL manual too. PassLane is a study tool only and does not give legal or medical advice.

Made for adults preparing for a commercial driver's license.
<!-- /check:full -->

Count: 3927 / 4000 (as reported by `node store/check.mjs`; re-run after any edit).

## A/B test alternatives (Play Console store listing experiments)

| # | Title | Short description |
|---|---|---|
| A | <!-- check:alt-title -->CDL Practice Test: PassLane<!-- /check:alt-title --> | <!-- check:alt-short -->Short daily CDL permit questions with an explanation after every answer.<!-- /check:alt-short --> |
| B | <!-- check:alt-title -->PassLane CDL Test Practice<!-- /check:alt-title --> | <!-- check:alt-short -->Study for your CLP: general knowledge, air brakes, hazmat, tanker and more.<!-- /check:alt-short --> |
| C | <!-- check:alt-title -->PassLane: CDL Prep Class A & B<!-- /check:alt-title --> | <!-- check:alt-short -->3-minute CDL practice sessions. Free with ads, no account needed.<!-- /check:alt-short --> |

Counts (from `node store/check.mjs`): A title 27, short 72; B title 26, short 75; C title 30, short 65. Test one variable at a time
(title or short description), not both.

## Category and tags

- Category: **Education**
- Tags (pick up to five in Play Console from Google's list; suggested): Education, Test preparation,
  Driving, Study tools, Exam prep. Confirm against the tag list Play Console actually offers.
- Contact email on the listing: placeholder `support@getpasslane.app` [TO CONFIRM].
- Privacy policy URL: **https://getpasslane.app/privacy** (the website build publishes
  `privacy-policy.md` there; enter the same URL in App content > Privacy policy). Check it loads once
  the site is deployed.

## What's new (v1.0.0, max 500)

```
Welcome to PassLane. Daily CDL permit practice with an explanation after every answer, spaced review of missed questions, readiness scores and a forgiving streak. General Knowledge is free with ads and daily limits. Full Unlock ($4.99, one-time) adds all eight packs and unlimited practice tests. PassLane Pro removes ads and the daily limit and adds AI explanations.
```

## Screenshot caption ideas (phone, 9:16)

1. "10 questions. Under 3 minutes." (daily session screen)
2. "An explanation after every answer" (answer feedback)
3. "Missed questions come back until they stick" (review queue)
4. "See your readiness for each topic" (readiness screen)
5. "Air brakes, hazmat, tanker, combination and more" (topic list, Full Unlock badges visible)
6. "Full practice tests with a pass mark" (practice test result; show a realistic, not perfect, score)
7. "Study offline. No account needed." (home screen)
8. "Explain it differently, when you want" (AI explanation, labelled Pro)

Screenshot rules: show real app screens only; every paid feature shown must be labelled with the tier
that includes it (Full Unlock or Pro); do not crop out or hide the ad banner on screens where free users
see one, and never caption a screenshot "no ads" unless it says that applies to Pro;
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
- Digital purchases: yes (a one-time in-app product and subscriptions, through Google Play Billing).
- Ads: **yes**. Set App content > Ads to "Yes, my app contains ads". Ads are shown to Free and Full
  Unlock users through the Google Mobile Ads SDK (AdMob), AdMob app id
  `ca-app-pub-6458693514840635~6079428693`; the SDK is never started for Pro users. No rewarded ads.
  The AdMob GDPR consent message (UMP) has been published for the app, according to the owner.
- Unrestricted internet: no browser; the app calls Google Play, RevenueCat, PassLane's proxy and
  Google's ad and consent services (ads open the advertiser's page only when the user taps one).
- AI-generated content: yes, the optional "explain this differently" feature. Play's AI-generated
  content policy expects a way for users to report or flag offensive AI output inside the app.
  **Open question for the human / Team A:** confirm the app has a "report this explanation" control
  (or add one) before release.
- Target audience and content (App content section): 18 and over only. The app is not designed for
  children; do not opt into the Families programme. Ad requests are marked for a general, non-child
  audience (SPEC.md). **Open question for the human:** choose the AdMob maximum ad content rating
  (G, PG, T or MA) and set it both in the AdMob account and in the app's request configuration;
  "general audience" in SPEC.md most naturally maps to G, but that is a business choice.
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
