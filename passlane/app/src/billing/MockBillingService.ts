/**
 * In-memory BillingService for tests, development builds without a store key and the web preview.
 * Buying passlane_full_unlock grants the `unlock` tier; buying a Pro plan grants `pro` (which
 * implies everything unlock grants). App user id is 'mock-user'.
 */
import type { BillingService, PlanOffer, PurchaseResult, Tier } from '../domain/types';
import { DEFAULT_OFFERS } from '../domain/pricing';
import { tierAtLeast, tierForProductId } from './revenueCatMapping';

export interface MockBillingOptions {
  /** tier to start with (default 'free') */
  startTier?: Tier;
  /** what purchase() does: 'success' (default) grants the product's tier, 'cancel' simulates the user backing out, 'error' fails */
  purchaseOutcome?: 'success' | 'cancel' | 'error';
  /** what restore() finds in the store account (default: nothing beyond the current tier) */
  restoreFinds?: Tier;
  /** offers to return; defaults to DEFAULT_OFFERS */
  offers?: PlanOffer[];
  /** artificial latency in ms for every call (0 = resolve on the next microtask) */
  delayMs?: number;
}

export const MOCK_APP_USER_ID = 'mock-user';

export class MockBillingService implements BillingService {
  private tier: Tier;
  private listeners = new Set<(tier: Tier) => void>();
  readonly calls = { init: 0, purchase: [] as string[], restore: 0 };

  constructor(private readonly options: MockBillingOptions = {}) {
    this.tier = options.startTier ?? 'free';
  }

  private wait(): Promise<void> {
    const ms = this.options.delayMs ?? 0;
    return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
  }

  private setTier(value: Tier) {
    if (value === this.tier) return;
    this.tier = value;
    for (const cb of this.listeners) cb(value);
  }

  async init(): Promise<void> { this.calls.init += 1; await this.wait(); }
  async getAppUserId(): Promise<string> { await this.wait(); return MOCK_APP_USER_ID; }
  async getOffers(): Promise<PlanOffer[]> { await this.wait(); return [...(this.options.offers ?? DEFAULT_OFFERS)]; }
  async getTier(): Promise<Tier> { await this.wait(); return this.tier; }

  async purchase(productId: string): Promise<PurchaseResult> {
    this.calls.purchase.push(productId);
    await this.wait();
    const outcome = this.options.purchaseOutcome ?? 'success';
    if (outcome === 'cancel') return { status: 'cancelled' };
    if (outcome === 'error') return { status: 'error', message: 'Simulated store error. Please try again.' };
    const grants = tierForProductId(productId);
    if (!grants) return { status: 'error', message: 'This plan is not available right now. Please try again later.' };
    // buying the unlock while already Pro keeps Pro
    if (!tierAtLeast(this.tier, grants)) this.setTier(grants);
    return { status: 'purchased' };
  }

  async restore(): Promise<Tier> {
    this.calls.restore += 1;
    await this.wait();
    const found = this.options.restoreFinds;
    if (found && !tierAtLeast(this.tier, found)) this.setTier(found);
    return this.tier;
  }

  onEntitlementChange(cb: (tier: Tier) => void): () => void {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }

  /** test helper: change the tier as if the store reported it (e.g. a Pro subscription expiring) */
  simulateEntitlementChange(tier: Tier) { this.setTier(tier); }
}
