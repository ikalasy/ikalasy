# PassLane purchases: Full Unlock (one-time) and PassLane Pro (subscription) disclosure text

Use this text exactly (or with only layout changes) on the paywall and in the Play listing. Prices are
the US base prices; on the device, show the localized price and period that Google Play Billing returns
for each product (via RevenueCat) rather than hard-coded strings, and keep the wording below.

Products:

| Product id | Type | Entitlement | Price | Billing | Free trial | Per-month equivalent |
|---|---|---|---|---|---|---|
| `passlane_full_unlock` | In-app product, non-consumable | `unlock` | $4.99 | **once**; never renews | none | n/a |
| `passlane_pro_annual` | Subscription | `pro` | $39.99 | 1 year, auto-renews | 7 days | $39.99 / 12 = $3.3325 → **$3.33 per month** |
| `passlane_pro_monthly` | Subscription | `pro` | $7.99 | 1 month, auto-renews | none | $7.99 |

`pro` implies everything `unlock` grants (SPEC.md, Billing contract). There is no weekly plan, no
lifetime Pro plan, no consumable product (nothing is sold to extend the daily study limit) and no
introductory discount other than the annual plan's 7-day free trial.

Arithmetic, for reference: 39.99 ÷ 12 = 3.3325, shown rounded to $3.33. Twelve months of the monthly
plan cost 12 × 7.99 = $95.88. If a comparison is ever shown, it must be this real one ("$39.99 a year
vs $95.88 for 12 monthly payments", a 58% saving); do not show any other "was" price or discount. The
recommended v1 paywall shows no savings badge at all.

## 1. What each tier includes (show side by side on the paywall)

| | Free | Full Unlock | PassLane Pro |
|---|---|---|---|
| Price | $0 | $4.99 one-time purchase, not a subscription | $39.99/year (7-day free trial) or $7.99/month |
| Packs | General Knowledge | All eight | All eight |
| Study questions | 30 a day | 30 a day | No daily limit |
| Practice tests | 10 in total | Unlimited | Unlimited |
| Exam simulator | No | Yes | Yes |
| Missed-question review | No | Yes | Yes |
| Ads | Yes | Yes | No ads |
| "Explain this differently" (AI) | No | No | Yes (daily limit applies) |

The daily study limit resets at midnight local time. Questions already answered stay reviewable, and
the limit never deletes progress.

## 2. Paywall text

### Full Unlock card

> **$4.99 one-time purchase, not a subscription**
> Pay once. No renewal, nothing to cancel. Unlocks all eight packs, unlimited practice tests, the exam
> simulator and missed-question review. The 30-questions-a-day study limit and ads still apply.

Button: **Unlock for $4.99**

Disclosure under the button (body-size text):
> One-time purchase of $4.99, charged to your Google Play account when you buy. It does not renew.
> Refunds follow Google Play's refund policy.

### Pro plan cards

**Annual** (pre-selected)
> **$39.99 per year**
> 7-day free trial, then $39.99 per year (about $3.33 per month).

**Monthly**
> **$7.99 per month**
> No free trial. Billed $7.99 every month.

Pro buttons:

- Annual selected: **Start 7-day free trial**
- Monthly selected: **Subscribe for $7.99 per month**

Disclosure under the Pro button (body-size text, not small print):

Annual selected:
> Free for 7 days, then $39.99 per year. Your subscription renews automatically each year until you
> cancel. Cancel anytime in Google Play. If you cancel before the 7-day trial ends, you won't be
> charged. Payment is charged to your Google Play account when the trial ends.

Monthly selected:
> $7.99 per month. Your subscription renews automatically each month until you cancel. Cancel anytime
> in Google Play. Payment is charged to your Google Play account when you subscribe.

### Always visible on the paywall

> **What happens if you cancel Pro:** you keep PassLane Pro until the end of the period you've already
> paid for (or, during the free trial, until the trial ends). Then the app returns to Full Unlock if
> you bought it, or to the free tier if you didn't: the daily study limit and ads come back. Your
> progress stays on your phone. Refunds follow Google Play's refund policy.

> Manage or cancel: Google Play > Profile > Payments & subscriptions > Subscriptions.

Links: **Restore purchases** · **Privacy policy** · **Terms** [PLACEHOLDER: terms of service URL, if any]

Close button: an **X** visible in the top corner from the first frame, same contrast as other controls.

### Users who already own something

- A user who owns Full Unlock sees the Full Unlock card marked "Purchased" (no buy button) and can
  still choose Pro. Do not imply the $4.99 is credited toward Pro: it is not. If Pro later ends, the
  Full Unlock purchase is still theirs.
- A Pro user is not shown the paywall's buy buttons; show "You have PassLane Pro" and the manage link.

## 3. Listing text (already in the full description in `listing.md`)

> FULL UNLOCK: $4.99, ONE-TIME PURCHASE (NOT A SUBSCRIPTION) ... The 30-questions-a-day study limit and
> ads still apply.

> Pro plans: $39.99 per year with a 7-day free trial (about $3.33 per month), or $7.99 per month with no
> trial. After the free trial the annual plan renews at $39.99 per year unless you cancel before the
> trial ends. Subscriptions renew automatically; cancel anytime in Google Play. Prices are in US
> dollars; Google Play shows the price in your local currency before you buy.

## 4. Checklist against the paywall honesty rules (SPEC.md)

| Rule (SPEC.md "Paywall honesty" / "Monetisation" / "Limits") | How this text meets it | Who verifies |
|---|---|---|
| Shown after a 3-5 screen onboarding quiz and a first-value demo | Placement rule, not copy. | Team A (app flow) |
| Visible close button from the first frame | Specified above (X in top corner, no delay, no fade-in). | Team A + screenshot review |
| One-time unlock and Pro plans side by side, with what each includes | Section 1 table and the three cards. | Team A (layout) |
| One-time price labelled "one-time purchase, not a subscription" | Exact phrase on the Full Unlock card. | Team A |
| Pro: price after trial in body-size text | "Free for 7 days, then $39.99 per year" in the disclosure, body size. | Team A (font size) |
| Pro: renewal period in body-size text | "renews automatically each year / each month". | Team A |
| Pro: "cancel anytime in Google Play" in body-size text | Present in both Pro disclosures, wording exact. | Team A |
| Annual plan pre-selected and shown with its per-month equivalent | "about $3.33 per month" (39.99 / 12 = 3.3325). | Team A |
| Annual $39.99 with 7-day trial; monthly $7.99 with no trial; unlock $4.99 | Matches the product table. | RevenueCat / Play Console product setup |
| Full Unlock still has the daily cap and ads | Stated on the card and in the listing. | Team A |
| No countdown timers | None in the copy; no "offer ends" language. | Team A |
| No fake discounts | No strike-through or "was" prices; no savings badge in v1; if one is ever added it must use the real $95.88 comparison. | Team A |
| No weekly plan, nothing consumable sold to extend the limit | Only the three products above exist. | Play Console |
| Limit screen says the limit, when it resets and what removes it | "30 a day, resets at midnight local time; PassLane Pro removes it". | Team A |
| What happens on cancel is stated | "What happens if you cancel Pro" block. | Team A |
| No promises of passing | Copy promises nothing about passing; checked by `node store/check.mjs`. | check script |
| Trial charge timing stated | "Payment is charged to your Google Play account when the trial ends." | Team A |

Google Play's own subscription policy also requires the paywall to state the price and billing
frequency, the trial length and what is charged after it, and how to cancel, before the user taps
subscribe. The texts above cover each item; a human should re-read Google Play's current
"Subscriptions" policy page before release.
