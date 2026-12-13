/**
 * Pure mapping from RevenueCat SDK shapes to PassLane billing types. Kept free of any runtime
 * import of react-native-purchases so it can be unit-tested with plain objects. The structural
 * types below are the subset of the SDK typings (react-native-purchases v12,
 * @revenuecat/purchases-typescript-internal) that this file reads.
 */
import type { PlanId, PlanOffer, PurchaseResult, Tier } from '../domain/types';
import { ENTITLEMENTS, PRODUCT_IDS } from '../domain/pricing';

export interface RcPeriod { unit: string; value: number; iso8601?: string }
export interface RcPricingPhase { billingPeriod: RcPeriod; price: { amountMicros: number } }
export interface RcSubscriptionOption { freePhase: RcPricingPhase | null; isBasePlan?: boolean }
export interface RcStoreProduct {
  identifier: string;
  price: number;
  priceString: string;
  currencyCode: string;
  defaultOption?: RcSubscriptionOption | null;
  subscriptionOptions?: RcSubscriptionOption[] | null;
  introPrice?: { price: number; periodUnit: string; periodNumberOfUnits: number } | null;
}
export interface RcPackage { product: RcStoreProduct; packageType?: string }
/** `lifetime` is RevenueCat's predefined lifetime package: where the one-time Full Unlock normally lives. */
export interface RcOffering { availablePackages: RcPackage[]; lifetime?: RcPackage | null }
export interface RcOfferings { current: RcOffering | null; all?: Record<string, RcOffering> }
export interface RcCustomerInfo {
  entitlements: { active: Record<string, { isActive?: boolean } | undefined> };
  /** every product the user ever bought (non-consumables stay here for good) */
  allPurchasedProductIdentifiers?: string[];
  nonSubscriptionTransactions?: { productIdentifier: string }[];
}

/** Play product ids can arrive as 'productId:basePlanId'; match the part before ':'. */
export function planForProductId(identifier: string): PlanId | null {
  const base = identifier.split(':')[0];
  if (base === PRODUCT_IDS.annual) return 'annual';
  if (base === PRODUCT_IDS.monthly) return 'monthly';
  if (base === PRODUCT_IDS.unlock) return 'unlock';
  return null;
}

/** Period converted to days (week 7, month 30, year 365). Unknown units give 0. */
export function periodToDays(period: { unit: string; value: number }): number {
  const per: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  return (per[period.unit] ?? 0) * Math.max(0, period.value);
}

/**
 * Free-trial length in days, read from the product's free-trial phase when present:
 * the default option's freePhase first, then any subscription option's freePhase, then a zero-price
 * introPrice. 0 when the product has no free trial.
 */
export function trialDaysOf(product: RcStoreProduct): number {
  const phases: (RcPricingPhase | null | undefined)[] = [product.defaultOption?.freePhase];
  for (const opt of product.subscriptionOptions ?? []) phases.push(opt.freePhase);
  for (const phase of phases) {
    if (phase) {
      const days = periodToDays(phase.billingPeriod);
      if (days > 0) return days;
    }
  }
  const intro = product.introPrice;
  if (intro && intro.price === 0) return periodToDays({ unit: intro.periodUnit, value: intro.periodNumberOfUnits });
  return 0;
}

export function offerFromProduct(product: RcStoreProduct): PlanOffer | null {
  const plan = planForProductId(product.identifier);
  if (!plan) return null;
  return {
    plan,
    // keep the store identifier (possibly 'id:basePlan') so purchase() can find the exact product
    productId: product.identifier,
    price: product.price,
    currencyCode: product.currencyCode,
    priceString: product.priceString,
    // a one-time product never has a trial
    trialDays: plan === 'unlock' ? 0 : trialDaysOf(product),
  };
}

function packagesOf<P extends RcPackage>(o: { availablePackages: P[]; lifetime?: P | null }): P[] {
  const list = [...(o.availablePackages ?? [])];
  if (o.lifetime && !list.includes(o.lifetime)) list.push(o.lifetime);
  return list;
}

