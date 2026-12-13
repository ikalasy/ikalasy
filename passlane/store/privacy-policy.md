# PassLane Privacy Policy

**Effective date:** [PLACEHOLDER: effective date, e.g. the v1 release date]\
**Who we are:** PassLane is published by Red Whistle Inc., a Delaware corporation, [PLACEHOLDER: postal address] ("PassLane", "we", "us").\
**Contact:** privacy@getpasslane.app [PLACEHOLDER: confirm this mailbox exists before publishing]\
**Published at:** https://getpasslane.app/privacy

This policy explains what information the PassLane Android app (package `com.passlane.app`) uses,
where it goes and how long it is kept. We have tried to write it in plain language. The short version:
there is no account and your study progress stays on your phone. The free tier and the Full Unlock
purchase show ads from Google, and Google's ads software collects device and advertising identifiers
and other data described in section 4. PassLane Pro has no ads. Apart from ads, the only information
that leaves your phone is what is needed to handle purchases and, if you use it, the optional AI
explanation feature.

## 1. Who the app is for

PassLane is a study aid for adults preparing for US commercial driver's license (CDL) knowledge tests.
It is not directed to children and is intended for people aged 18 and over. We do not knowingly
collect information from children, and ad requests from the app are marked as not directed to
children. If you believe a child has used the app and you want related data removed, contact us
(section 10).

## 2. Information that stays on your device

The following is stored only on your phone, in the app's private storage. We do not receive it.

