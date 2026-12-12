// Billing provider + hook (Worker 3). Service classes live beside this file:
//   MockBillingService.ts, RevenueCatBillingService.ts, UnavailableBillingService.ts, createBillingService.ts
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BillingService, PlanOffer, PurchaseResult } from '../domain/types';
import { DEFAULT_OFFERS } from '../domain/pricing';
import { canPurchase, createBillingService } from './createBillingService';

export interface BillingContext {
  /** false until init() and the first entitlement check finished */
  ready: boolean;
  isPlus: boolean;
  offers: PlanOffer[];
  /** RevenueCat app user id (mock: 'mock-user'); '' until ready */
  appUserId: string;
  /** false when no store is reachable (release build without keys): paywall shows "unavailable" instead of buying */
  purchasesAvailable: boolean;
  purchase(productId: string): Promise<PurchaseResult>;
  restore(): Promise<boolean>;
  service: BillingService;
}

const Ctx = createContext<BillingContext | null>(null);

export function BillingProvider(props: { children: ReactNode; service?: BillingService }): ReactNode {
  // created once per provider; a later change of props.service is ignored on purpose
  const [service] = useState<BillingService>(() => props.service ?? createBillingService());
  const purchasesAvailable = canPurchase(service);

  const [ready, setReady] = useState(false);
  const [isPlus, setIsPlus] = useState(false);
  const [offers, setOffers] = useState<PlanOffer[]>(DEFAULT_OFFERS);
  const [appUserId, setAppUserId] = useState('');

  useEffect(() => {
    let alive = true;
    const unsubscribe = service.onEntitlementChange((plus) => { if (alive) setIsPlus(plus); });
    (async () => {
      try {
        await service.init();
      } catch {
        // store unreachable: stay on the free tier with fallback offers
      }
      const [plus, loaded, userId] = await Promise.all([
        service.isPlus().catch(() => false),
        service.getOffers().catch(() => [] as PlanOffer[]),
        service.getAppUserId().catch(() => ''),
      ]);
      if (!alive) return;
      setIsPlus(plus);
      setOffers(loaded.length > 0 ? loaded : DEFAULT_OFFERS);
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
    if (result.status === 'purchased') setIsPlus(true);
    return result;
  }, [service]);

  const restore = useCallback(async (): Promise<boolean> => {
    let plus = false;
    try {
      plus = await service.restore();
    } catch {
      plus = false;
    }
    if (plus) setIsPlus(true);
    return plus;
  }, [service]);

  const value = useMemo<BillingContext>(() => ({
    ready, isPlus, offers, appUserId, purchasesAvailable, purchase, restore, service,
  }), [ready, isPlus, offers, appUserId, purchasesAvailable, purchase, restore, service]);

  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

export function useBilling(): BillingContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useBilling() must be used inside <BillingProvider>');
  return ctx;
}
