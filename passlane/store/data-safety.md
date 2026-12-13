# Play Console Data safety form: worksheet for PassLane v1 (three tiers, with ads)

This worksheet mirrors the Data safety form (App content > Data safety). It records the proposed
answer for each question, the reasoning, and the points a human must confirm before submitting.
It must agree with `privacy-policy.md`.

Definitions used below (from Google's Data safety guidance; re-read the current Help Center page
before submitting):

- **Collected** = transmitted off the device by the app, including by SDKs inside it.
- **Shared** = transferred to a third party. Transfers to a **service provider** that processes data
  on the developer's behalf are not "sharing" under Google's definitions. RevenueCat (purchase
  backend), Cloudflare (hosting our proxy) and Anthropic (generating explanations for us through our
  API account) are treated here as service providers. **Google, through the Google Mobile Ads SDK,
  receives data for advertising and is treated here as a third party: that data is "shared".**
  **Open question 1** asks a human to confirm the Anthropic classification.
- **Ephemeral** = held only in memory to serve the request, not stored.
- **Required or optional** = whether the user can choose not to have the data collected while still
  using the app.

Who sends what:

| Sender | Runs for | Sends to |
|---|---|---|
| Google Mobile Ads SDK (AdMob) + User Messaging Platform (consent) | Free and Full Unlock users only. The app starts the ads SDK only after it knows the user's tier and never starts it for PassLane Pro users (open question 7, resolved) | Google |
| RevenueCat SDK (`react-native-purchases`) | Everyone (see open question 2) | RevenueCat |
| App's "Explain this differently" call | Pro users who tap it | PassLane proxy (Cloudflare), which calls RevenueCat and Anthropic |

## Play Console declarations outside the Data safety form

These are separate App content items that change with the new model:

| Declaration | Answer |
|---|---|
| **Ads** ("Does your app contain ads?") | **Yes, my app contains ads.** Free and Full Unlock users see AdMob banners and interstitials. This puts the "Contains ads" label on the listing. Answering "No" while showing ads violates Play policy. |
| **Advertising ID** (App content > Advertising ID) | **Yes, the app uses the advertising ID**, purpose **Advertising or marketing** (plus whatever Google's GMA SDK disclosure lists, see open question 3). The app must **declare the `com.google.android.gms.permission.AD_ID` permission** in its manifest. The Google Mobile Ads SDK normally adds it through manifest merging; Team A must confirm it is present in the merged manifest of the release build and that no build step or plugin removes it (apps targeting Android 13+ without it receive a zeroed ID). |
| Target audience | 18 and over only. Not in the Families programme. Ad requests marked as not child-directed. |
| Government apps | Not a government app. |
| Financial features | None. |
| In-app products | One non-consumable product (`passlane_full_unlock`) and two subscriptions (`passlane_pro_annual`, `passlane_pro_monthly`). |
| **Privacy policy** (App content > Privacy policy) | **https://getpasslane.app/privacy**, generated from `privacy-policy.md` by the website build (`web/`). The app's Settings screen also links to it ("Privacy policy"). Check that the URL serves the page (with or without the trailing slash) once the site is deployed, and that the launch build was made with `--strict` (no editorial notes left). |
| AdMob app | App id **`ca-app-pub-6458693514840635~6079428693`** (publisher id `pub-6458693514840635`). The AdMob GDPR consent message (UMP: EEA, UK, Switzerland) **has been published for this app in AdMob Privacy & messaging, according to the owner** (not verifiable from this repository). |

## Section 1: Overview questions

| Question | Proposed answer | Reasoning |
|---|---|---|
| Does your app collect or share any of the required user data types? | **Yes** | The Google Mobile Ads SDK collects data and shares it with Google for advertising; RevenueCat collects purchase history and identifiers; the AI feature sends ids and app-activity data to our proxy. |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | App ↔ Google Play, Google ad and consent services, RevenueCat and the proxy (Cloudflare Workers) are HTTPS; proxy ↔ RevenueCat and Anthropic are HTTPS. **Confirm** the app's `PROXY_URL` is `https://`, Android cleartext traffic is disabled, and Google's GMA SDK data disclosure still states encryption in transit for the SDK version used. |
| Do you provide a way for users to request that their data is deleted? | **Yes** | On-device data: uninstall / clear storage. Server counters expire in ~48 h. RevenueCat records: email request quoting the **Support ID** shown in the app's Settings screen (the RevenueCat app user id, with a copy button; privacy policy section 10). Advertising data: the user resets or deletes the advertising ID; Google handles requests for data it holds. Play requires a **web link** for deletion requests only for apps that let users create an account; PassLane has no account, so the account-deletion URL requirement should not apply. **Confirm** in Play Console (open question 5). |
| Independent security review | No (optional) | Not done. |

## Section 2: Data types

Legend per row: Collected / Shared / Ephemeral / Required or optional / Purposes.

Purposes for Google Mobile Ads SDK rows are taken from the task brief (advertising) and from what
Google's "data disclosure" page for the GMA SDK has historically listed (Advertising or marketing,
Analytics, Fraud prevention, security and compliance). **Open question 3:** copy the exact purposes
from Google's current page for the SDK version in the app; do not submit the purposes below unchecked.

