/**
 * In-memory BillingService for tests, development builds without a store key and the web preview.
 * purchase() grants Plus; app user id is 'mock-user'.
 */
import type { BillingService, PlanOffer, PurchaseResult } from '../domain/types';
import { DEFAULT_OFFERS } from '../domain/pricing';

export interface MockBillingOptions {
  /** start with the Plus entitlement active */
  startAsPlus?: boolean;
  /** what purchase() does: 'success' (default) grants Plus, 'cancel' simulates the user backing out, 'error' fails */
  purchaseOutcome?: 'success' | 'cancel' | 'error';
  /** what restore() finds: true restores Plus (default false: nothing to restore unless already Plus) */
  restoreFindsPlus?: boolean;
  /** offers to return; defaults to DEFAULT_OFFERS */
  offers?: PlanOffer[];
  /** artificial latency in ms for every call (0 = resolve on the next microtask) */
  delayMs?: number;
}

export const MOCK_APP_USER_ID = 'mock-user';

export class MockBillingService implements BillingService {
  private plus: boolean;
  private listeners = new Set<(isPlus: boolean) => void>();
  readonly calls = { init: 0, purchase: [] as string[], restore: 0 };

  constructor(private readonly options: MockBillingOptions = {}) {
    this.plus = !!options.startAsPlus;
  }

  private wait(): Promise<void> {
    const ms = this.options.delayMs ?? 0;
    return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
  }

  private setPlus(value: boolean) {
    if (value === this.plus) return;
    this.plus = value;
    for (const cb of this.listeners) cb(value);
  }

  async init(): Promise<void> { this.calls.init += 1; await this.wait(); }
  async getAppUserId(): Promise<string> { await this.wait(); return MOCK_APP_USER_ID; }
  async getOffers(): Promise<PlanOffer[]> { await this.wait(); return [...(this.options.offers ?? DEFAULT_OFFERS)]; }
  async isPlus(): Promise<boolean> { await this.wait(); return this.plus; }

  async purchase(productId: string): Promise<PurchaseResult> {
    this.calls.purchase.push(productId);
    await this.wait();
    const outcome = this.options.purchaseOutcome ?? 'success';
    if (outcome === 'cancel') return { status: 'cancelled' };
    if (outcome === 'error') return { status: 'error', message: 'Simulated store error. Please try again.' };
    this.setPlus(true);
    return { status: 'purchased' };
  }

  async restore(): Promise<boolean> {
    this.calls.restore += 1;
    await this.wait();
    if (this.options.restoreFindsPlus) this.setPlus(true);
    return this.plus;
  }

  onEntitlementChange(cb: (isPlus: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }

  /** test helper: flip the entitlement as if the store reported a change (e.g. expiry) */
  simulateEntitlementChange(isPlus: boolean) { this.setPlus(isPlus); }
}
