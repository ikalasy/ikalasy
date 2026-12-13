# PassLane store assets

Google Play listing copy and policy documents for `com.passlane.app` v1, for the three-tier model in
SPEC.md (Free with ads and limits; Full Unlock, $4.99 one-time; PassLane Pro subscription, no ads).
Draft for human and legal review; nothing here has been submitted.

| File | Contents |
|---|---|
| `listing.md` | Title, short and full description, three A/B alternatives, category/tags, what's new, screenshot captions, content-rating notes, do-not-use list |
| `privacy-policy.md` | Plain-language privacy policy, published at https://getpasslane.app/privacy by the website build (`web/`, page `/privacy/`) |
| `data-safety.md` | Worksheet for Play Console's Data safety form, with open questions |
| `subscription-disclosure.md` | Exact paywall text for the one-time Full Unlock and the Pro subscription, tier comparison, and a checklist against SPEC.md's paywall rules |
| `check.mjs` | Checks lengths of the listing fields, that the full description states each tier fact, that no short field claims "no ads", and scans all `store/*.md` for banned phrases and stale old-model wording |

## Checking the copy

```sh
node store/check.mjs
```

Marker convention (details at the top of `check.mjs`): text to paste into Play Console sits between
`<!-- check:title -->` / `<!-- check:short -->` / `<!-- check:full -->` (and `check:alt-title`,
`check:alt-short` for A/B variants) and the matching `<!-- /check:… -->` marker. Banned phrases are
allowed only inside a `<!-- banned-list -->` … `<!-- /banned-list -->` block. Run it after every edit.

Last run (privacy URL, Support ID and Privacy choices added): title 30/30, short 77/80, full 3927/4000, alternatives within limits,
all 14 required tier facts present, 0 banned-phrase hits and 0 stale-wording hits across all store
files. Exit code 0.

## Remaining human steps

1. **Legal review** of `privacy-policy.md`, `subscription-disclosure.md` and the listing disclaimer.
2. **Fill placeholders** (search for `PLACEHOLDER` and `TO CONFIRM`; `npm run build` in `web/` prints
   every one left in `privacy-policy.md`): publisher postal address, effective date, the
   `privacy@getpasslane.app` and `support@getpasslane.app` mailboxes (make sure they exist and are
   monitored), terms of service URL if any, third-party policy URLs (Google, RevenueCat, Anthropic),
   Anthropic API data-retention terms for the account, AdMob reports viewed, US state privacy-law
   opt-out. Resolved: publisher (Red Whistle Inc.), the Support ID row in Settings, the Settings >
   Privacy choices entry, ads SDK never started for Pro, the public policy URL.
3. **Publish the privacy policy:** the website build renders it at `/privacy/`
   (https://getpasslane.app/privacy). Notes on real text are hidden and missing content shows "To be
   added before launch"; build the launch site with `npm run build -- --strict` (fails while any note
   remains). Deploy, check the URL loads, and enter it in Play Console (App content > Privacy policy).
4. **Resolve the open questions in `data-safety.md`** (Google Mobile Ads SDK and UMP data for the
   exact versions used, RevenueCat SDK data, no other SDKs or mediation adapters in the release build,
   whether the ads SDK runs for Pro users, Anthropic as service provider, required vs optional, US
   state privacy-law opt-out, deletion link, app-ads.txt), then complete the Data safety form.
5. **Complete App content in Play Console:** ads declaration **Yes, contains ads**; Advertising ID
   declaration **yes, used for advertising** (and confirm the release build's merged manifest declares
   `com.google.android.gms.permission.AD_ID`); target audience (18+ only); content rating
   questionnaire (notes in `listing.md`); government apps declaration (not a government app);
   financial features (none); AI-generated content requirements (confirm an in-app way to report an AI
   explanation exists).
6. **Set up products** in Play Console and RevenueCat exactly as in `subscription-disclosure.md`
   (`passlane_full_unlock` $4.99 non-consumable → entitlement `unlock`; `passlane_pro_annual`
   $39.99/year with a 7-day free trial and `passlane_pro_monthly` $7.99/month, no trial → entitlement
   `pro`; attach both Pro products to `unlock` as well, or have the app treat `pro` as implying
   `unlock`), and check the paywall in the build matches the disclosure text.
7. **Set up AdMob:** the app exists (app id `ca-app-pub-6458693514840635~6079428693`) and the GDPR
   consent message has been published, according to the owner. Remaining: create the ad units (banner, interstitial; no rewarded),
   decide on a US state regulations message (data-safety open question 8), choose the maximum ad content
   rating, publish `app-ads.txt` on the developer website (publisher `pub-6458693514840635`), and supply the real ad unit ids to the app
   build through its environment variables (test ids are used otherwise).
8. **Screenshots and feature graphic** from the real app, following the rules in `listing.md`.
9. **Content review:** before release, a human checks the question packs against the cited manual
   sections, since the listing states the questions are original and based on the public model manual.