### Location > Approximate location: **Collected and shared**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | The Google Mobile Ads SDK sends the IP address, which Google uses to estimate approximate location. Our own code does not request any location permission. |
| Shared | **Yes**, with Google | For advertising. |
| Ephemeral | No | Google retains it under its own policies. |
| Required or optional | **Required** for Free and Full Unlock users (see note A) | |
| Purposes | Advertising or marketing; Analytics; Fraud prevention, security and compliance (**confirm**, open question 3) | |

Precise location: **Not collected.**

### Device or other IDs: **Collected and shared**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | (a) Google Mobile Ads SDK: Android advertising ID, app set ID and other device identifiers, sent to Google; (b) RevenueCat anonymous app user id, sent by the SDK to RevenueCat and by the app to our proxy as the Bearer token; (c) the app's random install id, sent to our proxy with AI explanation requests. |
| Shared | **Yes** (advertising and app set IDs, with Google) | RevenueCat, the proxy (Cloudflare) and Anthropic are service providers; the proxy deliberately does not send ids to Anthropic. |
| Ephemeral | No | Google and RevenueCat store identifiers; the proxy stores daily counters keyed by ids (~48 h) and an entitlement cache keyed by the user id (≤10 min). |
| Required or optional | **Required** (see note A) | The RevenueCat SDK creates and sends the anonymous id when it is configured, which is at app start for every user (**confirm** with Team A when `Purchases.configure` runs); the ads SDK runs for every non-Pro user. |
| Purposes | App functionality; Account management (purchase status); Advertising or marketing; Analytics; Fraud prevention, security and compliance (ads and daily quota / abuse limits) | **Confirm** the ads purposes, open question 3. |

### App activity > App interactions: **Collected and shared**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | (a) Google Mobile Ads SDK: app launches, ad impressions, taps and similar interaction data, sent to Google; (b) when a Pro user taps "Explain this differently", the app sends the question id and the index of the chosen answer to our proxy. |
| Shared | **Yes**, with Google (ads interaction data) | The proxy sends question text and choices (content we wrote, plus which choice was picked) to Anthropic as a service provider, with no identifiers. **See open question 1.** |
| Ephemeral | No | Google retains interaction data. (The proxy side alone could arguably be ephemeral, since the proxy does not store which user asked about which question; the form takes one answer per data type, so the conservative "No" applies.) |
| Required or optional | **Required** (see note A) | The AI part is optional and Pro-only, but the ads part is not optional for non-Pro users. |
| Purposes | App functionality (AI feature); Advertising or marketing; Analytics; Fraud prevention, security and compliance (**confirm**, open question 3) | |

Not collected: in-app search history, installed apps, other user-generated content (the user cannot
type anything that is sent), other actions, web browsing history.

### App info and performance: **Collected and shared**

| Type | Collected | Shared | Ephemeral | Required / optional | Purposes |
|---|---|---|---|---|---|
| Crash logs | **Yes**, by the Google Mobile Ads SDK (crash information about the SDK) — **confirm** against Google's page | Yes, with Google | No | Required (note A) | Analytics; Fraud prevention, security and compliance (**confirm**) |
| Diagnostics | **Yes**: Google Mobile Ads SDK (ad load times, SDK performance, errors); possibly RevenueCat SDK diagnostics (open question 2) | Yes, with Google | No | Required (note A) | Analytics; Advertising or marketing; Fraud prevention (**confirm**) |
| Other app performance data | Only if Google's or RevenueCat's current disclosure lists it (open questions 2 and 3) | | | | |

The app has no analytics or crash-reporting SDK of its own (open question 4 remains only for checking the release bundle).

### Financial info > Purchase history: **Collected, not shared**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | The RevenueCat SDK sends Google Play purchase tokens and receipt data (one-time Full Unlock and Pro subscriptions) to RevenueCat to validate purchases. |
| Shared | No | RevenueCat is a service provider acting for us. Purchase data is not sent to Google's ads SDK by our code. |
| Ephemeral | No | RevenueCat stores purchase history. |
| Required or optional | Optional (only if the user buys or restores a purchase) | The free tier works without a purchase. |
| Purposes | App functionality; Account management (purchase status) | Not analytics, not advertising. |

