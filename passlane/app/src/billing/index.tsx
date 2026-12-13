// Billing provider + hook. Service classes live beside this file:
//   MockBillingService.ts, RevenueCatBillingService.ts, UnavailableBillingService.ts, createBillingService.ts
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BillingService, PlanOffer, PurchaseResult, Tier } from '../domain/types';
import { DEFAULT_OFFERS } from '../domain/pricing';
import { canPurchase, createBillingService } from './createBillingService';
import { tierAtLeast, tierForProductId } from './revenueCatMapping';

export interface BillingContext {
  /** false until init() and the first entitlement check finished */
  ready: boolean;
  /** 'free' | 'unlock' (one-time Full Unlock) | 'pro' (subscription; implies unlock) */
  tier: Tier;
  /** tier === 'pro': no daily cap, no ads, AI explain */
  isPro: boolean;
  /** tier is 'unlock' or 'pro': every pack, unlimited practice tests, exam simulator, missed review */
  hasUnlock: boolean;
  offers: PlanOffer[];
  /** RevenueCat app user id (mock: 'mock-user'); '' until ready */
  appUserId: string;
  /** false when no store is reachable (release build without keys): paywall shows "unavailable" instead of buying */
  purchasesAvailable: boolean;
  purchase(productId: string): Promise<PurchaseResult>;
  /** restores the one-time unlock and any active Pro subscription; resolves to the tier afterwards */
  restore(): Promise<Tier>;
  service: BillingService;
}

const Ctx = createContext<BillingContext | null>(null);

/** The higher of two tiers (a store update never downgrades a purchase made in this session until the store says so). */
function maxTier(a: Tier, b: Tier): Tier {
  return tierAtLeast(a, b) ? a : b;
}

/** Fills in any plan the store did not return with the fallback offer, so both columns of the paywall always render. */
function withFallbacks(loaded: PlanOffer[]): PlanOffer[] {
  if (loaded.length === 0) return DEFAULT_OFFERS;
  return DEFAULT_OFFERS.map((d) => loaded.find((o) => o.plan === d.plan) ?? null)
    .filter((o): o is PlanOffer => o !== null)
    .concat(loaded.filter((o) => !DEFAULT_OFFERS.some((d) => d.plan === o.plan)));
}

export function BillingProvider(props: { children: ReactNode; service?: BillingService }): ReactNode {
  // created once per provider; a later change of props.service is ignored on purpose
  const [service] = useState<BillingService>(() => props.service ?? createBillingService());
  const purchasesAvailable = canPurchase(service);

  const [ready, setReady] = useState(false);
  const [tier, setTier] = useState<Tier>('free');
  const [offers, setOffers] = useState<PlanOffer[]>(DEFAULT_OFFERS);
  const [appUserId, setAppUserId] = useState('');

  useEffect(() => {
    let alive = true;
    const unsubscribe = service.onEntitlementChange((t) => { if (alive) setTier(t); });
    (async () => {
      try {
        await service.init();
      } catch {
        // store unreachable: stay on the free tier with fallback offers
      }
      const [current, loaded, userId] = await Promise.all([
        service.getTier().catch((): Tier => 'free'),
        service.getOffers().catch(() => [] as PlanOffer[]),
        service.getAppUserId().catch(() => ''),
      ]);
      if (!alive) return;
      setTier(current);
      // Only the store's own offers are sold; a plan it did not return is shown from the fallback
      // list for information, and purchase() reports it as unavailable.
      setOffers(withFallbacks(loaded));
      setAppUserId(userId);
      setReady(true);
    })();
    return () => { alive = false; unsubscribe(); };
  }, [service]);

  const purchase = useCallback(async (productId: string): Promise<PurchaseResult> => {
    let result: PurchaseResult;
    try {
      result = await service.purchase(productId);
    } catch (err) {
      result = { status: 'error', message: err instanceof Error && err.message ? err.message : 'The purchase could not be completed.' };
    }
    const grants = tierForProductId(productId);
    if (result.status === 'purchased' && grants) setTier((t) => maxTier(t, grants));
    return result;
  }, [service]);

  const restore = useCallback(async (): Promise<Tier> => {
    let restored: Tier = 'free';
    try {
      restored = await service.restore();
    } catch {
      restored = 'free';
    }
    if (restored !== 'free') setTier(restored);
    return restored;
  }, [service]);

  const value = useMemo<BillingContext>(() => ({
    ready, tier, isPro: tier === 'pro', hasUnlock: tier !== 'free', offers, appUserId, purchasesAvailable, purchase, restore, service,
  }), [ready, tier, offers, appUserId, purchasesAvailable, purchase, restore, service]);

  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

export function useBilling(): BillingContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useBilling() must be used inside <BillingProvider>');
  return ctx;
}
