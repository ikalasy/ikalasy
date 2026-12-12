// STUB (Worker 3 implements). Billing provider + hook. Service classes live beside this file:
//   MockBillingService.ts, RevenueCatBillingService.ts, createBillingService.ts
import type { ReactNode } from 'react';
import type { BillingService, PlanOffer, PurchaseResult } from '../domain/types';
const NI = (): never => { throw new Error('not implemented'); };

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
export function BillingProvider(props: { children: ReactNode; service?: BillingService }): ReactNode { return NI(); }
export function useBilling(): BillingContext { return NI(); }