Other Financial info types (payment info, credit score, other): **Not collected.** Google Play
handles payment details; we and RevenueCat never receive card data.

### Types not collected

Personal info (name, email, user IDs tied to a person, address, phone, race/ethnicity, political or
religious beliefs, sexual orientation, other), Health and fitness, Messages, Photos and videos,
Audio, Files and docs, Calendar, Contacts, Precise location, Web browsing.

Notes:
- **Note A, "Required" for ads data.** Free and Full Unlock users cannot use the app without the ads
  SDK running; EEA/UK/Swiss users can refuse personalised ads in the consent form, but non-personalised
  ads still collect data. Buying Pro removes ads, but Google's form treats "optional" as a choice not
  to have data collected while using the app, so "Required" is the conservative answer. **Confirm**
  (open question 6).
- **IP address:** Cloudflare (proxy host) and RevenueCat see the IP address of each request as part
  of delivering it. Google's ads SDK uses IP to derive approximate location, which is declared above.
- **Consent tool (UMP):** stores the consent choice on the device and fetches the consent form from
  Google. The GDPR consent message has been published for the app in AdMob (owner's report), and
  users can reopen the form from **Settings > Privacy choices** when one is available. **Confirm** whether Google's disclosure lists any additional data for the UMP SDK (open
  question 3).
- **Notifications:** local only, scheduled on the device; nothing transmitted.
- **Share sheet:** the result card is passed to another app at the user's explicit request; Google
  treats user-initiated sharing to another app of the user's choice as not "sharing" by the developer.

## Section 3: Security practices summary (as shown on the listing)

- Data is encrypted in transit: **Yes**
- You can request that data be deleted: **Yes**
- (No independent security review badge.)

## Open questions for a human (must be resolved before submitting)

1. **Anthropic as a service provider.** Confirm that sending question text and choices to Anthropic
   under our API account counts as a service-provider transfer (not "sharing"). Since no user
   identifiers and no user-written text are sent, the data sent may not be user data at all apart
   from "which choice was picked". Decide and record the reasoning.
2. **RevenueCat SDK data.** Look up RevenueCat's current Play data-safety guidance for the exact
   `react-native-purchases` version used by the app and mirror it here (identifiers, diagnostics,
   purchase history, any location/country data).
3. **Google Mobile Ads SDK and UMP data.** Copy the data types, purposes and "collected/shared"
   answers from Google's current "Prepare for Google Play's data disclosure requirements" page for the
   exact Google Mobile Ads SDK and UMP versions pulled in by the app's ads library. The rows above
   follow the brief and Google's historical disclosure; they are not verified against the current page.
4. **No other SDKs.** The app adds no analytics SDK of its own. Still confirm the final app bundle
   contains no analytics or crash-reporting SDKs besides what the Google Mobile Ads SDK and RevenueCat bring (check the Android dependency list /
   merged manifest of the release build), and that AdMob mediation adapters (other ad networks) are
   not included. If mediation is ever added, each network's data must be added here.
5. **Deletion link.** Confirm Play Console does not require a deletion URL for an app without
   accounts; if it asks, use https://getpasslane.app/privacy (section 10 explains deletion, including
   quoting the Support ID from Settings).
6. **"Required" vs "optional"** for the ads data types (note A).
7. **Pro users and the ads SDK. Resolved:** the app starts the Google Mobile Ads SDK only after it
   knows the user's tier and never starts it for PassLane Pro users; privacy policy section 4 says so.
8. **US state privacy laws.** (The GDPR message for the EEA, UK and Switzerland is published; this
   question is only about US states.) Personalised ads may count as "selling/sharing" under CCPA/CPRA and
   similar laws. Decide whether to enable Google's US state regulations message in the AdMob privacy
   & messaging settings and/or add a "Do not sell or share" control, and update privacy policy
   section 9.
9. **Install id format.** Confirm the app's install id is random (not derived from a hardware id or
   the advertising ID).
10. **app-ads.txt.** AdMob expects an `app-ads.txt` file on the developer website listed in Play
    Console, containing the AdMob publisher ID. The publisher id is now known from the AdMob app id
    (`pub-6458693514840635`); the line AdMob normally shows for it is
    `google.com, pub-6458693514840635, DIRECT, f08c47fec0942fa0` (copy the exact line from AdMob >
    Apps > app-ads.txt before publishing). Still open: decide which domain is the developer website
    (getpasslane.app is the likely choice) and add the file there; it is not added yet.
