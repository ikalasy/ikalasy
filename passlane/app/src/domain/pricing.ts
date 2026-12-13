// Paywall copy lives here so the honesty rules are unit-tested. Pure.
import { DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT } from './limits';
import type { PlanId, PlanOffer, Tier } from './types';

/** RevenueCat entitlement identifiers (SPEC.md "Billing contract"). Pro implies everything unlock grants. */
export const ENTITLEMENTS = { pro: 'pro', unlock: 'unlock' } as const;
/** Store product ids (SPEC.md "Billing contract"). */
export const PRODUCT_IDS: Record<PlanId, string> = {
  annual: 'passlane_pro_annual',
  monthly: 'passlane_pro_monthly',
  unlock: 'passlane_full_unlock',
};
/** The Pro subscription plans, in display order (annual first, pre-selected). */
export const PRO_PLANS: readonly PlanId[] = ['annual', 'monthly'];
/** Fallback offers ($39.99/yr with 7-day trial, $7.99/mo no trial, $4.99 one-time) used by the mock and before the store answers. */
export const DEFAULT_OFFERS: PlanOffer[] = [
  { plan: 'annual', productId: PRODUCT_IDS.annual, price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
  { plan: 'monthly', productId: PRODUCT_IDS.monthly, price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
  { plan: 'unlock', productId: PRODUCT_IDS.unlock, price: 4.99, currencyCode: 'USD', priceString: '$4.99', trialDays: 0 },
];
/** The Pro plan pre-selected on the paywall. */
export const DEFAULT_PLAN: PlanId = 'annual';

export function isProPlan(plan: PlanId): boolean {
  return plan === 'annual' || plan === 'monthly';
}

/** Formats an amount in `currencyCode`; plain fallback when Intl is missing or the code is unknown. */
export function formatMoney(amount: number, currencyCode: string): string {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function') {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode }).format(amount);
    }
  } catch {
    // fall through to the plain format
  }
  const fixed = amount.toFixed(2);
  return currencyCode === 'USD' ? `$${fixed}` : `${currencyCode} ${fixed}`;
}

/** price/12 rounded down to cents, formatted in the offer's currency, e.g. '$3.33'. */
export function perMonthEquivalent(offer: PlanOffer): string {
  const cents = Math.round(offer.price * 100);
  return formatMoney(Math.floor(cents / 12) / 100, offer.currencyCode);
}

function period(plan: PlanId): 'year' | 'month' {
  return plan === 'annual' ? 'year' : 'month';
}

/** Label shown next to the one-time price, exactly as SPEC.md "Paywall honesty" asks. */
export const ONE_TIME_LABEL = 'One-time purchase, not a subscription.';

/**
 * Body-size disclosure.
 *   annual:  '7 days free, then $39.99 per year ($3.33/month). Renews every year until you cancel. Cancel anytime in Google Play.'
 *   monthly: '$7.99 per month. Renews every month until you cancel. Cancel anytime in Google Play.'
 *   unlock:  '$4.99 once. One-time purchase, not a subscription. It never renews and is restored with Restore purchases.'
 */
export function planDisclosure(offer: PlanOffer): string {
  if (offer.plan === 'unlock') {
    return `${offer.priceString} once. ${ONE_TIME_LABEL} It never renews and is restored with Restore purchases.`;
  }
  const p = period(offer.plan);
  const trial = offer.trialDays > 0 ? `${offer.trialDays} days free, then ` : '';
  const perMonth = offer.plan === 'annual' ? ` (${perMonthEquivalent(offer)}/month)` : '';
  return `${trial}${offer.priceString} per ${p}${perMonth}. Renews every ${p} until you cancel. Cancel anytime in Google Play.`;
}

/** CTA label: 'Start 7-day free trial' / 'Subscribe for $7.99/month' / 'Buy Full Unlock for $4.99'. */
export function planCta(offer: PlanOffer): string {
  if (offer.plan === 'unlock') return `Buy Full Unlock for ${offer.priceString}`;
  if (offer.trialDays > 0) return `Start ${offer.trialDays}-day free trial`;
  return `Subscribe for ${offer.priceString}/${period(offer.plan)}`;
}

