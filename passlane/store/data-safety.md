# Play Console Data safety form: worksheet for PassLane v1

This worksheet mirrors the Data safety form (App content > Data safety). It records the proposed
answer for each question, the reasoning, and the points a human must confirm before submitting.
It must agree with `privacy-policy.md`.

Definitions used below (from Google's Data safety guidance; re-read the current Help Center page
before submitting):

- **Collected** = transmitted off the device by the app, including by SDKs inside it.
- **Shared** = transferred to a third party. Transfers to a **service provider** that processes data
  on the developer's behalf are not "sharing" under Google's definitions. RevenueCat (subscription
  backend), Cloudflare (hosting our proxy) and Anthropic (generating explanations for us through our
  API account) are treated here as service providers. **Open question 1** asks a human to confirm
  this for Anthropic.
- **Ephemeral** = held only in memory to serve the request, not stored.

## Section 1: Overview questions

| Question | Proposed answer | Reasoning |
|---|---|---|
| Does your app collect or share any of the required user data types? | **Yes** | RevenueCat collects purchase history and identifiers; the AI feature sends ids and app-activity data to our proxy. |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | App ↔ Google Play, RevenueCat and the proxy (Cloudflare Workers) are HTTPS only; proxy ↔ RevenueCat and Anthropic are HTTPS. **Confirm** the app's `PROXY_URL` is `https://` and Android cleartext traffic is disabled. |
| Do you provide a way for users to request that their data is deleted? | **Yes** | On-device data: uninstall / clear storage. Server counters expire in ~48 h. RevenueCat records: email request (privacy policy section 9). Play requires a **web link** for deletion requests only for apps that let users create an account; PassLane has no account, so the account-deletion URL requirement should not apply. **Confirm** in Play Console. |
| Independent security review | No (optional) | Not done. |
| Families policy / target audience | Target 18+ only | Set in App content > Target audience. |

## Section 2: Data types

Legend: Collected / Shared / Ephemeral / Required or optional / Purposes.

### Financial info > Purchase history: **Collected**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | The RevenueCat SDK sends Google Play purchase tokens and receipt data to RevenueCat to validate subscriptions. |
| Shared | No | RevenueCat is a service provider acting for us. |
| Ephemeral | No | RevenueCat stores purchase history. |
| Required or optional | Optional (only if the user buys or restores a purchase) | Free tier works without a purchase. **Confirm** whether the SDK sends anything for non-purchasers at startup (it typically fetches customer info for the anonymous id). If it does, purchase history is still only created on purchase, so "optional" holds. |
| Purposes | App functionality; Account management (subscription status) | Not analytics, not advertising. |

Other Financial info types (payment info, credit score, other): **Not collected.** Google Play
handles payment details; we and RevenueCat never receive card data.

### Device or other IDs: **Collected**

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | (a) RevenueCat anonymous app user id, sent by the SDK to RevenueCat and by the app to our proxy as the Bearer token; (b) the app's random install id, sent to our proxy with AI explanation requests. No Android advertising ID, no hardware IDs collected by our code. |
| Shared | No | Service providers only. The proxy deliberately does not send ids to Anthropic. |
| Ephemeral | No | Proxy stores daily counters keyed by these ids (~48 h) and an entitlement cache keyed by the user id (≤10 min); RevenueCat stores its subscriber record. |
| Required or optional | Required | The RevenueCat SDK creates and sends the anonymous id whenever it is configured, which is at app start, for every user. **Confirm** with Team A when `Purchases.configure` runs. If it only runs when the paywall opens, this could be "optional". |
| Purposes | App functionality; Fraud prevention, security and compliance (daily quota / abuse limits) | |

**Open question 2:** does the RevenueCat SDK version in the app read the Android advertising ID or
any other device identifier by default? Do not assume. Check RevenueCat's current "Google Play data
safety" documentation for the exact `react-native-purchases` version in `app/package.json`, and
answer the form to match it.

### App activity > App interactions (or "Other user-generated content"): **Collected** (proposed: App interactions)

| Field | Answer | Reasoning |
|---|---|---|
| Collected | Yes | When the user taps "Explain this differently", the app sends the question id and the index of the chosen answer to our proxy. That is a record of an in-app interaction. |
| Shared | No | The proxy sends question text and choices (content we wrote, plus which choice was picked) to Anthropic as a service provider, with no identifiers. **See open question 1.** |
| Ephemeral | Proposed **Yes** for the question id / chosen index themselves | The proxy does not store which user asked about which question: counters hold only a number per id per day, and the explanation cache is keyed by question and choice with no user link. **Confirm** this reading with whoever owns the Play Console answers; if unsure, answer "No" (not ephemeral), which is the conservative choice. |
| Required or optional | Optional | Only when the user taps the feature (Plus only). |
| Purposes | App functionality | |

Not collected: in-app search history, installed apps, other user-generated content (the user cannot
type anything that is sent), web browsing history.

### App info and performance

| Type | Proposed answer | Reasoning |
|---|---|---|
| Crash logs | Not collected by our code | No crash-reporting SDK. **Open question 3:** confirm Team A did not add one (e.g. Sentry, Firebase Crashlytics). |
| Diagnostics | **Check** | RevenueCat's SDK may send diagnostics or performance data (SDK version, request timings, errors). Answer according to RevenueCat's current data-safety guidance for the SDK version in use (open question 2). |
| Other app performance data | Not collected by our code | Same caveat. |

### Types not collected

Personal info (name, email, user IDs tied to a person, address, phone, race/ethnicity, political or
religious beliefs, sexual orientation, other), Health and fitness, Messages, Photos and videos,
Audio, Files and docs, Calendar, Contacts, Location (precise or approximate), Web browsing.

Notes:
- **Location, approximate:** our code does not collect it. RevenueCat may record the storefront
  country / device locale; Google treats country derived from the store or locale differently from
  location. **Confirm** against RevenueCat's guidance (open question 2).
- **IP address:** Cloudflare (proxy host) and RevenueCat see the IP address of each request as part
  of delivering it. Google's guidance has generally not required declaring IP addresses received
  only as part of a network connection, unless used to derive location or stored for other purposes.
  **Open question 4:** confirm with the current Help Center text.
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
   purchase history, any location/country data). This worksheet does not assert what the SDK collects
   beyond what the brief states.
3. **No other SDKs.** Confirm the final app bundle contains no analytics, crash-reporting or
   advertising SDKs (check the Android dependency list / merged manifest of the release build).
4. **IP addresses.** Confirm whether Google's current guidance requires declaring IP addresses
   seen by Cloudflare and RevenueCat.
5. **Deletion link.** Confirm Play Console does not require a deletion URL for an app without
   accounts; if it asks, provide a page that explains section 9 of the privacy policy.
6. **Install id format.** Confirm the app's install id is random (not derived from a hardware id).