/**
 * Offers from the current offering (falling back to every offering): annual, monthly, then the
 * one-time unlock (found in availablePackages or the offering's lifetime package), at most one per
 * plan. Empty when the store returned nothing usable; the provider then uses DEFAULT_OFFERS.
 */
export function offersFromOfferings(offerings: RcOfferings | null | undefined): PlanOffer[] {
  if (!offerings) return [];
  const sources: RcOffering[] = [];
  if (offerings.current) sources.push(offerings.current);
  for (const o of Object.values(offerings.all ?? {})) if (o !== offerings.current) sources.push(o);
  const byPlan = new Map<PlanId, PlanOffer>();
  for (const offering of sources) {
    for (const pkg of packagesOf(offering)) {
      const offer = offerFromProduct(pkg.product);
      if (offer && !byPlan.has(offer.plan)) byPlan.set(offer.plan, offer);
    }
  }
  return (['annual', 'monthly', 'unlock'] as PlanId[]).flatMap((p) => (byPlan.has(p) ? [byPlan.get(p)!] : []));
}

/** Find the store package for a product id, matching by prefix before ':' on both sides. */
export function findPackage<P extends RcPackage>(
  offerings: { current: { availablePackages: P[]; lifetime?: P | null } | null; all?: Record<string, { availablePackages: P[]; lifetime?: P | null }> } | null | undefined,
  productId: string,
): P | null {
  if (!offerings) return null;
  const want = productId.split(':')[0];
  const sources = [offerings.current, ...Object.values(offerings.all ?? {})];
  for (const o of sources) {
    if (!o) continue;
    const pkgs = packagesOf(o);
    const exact = pkgs.find((p) => p.product.identifier === productId);
    if (exact) return exact;
    const prefix = pkgs.find((p) => p.product.identifier.split(':')[0] === want);
    if (prefix) return prefix;
  }
  return null;
}

function entitlementActive(info: RcCustomerInfo | null | undefined, id: string): boolean {
  const ent = info?.entitlements?.active?.[id];
  return !!ent && ent.isActive !== false;
}

/** True when the one-time product shows up as bought even if the entitlement is not attached to it (dashboard misconfiguration). */
function ownsUnlockProduct(info: RcCustomerInfo | null | undefined): boolean {
  const ids = [
    ...(info?.allPurchasedProductIdentifiers ?? []),
    ...(info?.nonSubscriptionTransactions ?? []).map((t) => t.productIdentifier),
  ];
  return ids.some((id) => typeof id === 'string' && id.split(':')[0] === PRODUCT_IDS.unlock);
}

/**
 * Tier from RevenueCat customer info: the `pro` entitlement wins; then the `unlock` entitlement
 * (or, as a fallback, the one-time product in the purchase history); otherwise free.
 */
export function tierFromCustomerInfo(info: RcCustomerInfo | null | undefined): Tier {
  if (entitlementActive(info, ENTITLEMENTS.pro)) return 'pro';
  if (entitlementActive(info, ENTITLEMENTS.unlock) || ownsUnlockProduct(info)) return 'unlock';
  return 'free';
}

const RANK: Record<Tier, number> = { free: 0, unlock: 1, pro: 2 };
/** True when `tier` grants at least what `atLeast` grants (pro >= unlock >= free). */
export function tierAtLeast(tier: Tier, atLeast: Tier): boolean {
  return RANK[tier] >= RANK[atLeast];
}
/** The tier a product grants once bought. */
export function tierForProductId(productId: string): Tier | null {
  const plan = planForProductId(productId);
  if (!plan) return null;
  return plan === 'unlock' ? 'unlock' : 'pro';
}

/** RevenueCat's PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR value. */
export const RC_PURCHASE_CANCELLED = '1';

/** Map a rejection from purchasePackage/purchaseStoreProduct to a PurchaseResult. */
export function purchaseErrorToResult(err: unknown): PurchaseResult {
  const e = (err ?? {}) as { code?: unknown; userCancelled?: unknown; message?: unknown };
  if (e.userCancelled === true || String(e.code) === RC_PURCHASE_CANCELLED) return { status: 'cancelled' };
  const message = typeof e.message === 'string' && e.message ? e.message : 'The purchase could not be completed. Please try again.';
  return { status: 'error', message };
}
