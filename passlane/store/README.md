# PassLane store assets

Google Play listing copy and policy documents for `com.passlane.app` v1. Draft for human and legal
review; nothing here has been submitted.

| File | Contents |
|---|---|
| `listing.md` | Title, short and full description, three A/B alternatives, category/tags, what's new, screenshot captions, content-rating notes, do-not-use list |
| `privacy-policy.md` | Plain-language privacy policy (to be hosted at a public URL) |
| `data-safety.md` | Worksheet for Play Console's Data safety form, with open questions |
| `subscription-disclosure.md` | Exact paywall and listing subscription text, plus a checklist against SPEC.md's paywall rules |
| `check.mjs` | Checks lengths of the listing fields and scans all `store/*.md` for banned phrases |

## Checking the copy

```sh
node store/check.mjs
```

Marker convention (details at the top of `check.mjs`): text to paste into Play Console sits between
`<!-- check:title -->` / `<!-- check:short -->` / `<!-- check:full -->` (and `check:alt-title`,
`check:alt-short` for A/B variants) and the matching `<!-- /check:… -->` marker. Banned phrases are
allowed only inside a `<!-- banned-list -->` … `<!-- /banned-list -->` block. Run it after every edit.

Last run (v1 draft): title 30/30, short 77/80, full 3060/4000, alternatives within limits, 0 banned
phrase hits across all store files. Exit code 0.

## Remaining human steps

1. **Legal review** of `privacy-policy.md`, `subscription-disclosure.md` and the listing disclaimer.
2. **Fill placeholders** (search for `PLACEHOLDER` and `TO CONFIRM`): publisher legal name and postal
   address, effective date, the `privacy@passlane.app` and `support@passlane.app` mailboxes (make sure
   they exist and are monitored), terms of service URL if any, third-party policy URLs, Anthropic API
   data-retention terms for the account, where the app shows a support/RevenueCat ID.
3. **Host the privacy policy** at a stable public HTTPS URL (for example on the PassLane website) and
   enter it in Play Console (App content > Privacy policy) and on the store listing and paywall.
4. **Resolve the open questions in `data-safety.md`** (RevenueCat SDK data for the exact version used,
   no other SDKs in the release build, Anthropic as service provider, IP addresses, deletion link),
   then complete the Data safety form in Play Console.
5. **Complete App content in Play Console:** target audience (18+ only), content rating questionnaire
   (notes in `listing.md`), ads declaration (no ads), government apps declaration (not a government
   app), financial features (none), AI-generated content requirements (confirm an in-app way to report
   an AI explanation exists).
6. **Set up products** in Play Console and RevenueCat exactly as in `subscription-disclosure.md`
   (`passlane_plus_annual` $39.99/year with a 7-day free trial; `passlane_plus_monthly` $7.99/month, no
   trial; entitlement `plus`), and check the paywall in the build matches the disclosure text.
7. **Screenshots and feature graphic** from the real app, following the rules in `listing.md`.
8. **Content review:** before release, a human checks the question packs against the cited manual
   sections, since the listing states the questions are original and based on the public model manual.
