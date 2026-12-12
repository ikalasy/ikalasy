/**
 * BillingService for a release native build that has no store key. It never grants Plus and every
 * purchase fails, so a misconfigured build cannot hand out Plus for free. The provider reports
 * purchasesAvailable=false for it and the paywall shows "Purchases are not available in this build".
 */
import type { BillingService, PlanOffer, PurchaseResult } from '../domain/types';

export const UNAVAILABLE_MESSAGE = 'Purchases are not available in this build.';

export class UnavailableBillingService implements BillingService {
  readonly purchasesAvailable = false;
  async init(): Promise<void> {}
  /** No store account: '' so the AI proxy is never called with a fake identity. */
  async getAppUserId(): Promise<string> { return ''; }
  /** No offers: the provider shows DEFAULT_OFFERS for information only, with the CTA disabled. */
  async getOffers(): Promise<PlanOffer[]> { return []; }
  async isPlus(): Promise<boolean> { return false; }
  async purchase(_productId: string): Promise<PurchaseResult> { return { status: 'error', message: UNAVAILABLE_MESSAGE }; }
  async restore(): Promise<boolean> { return false; }
  onEntitlementChange(_cb: (isPlus: boolean) => void): () => void { return () => {}; }
}