/** What the free tier includes (no guarantee claims). */
export function freeIncludes(): string[] {
  return [
    'General Knowledge pack',
    `${DAILY_STUDY_CAP} study questions a day`,
    `${FREE_PRACTICE_TEST_LIMIT} practice tests in total`,
    'Ads shown',
  ];
}

/** What Full Unlock includes, and what it does not (so the comparison is honest). */
export function unlockBenefits(): string[] {
  return [
    'All eight CDL packs: general knowledge, air brakes, combination, hazmat, tanker, passenger, school bus, doubles and triples',
    'Unlimited full-length practice tests',
    'Timed exam simulator',
    'Review of every question you missed',
  ];
}
export function unlockExcludes(): string[] {
  return [
    `Daily limit of ${DAILY_STUDY_CAP} study questions still applies`,
    'Ads are still shown',
    'No AI "explain this differently"',
  ];
}

/** What PassLane Pro includes. */
export function proBenefits(): string[] {
  return [
    'Everything in Full Unlock',
    'No daily study limit',
    'No ads',
    'AI "explain this differently" for any question',
  ];
}

/** Rows of the side-by-side comparison on the paywall: [feature, free, unlock, pro]. */
export function comparisonRows(): [string, string, string, string][] {
  return [
    ['Packs', 'General Knowledge', 'All 8', 'All 8'],
    ['Practice tests', `${FREE_PRACTICE_TEST_LIMIT} total`, 'Unlimited', 'Unlimited'],
    ['Exam simulator', 'No', 'Yes', 'Yes'],
    ['Missed-question review', 'No', 'Yes', 'Yes'],
    ['Study questions a day', String(DAILY_STUDY_CAP), String(DAILY_STUDY_CAP), 'No limit'],
    ['Ads', 'Yes', 'Yes', 'No ads'],
    ['AI explain differently', 'No', 'No', 'Yes'],
  ];
}

export function tierName(tier: Tier): string {
  return tier === 'pro' ? 'PassLane Pro' : tier === 'unlock' ? 'Full Unlock' : 'Free';
}

/**
 * Why the paywall was opened, from its `from` route param. `needs` is the cheapest tier that
 * removes the block ('unlock' when Full Unlock is enough, 'pro' when only Pro helps, null when the
 * paywall was opened without a block, e.g. after onboarding or from Settings).
 */
export interface PaywallContext { needs: 'unlock' | 'pro' | null; title: string; message: string }

export function paywallContext(from: string | null | undefined): PaywallContext {
  switch (from) {
    case 'lockedPack':
    case 'topicPractice':
      return { needs: 'unlock', title: 'This pack is part of Full Unlock', message: 'Full Unlock is enough: a one-time purchase opens all eight packs. Pro includes them too.' };
    case 'practiceTest':
      return { needs: 'unlock', title: `You have used your ${FREE_PRACTICE_TEST_LIMIT} free practice tests`, message: 'Full Unlock is enough: a one-time purchase gives you unlimited practice tests. Pro includes them too.' };
    case 'examSimulator':
      return { needs: 'unlock', title: 'The exam simulator is part of Full Unlock', message: 'Full Unlock is enough: a one-time purchase opens the timed exam simulator. Pro includes it too.' };
    case 'missedReview':
      return { needs: 'unlock', title: 'Missed-question review is part of Full Unlock', message: 'Full Unlock is enough: a one-time purchase opens review of every question you missed. Pro includes it too.' };
    case 'aiExplain':
      return { needs: 'pro', title: 'AI explanations are a Pro feature', message: 'Only PassLane Pro includes "explain this differently". Full Unlock does not.' };
    case 'dailyCap':
      return { needs: 'pro', title: 'Only Pro removes the daily limit', message: `Free and Full Unlock both allow ${DAILY_STUDY_CAP} study questions a day, resetting at midnight. Only PassLane Pro removes the limit.` };
    case 'removeAds':
      return { needs: 'pro', title: 'Only Pro removes ads', message: 'Free and Full Unlock both show ads. Only PassLane Pro removes them.' };
    default:
      return { needs: null, title: 'Upgrade PassLane', message: "Two ways to get more: a one-time Full Unlock, or PassLane Pro. Practice until you're ready." };
  }
}
