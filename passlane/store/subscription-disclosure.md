# PassLane Plus: subscription disclosure text

Use this text exactly (or with only layout changes) on the paywall and in the Play listing. Prices are
the US base prices; on the device, show the localized price and period that Google Play Billing returns
for each product (via RevenueCat) rather than hard-coded strings, and keep the wording below.

Products (entitlement `plus`):

| Product id | Price | Billing period | Free trial | Per-month equivalent |
|---|---|---|---|---|
| `passlane_plus_annual` | $39.99 | 1 year, auto-renews | 7 days | $39.99 / 12 = $3.3325 → **$3.33 per month** |
| `passlane_plus_monthly` | $7.99 | 1 month, auto-renews | none | $7.99 |

There is no weekly plan, no lifetime plan and no introductory discount other than the annual plan's
7-day free trial.

Arithmetic, for reference: 39.99 ÷ 12 = 3.3325, shown rounded to $3.33. Twelve months of the monthly
plan cost 12 × 7.99 = $95.88. If a comparison is ever shown, it must be this real one ("$39.99 a year
vs $95.88 for 12 monthly payments", a 58% saving); do not show any other "was" price or discount. The
recommended v1 paywall shows no savings badge at all.

## 1. Paywall text

### Plan cards

**Annual** (pre-selected)
> **$39.99 per year**
> 7-day free trial, then $39.99 per year (about $3.33 per month).

**Monthly**
> **$7.99 per month**
> No free trial. Billed $7.99 every month.

### Primary button

- Annual selected: **Start 7-day free trial**
- Monthly selected: **Subscribe for $7.99 per month**

### Disclosure under the button (body-size text, not small print)

Annual selected:
> Free for 7 days, then $39.99 per year. Your subscription renews automatically each year until you
> cancel. Cancel anytime in Google Play. If you cancel before the 7-day trial ends, you won't be
> charged. Payment is charged to your Google Play account when the trial ends.

Monthly selected:
> $7.99 per month. Your subscription renews automatically each month until you cancel. Cancel anytime
> in Google Play. Payment is charged to your Google Play account when you subscribe.

### Always visible on the paywall

> **What happens if you cancel:** you keep PassLane Plus until the end of the period you've already
> paid for (or, during the free trial, until the trial ends), then the app returns to the free tier.
> Your progress stays on your phone. Refunds follow Google Play's refund policy.

> Manage or cancel: Google Play > Profile > Payments & subscriptions > Subscriptions.

Links: **Restore purchases** · **Privacy policy** · **Terms** [PLACEHOLDER: terms of service URL, if any]

Close button: an **X** visible in the top corner from the first frame, same contrast as other controls.

### What Plus includes (list on the paywall)

- All eight topics: Air Brakes, Combination Vehicles, Hazardous Materials, Passenger Transport, Tanker
  Vehicles, Doubles and Triples, School Bus, plus General Knowledge
- Unlimited practice tests
- Exam simulator
- Missed-question review
- "Explain this differently" AI explanations (daily limit applies)

Free without a subscription: General Knowledge daily session and one full practice test.

## 2. Listing text (already in the full description in `listing.md`)

> Plans: $39.99 per year with a 7-day free trial (about $3.33 per month), or $7.99 per month with no
> trial. After the free trial the annual plan renews at $39.99 per year unless you cancel before the
> trial ends. Subscriptions renew automatically; cancel anytime in Google Play. Prices are in US
> dollars; Google Play shows the price in your local currency before you buy.

## 3. Checklist against the paywall honesty rules (SPEC.md)

| Rule (SPEC.md "Paywall honesty" / "Monetisation") | How this text meets it | Who verifies |
|---|---|---|
| Shown after a 3-5 screen onboarding quiz and a first-value demo | Placement rule, not copy. | Team A (app flow) |
| Visible close button from the first frame | Specified above (X in top corner, no delay, no fade-in). | Team A + screenshot review |
| Price after trial in body-size text | "Free for 7 days, then $39.99 per year" in the disclosure, body size. | Team A (font size) |
| Renewal period in body-size text | "renews automatically each year / each month". | Team A |
| "Cancel anytime in Google Play" in body-size text | Present in both disclosures, wording exact. | Team A |
| Annual plan pre-selected and shown with its per-month equivalent | "about $3.33 per month" (39.99 / 12 = 3.3325). | Team A |
| Annual $39.99 with 7-day trial; monthly $7.99 with no trial | Matches the product table. | RevenueCat / Play Console product setup |
| No countdown timers | None in the copy; no "offer ends" language. | Team A |
| No fake discounts | No strike-through or "was" prices; no savings badge in v1; if one is ever added it must use the real $95.88 comparison. | Team A |
| No weekly plan | Only annual and monthly exist. | Play Console |
| What happens on cancel is stated | "What happens if you cancel" block. | Team A |
| No promises of passing | Copy promises nothing about passing; checked by `node store/check.mjs`. | check script |
| Trial charge timing stated | "Payment is charged to your Google Play account when the trial ends." | Team A |

Google Play's own subscription policy also requires the paywall to state the price and billing
frequency, the trial length and what is charged after it, and how to cancel, before the user taps
subscribe. The texts above cover each item; a human should re-read Google Play's current
"Subscriptions" policy page before release.
