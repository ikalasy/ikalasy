// STUB (Worker 1 implements). Paywall copy lives here so honesty rules are unit-tested.
import type { PlanId, PlanOffer } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export const ENTITLEMENT_ID = 'plus';
export const PRODUCT_IDS: Record<PlanId, string> = { annual: 'passlane_plus_annual', monthly: 'passlane_plus_monthly' };
/** Fallback offers ($39.99/yr with 7-day trial, $7.99/mo no trial) used by the mock and before the store answers. */
export const DEFAULT_OFFERS: PlanOffer[] = [];
export const DEFAULT_PLAN: PlanId = 'annual';
/** price/12 rounded down to cents, formatted in the offer's currency, e.g. '$3.33'. */
export function perMonthEquivalent(offer: PlanOffer): string { return NI(); }
/** Body-size disclosure, e.g. '7 days free, then $39.99 per year ($3.33/month). Renews every year until you cancel. Cancel anytime in Google Play.' */
export function planDisclosure(offer: PlanOffer): string { return NI(); }
/** CTA label: 'Start 7-day free trial' / 'Subscribe for $7.99/month'. */
export function planCta(offer: PlanOffer): string { return NI(); }
/** Bullet list of what Plus unlocks (no guarantee claims). */
export function plusBenefits(): string[] { return NI(); }
