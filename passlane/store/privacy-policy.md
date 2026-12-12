# PassLane Privacy Policy

**Effective date:** [PLACEHOLDER: effective date, e.g. the v1 release date]
**Who we are:** PassLane is published by [PLACEHOLDER: legal name of the publisher], [PLACEHOLDER: postal address] ("PassLane", "we", "us").
**Contact:** privacy@passlane.app [PLACEHOLDER: confirm this mailbox exists before publishing]

This policy explains what information the PassLane Android app (package `com.passlane.app`) uses,
where it goes and how long it is kept. We have tried to write it in plain language. The short version:
there is no account, no ads and no analytics; your study progress stays on your phone; and the only
information that leaves your phone is what is needed to handle subscriptions and, if you use it, the
optional AI explanation feature.

## 1. Who the app is for

PassLane is a study aid for adults preparing for US commercial driver's license (CDL) knowledge tests.
It is not directed to children and is intended for people aged 18 and over. We do not knowingly
collect information from children. If you believe a child has used the app and you want related data
removed, contact us (section 9).

## 2. Information that stays on your device

The following is stored only on your phone, in the app's private storage. We do not receive it.

- Your answers, study progress, readiness scores, missed-question review queue and streak.
- Your settings, including whether reminders are on and the time you picked.
- A random install ID created by the app (see section 4 for when it is sent).

The app works offline for studying. Uninstalling the app, or clearing its storage in Android
Settings, deletes this information. We cannot recover it for you, because we never had a copy.

**Reminders.** If you turn them on, the app schedules local notifications on your phone (at most one
a day, at the time you pick). They are created by the app on your device; no notification service of
ours is involved.

**Sharing a result card.** If you tap share, the app creates an image of your score, topic and streak
and hands it to the Android share sheet. You choose where it goes. We do not receive it, and what the
app you share to does with it is governed by that app's policy.

## 3. Purchases and subscriptions (Google Play and RevenueCat)

PassLane Plus is sold as a subscription through Google Play Billing. Google processes your payment;
we never see your card or bank details. Google's privacy policy applies to that processing:
https://policies.google.com/privacy

We use **RevenueCat** (the `react-native-purchases` software kit) to validate purchases and to know
whether your subscription is active. To do this, RevenueCat receives:

- an anonymous app user ID that RevenueCat generates for your installation (it is not your name,
  email or Google account);
- your purchase history and purchase receipts/tokens from Google Play (which product, when, renewal
  and cancellation status);
- basic device and app information, such as the app version, operating system version, device
  locale/country and similar technical details its software kit sends with requests.

RevenueCat processes this on our behalf as a service provider. RevenueCat's privacy policy:
https://www.revenuecat.com/privacy [PLACEHOLDER: confirm the current URL]

## 4. The optional "Explain this differently" feature (PassLane Plus)

This feature only runs when you tap it. When you do:

1. The app sends to PassLane's server (a small service we run on Cloudflare Workers):
   the ID of the question, the number of the answer you picked, the random install ID, and your
   RevenueCat app user ID (so the server can check that you have PassLane Plus).
2. Our server asks RevenueCat whether that app user ID has an active PassLane Plus subscription.
3. If you do, and you have not reached the daily limit, our server looks up the question in its own
   copy of the question bank and sends **only the question text, its answer choices, the correct
   answer, the stored explanation and which choice you picked** to Anthropic's Claude API, which
   writes a new explanation. **No user ID, install ID or anything you typed is sent to Anthropic.**
   You cannot type free text into this feature.
4. The explanation is returned to the app and shown to you.

What our server keeps:

- **Daily usage counters**: one keyed by your RevenueCat app user ID and one keyed by the install ID,
  for the current UTC day, so we can apply a fair daily limit. They expire automatically after about
  48 hours.
- **A short-lived subscription check result** keyed by your RevenueCat app user ID ("active" for up
  to 10 minutes, "not active" for up to 60 seconds), to avoid asking RevenueCat on every tap.
- **Cached explanations**, keyed only by question and answer choice, kept for up to 30 days. These
  contain no information about you and are shared by everyone who asks about the same question.

Our server does not log your user ID or install ID. Like any website or online service, Cloudflare,
which hosts our server, processes the network address (IP address) of the request in order to deliver
it, and may keep request logs under its own policy and our account settings:
https://www.cloudflare.com/privacypolicy/

Anthropic processes the question text it receives to generate the explanation, under its commercial
terms and privacy policy: https://www.anthropic.com/legal/privacy [PLACEHOLDER: confirm the current
URL and Anthropic's API data-retention terms that apply to our account]

AI-generated explanations can be wrong. Always check against your state's CDL manual.

## 5. What we do not do

- No account, no sign-in, no email collection.
- No advertising, no advertising IDs, no third-party analytics or advertising SDKs.
- We do not sell your information, and we do not share it for advertising.
- We do not use your information to build profiles or to make automated decisions about you.
- We do not collect your location, contacts, photos or files.

## 6. How long information is kept

| Information | Where | Kept |
|---|---|---|
| Progress, streak, settings, install ID | your phone | until you uninstall or clear app storage |
| Daily usage counters | PassLane server | about 48 hours |
| Subscription check result | PassLane server | 60 seconds to 10 minutes |
| Cached explanations (no personal data) | PassLane server | up to 30 days |
| Purchase records | Google Play, RevenueCat | as long as needed for billing, tax and legal reasons, under their policies |
| Request data sent to Anthropic | Anthropic | under Anthropic's API data-retention terms [PLACEHOLDER: confirm] |

## 7. Security

All network traffic from the app to Google Play, RevenueCat and our server uses encrypted
connections (HTTPS). Our server's keys for RevenueCat and Anthropic are stored as encrypted secrets
in our hosting account and are never shipped in the app.

## 8. Your choices and rights

- You can use the free tier without buying anything and without the AI feature.
- Do not tap "Explain this differently" if you do not want any question data sent to Anthropic.
- Reminders are off unless you turn them on, and you can turn them off at any time in the app or in
  Android Settings.
- Cancel a subscription at any time in Google Play (Play Store > profile > Payments & subscriptions >
  Subscriptions).

Depending on where you live (for example California, or the EU/UK if you use the app there), you may
have rights to access, correct or delete personal information about you and to object to certain
processing. We will honour these requests as described in section 9.

## 9. How to ask us to delete data

Because there is no account, we cannot look you up by name or email. Here is how deletion works:

- **Data on your phone:** uninstall the app, or clear its storage in Android Settings > Apps >
  PassLane > Storage. This deletes all study data immediately.
- **Data on our server:** usage counters and subscription check results expire on their own within
  about 48 hours. Cached explanations contain no personal information.
- **Purchase records held by RevenueCat:** email privacy@passlane.app [PLACEHOLDER] with your request.
  To find your records we need your RevenueCat app user ID [PLACEHOLDER: describe where the app shows
  this ID, e.g. a "Support ID" on the settings screen, once Team A confirms it exists] or, failing
  that, the Google Play order number of your purchase (it starts with "GPA." and is in your Google
  Play purchase receipt email). We will ask RevenueCat to delete the subscriber record and confirm to
  you within 30 days. Google keeps its own records of Play purchases; contact Google for those.

## 10. Changes to this policy

If we change this policy we will update the effective date above, and for material changes we will
say so in the app's release notes. [PLACEHOLDER: public URL where this policy is hosted]

## 11. Contact

Questions or requests: privacy@passlane.app [PLACEHOLDER: confirm]
[PLACEHOLDER: legal name of the publisher and postal address]