- Your answers, study progress, readiness scores, missed-question review queue and streak.
- How many study questions you have answered today and how many free practice tests you have used
  (to apply the free tier's limits).
- Your settings, including whether reminders are on and the time you picked.
- A random install ID created by the app (see section 5 for when it is sent).
- Your ad consent choices, stored by Google's consent software on your phone (see section 4).

The app works offline for studying. Uninstalling the app, or clearing its storage in Android
Settings, deletes this information. We cannot recover it for you, because we never had a copy.

**Reminders.** If you turn them on, the app schedules local notifications on your phone (at most one
a day, at the time you pick). They are created by the app on your device; no notification service of
ours is involved.

**Sharing a result card.** If you tap share, the app creates an image of your score, topic and streak
and hands it to the Android share sheet. You choose where it goes. We do not receive it, and what the
app you share to does with it is governed by that app's policy.

## 3. Purchases (Google Play and RevenueCat)

PassLane offers two kinds of purchase through Google Play Billing: **Full Unlock**, a one-time
purchase (not a subscription), and **PassLane Pro**, a subscription. Google processes your payment;
we never see your card or bank details. Google's privacy policy applies to that processing:
https://policies.google.com/privacy

We use **RevenueCat** (the `react-native-purchases` software kit) to validate purchases and to know
whether you own Full Unlock or have an active Pro subscription. To do this, RevenueCat receives:

- an anonymous app user ID that RevenueCat generates for your installation (it is not your name,
  email or Google account);
- your purchase history and purchase receipts/tokens from Google Play (which product, when, and for
  subscriptions the renewal and cancellation status);
- basic device and app information, such as the app version, operating system version, device
  locale/country and similar technical details its software kit sends with requests.

The app shows this anonymous app user ID as **Support ID** in its Settings screen, with a button to
copy it. Quote it when you contact us about a purchase.

RevenueCat processes this on our behalf as a service provider. RevenueCat's privacy policy:
https://www.revenuecat.com/privacy [PLACEHOLDER: confirm the current URL]

## 4. Advertising (free tier and Full Unlock)

If you use the free tier or Full Unlock, the app shows ads: a banner on some screens and, at most,
one full-screen ad after you finish a practice test or exam. Ads are never shown during a question,
and there are no rewarded ads. **PassLane Pro has no ads.** The app starts Google's ads software only after it
knows whether you have PassLane Pro, and never starts it for PassLane Pro users, so no ads are
requested for them.

Ads are provided by **Google** through the **Google Mobile Ads SDK** (AdMob). When the app requests
or shows an ad, the Google Mobile Ads SDK collects and sends to Google:

- **device and advertising identifiers**, including the Android advertising ID (where available) and
  app set ID;
- **approximate location**, derived from your IP address (not your precise GPS location);
- **app interactions**, such as app launches, ad views and taps;
- **diagnostics**, such as crash and performance information about the ads software.

Google uses this information to show, measure and improve ads, to limit how often you see the same
ad, and to detect fraud and abuse. Depending on your consent and your location, Google may use it to
show personalised ads, which are based on your activity in this and other apps and websites. This
information is shared with Google for advertising; Google handles it under its own policies:

- How Google uses information from apps that use its services:
  https://policies.google.com/technologies/partner-sites
- Google Privacy Policy: https://policies.google.com/privacy

We do not receive the identifiers or location data Google's ads software collects, and we do not send
Google your study progress, answers or purchase details. We look only at AdMob's standard revenue
reporting, which is aggregated and does not identify you, and we do not view AdMob audience reports.
[TO CONFIRM: that we view no AdMob audience reports beyond AdMob's standard revenue reporting.]

**Consent.** Before the app requests its first ad, it uses Google's consent tool (the User Messaging
Platform). If you are in the European Economic Area, the United Kingdom or Switzerland, you are asked
whether you consent to the use of your data for personalised ads and related purposes, and you can
decline. Where you decline, Google may still show non-personalised ads, which use the data above in a
limited way (for example to count ads and prevent fraud) but not to personalise ads to you. You can
change your choice at any time in the app under **Settings > Privacy choices**, which reopens Google's
consent form when one is available for you. [TO CONFIRM: whether a consent or opt-out
message is also shown for US state privacy laws; see section 9.]

**Your advertising ID.** You can reset your advertising ID, delete it, or turn off personalised ads
in Android settings, usually under Settings > Google > Ads or Settings > Privacy > Ads (the exact
place differs between phones and Android versions). If you delete it, apps receive a string of zeros
instead of an identifier. You can also manage how Google personalises ads in My Ad Center:
https://myadcenter.google.com [PLACEHOLDER: confirm the current URL]

## 5. The optional "Explain this differently" feature (PassLane Pro)

This feature is part of PassLane Pro and only runs when you tap it. When you do:

1. The app sends to PassLane's server (a small service we run on Cloudflare Workers):
   the ID of the question, the number of the answer you picked, the random install ID, and your
   RevenueCat app user ID (so the server can check that you have PassLane Pro).
2. Our server asks RevenueCat whether that app user ID has an active PassLane Pro subscription.
   A Full Unlock purchase alone does not include this feature.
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

## 6. What we do not do

- No account, no sign-in, no email collection.
- We do not add analytics software of our own: the app contains no analytics SDK. The only
  advertising software is Google's, described in section 4.
- We do not sell your study progress, answers or purchase details, and we do not give them to
  advertisers.
- We do not use your information to make automated decisions about you.
- The app does not ask for permission to read your precise location, contacts, photos or files.

## 7. How long information is kept

| Information | Where | Kept |
|---|---|---|
| Progress, streak, daily-limit counts, settings, install ID, ad consent choices | your phone | until you uninstall or clear app storage |
| Data collected by the Google Mobile Ads SDK | Google | under Google's retention policies (see the links in section 4) |
| Daily usage counters | PassLane server | about 48 hours |
| Subscription check result | PassLane server | 60 seconds to 10 minutes |
| Cached explanations (no personal data) | PassLane server | up to 30 days |
| Purchase records | Google Play, RevenueCat | as long as needed for billing, tax and legal reasons, under their policies |
| Request data sent to Anthropic | Anthropic | under Anthropic's API data-retention terms [PLACEHOLDER: confirm] |

## 8. Security

All network traffic from the app to Google Play, RevenueCat, Google's ad and consent services and our
server uses encrypted connections (HTTPS). Our server's keys for RevenueCat and Anthropic are stored
as encrypted secrets in our hosting account and are never shipped in the app.

## 9. Your choices and rights

- You can use the free tier without buying anything and without the AI feature.
- **To stop seeing ads**, subscribe to PassLane Pro. Full Unlock does not remove ads.
- In the EEA, UK and Switzerland you can withhold or withdraw consent to personalised ads in the
  app under Settings > Privacy choices (section 4). Anywhere, you can reset or delete your advertising ID or turn off
  ad personalisation in Android settings.
- Do not tap "Explain this differently" if you do not want any question data sent to Anthropic.
- Reminders are off unless you turn them on, and you can turn them off at any time in the app or in
  Android Settings.
- Cancel a Pro subscription at any time in Google Play (Play Store > profile > Payments &
  subscriptions > Subscriptions). Full Unlock is a one-time purchase and has nothing to cancel.

Depending on where you live (for example California or other US states with privacy laws, or the
EU/UK if you use the app there), you may have rights to access, correct or delete personal
information about you and to object to certain processing. In the EEA, UK and Switzerland, we rely
on your consent (collected through Google's consent tool) for personalised advertising. Some US state
laws treat letting an ad provider use identifiers for personalised advertising as "selling" or
"sharing" personal information and give you the right to opt out. [TO CONFIRM with legal review: how
we offer that opt-out (for example Google's US state regulations message and/or a "Do not sell or
share" control in the app) and the exact wording required.] We will honour these requests as
described in section 10.

## 10. How to ask us to delete data

Because there is no account, we cannot look you up by name or email. Here is how deletion works:

- **Data on your phone:** uninstall the app, or clear its storage in Android Settings > Apps >
  PassLane > Storage. This deletes all study data and your ad consent choices immediately.
- **Advertising data held by Google:** we do not hold it and cannot look it up. Delete or reset your
  advertising ID in Android settings (section 4) and use Google's own tools
  (https://myaccount.google.com and https://myadcenter.google.com) [PLACEHOLDER: confirm URLs].
- **Data on our server:** usage counters and subscription check results expire on their own within
  about 48 hours. Cached explanations contain no personal information.
- **Purchase records held by RevenueCat:** email privacy@getpasslane.app [PLACEHOLDER] with your request.
  To find your records we need your RevenueCat app user ID, shown as **Support ID** in the app's
  Settings screen (tap its copy button and paste it into your email) or, failing that, the Google
  Play order number of your purchase (it starts with "GPA." and is in your Google
  Play purchase receipt email). We will ask RevenueCat to delete the customer record and confirm to
  you within 30 days. Google keeps its own records of Play purchases; contact Google for those.
  Deleting the RevenueCat record does not cancel a subscription or remove a purchase from your Google
  Play account; restoring purchases later recreates it.

## 11. Changes to this policy

If we change this policy we will update the effective date above, and for material changes we will
say so in the app's release notes. The current version is always at https://getpasslane.app/privacy
and is linked from the app's Settings screen (**Privacy policy**).

## 12. Contact

Questions or requests: privacy@getpasslane.app [PLACEHOLDER: confirm]\
Red Whistle Inc. [PLACEHOLDER: postal address]
