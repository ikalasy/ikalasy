// Paywall copy lives here so honesty rules are unit-tested. Pure.
import type { PlanId, PlanOffer } from './types';

export const ENTITLEMENT_ID = 'plus';
export const PRODUCT_IDS: Record<PlanId, string> = { annual: 'passlane_plus_annual', monthly: 'passlane_plus_monthly' };
/** Fallback offers ($39.99/yr with 7-day trial, $7.99/mo no trial) used by the mock and before the store answers. */
export const DEFAULT_OFFERS: PlanOffer[] = [
  { plan: 'annual', productId: PRODUCT_IDS.annual, price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
  { plan: 'monthly', productId: PRODUCT_IDS.monthly, price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
];
export const DEFAULT_PLAN: PlanId = 'annual';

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

/** Body-size disclosure, e.g. '7 days free, then $39.99 per year ($3.33/month). Renews every year until you cancel. Cancel anytime in Google Play.' */
export function planDisclosure(offer: PlanOffer): string {
  const p = period(offer.plan);
  const trial = offer.trialDays > 0 ? `${offer.trialDays} days free, then ` : '';
  const perMonth = offer.plan === 'annual' ? ` (${perMonthEquivalent(offer)}/month)` : '';
  return `${trial}${offer.priceString} per ${p}${perMonth}. Renews every ${p} until you cancel. Cancel anytime in Google Play.`;
}

/** CTA label: 'Start 7-day free trial' / 'Subscribe for $7.99/month'. */
export function planCta(offer: PlanOffer): string {
  if (offer.trialDays > 0) return `Start ${offer.trialDays}-day free trial`;
  return `Subscribe for ${offer.priceString}/${period(offer.plan)}`;
}

/** Bullet list of what Plus unlocks (no guarantee claims). */
export function plusBenefits(): string[] {
  return [
    'Every CDL topic: air brakes, combination, hazmat, tanker, passenger, school bus, doubles and triples',
    'Unlimited full-length practice tests',
    'Timed exam simulator',
    'Review of every question you missed',
    'AI "explain this differently" for any question',
  ];
}
