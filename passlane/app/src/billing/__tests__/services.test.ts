import type { PlanOffer } from '../../domain/types';
import { MockBillingService, MOCK_APP_USER_ID } from '../MockBillingService';
import { UnavailableBillingService } from '../UnavailableBillingService';
import { canPurchase } from '../createBillingService';
import { DEFAULT_OFFERS } from '../../domain/pricing';

const OFFERS: PlanOffer[] = [
  { plan: 'annual', productId: 'passlane_plus_annual', price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
  { plan: 'monthly', productId: 'passlane_plus_monthly', price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
];

describe('MockBillingService', () => {
  it('starts free, with mock-user id and the given offers', async () => {
    const s = new MockBillingService({ offers: OFFERS });
    await s.init();
    expect(await s.isPlus()).toBe(false);
    expect(await s.getAppUserId()).toBe(MOCK_APP_USER_ID);
    expect(MOCK_APP_USER_ID).toBe('mock-user');
    expect(await s.getOffers()).toEqual(OFFERS);
  });

  it('purchase grants plus and notifies listeners once', async () => {
    const s = new MockBillingService();
    const seen: boolean[] = [];
    const off = s.onEntitlementChange((v) => seen.push(v));
    expect(await s.purchase('passlane_plus_annual')).toEqual({ status: 'purchased' });
    expect(await s.isPlus()).toBe(true);
    await s.purchase('passlane_plus_annual');
    expect(seen).toEqual([true]);
    off();
    s.simulateEntitlementChange(false);
    expect(seen).toEqual([true]);
    expect(s.calls.purchase).toEqual(['passlane_plus_annual', 'passlane_plus_annual']);
  });

  it('defaults to DEFAULT_OFFERS', async () => {
    expect(await new MockBillingService().getOffers()).toEqual(DEFAULT_OFFERS);
  });

  it('can start as plus', async () => {
    expect(await new MockBillingService({ startAsPlus: true }).isPlus()).toBe(true);
  });

  it('simulates cancel without granting plus', async () => {
    const s = new MockBillingService({ purchaseOutcome: 'cancel' });
    expect(await s.purchase('passlane_plus_monthly')).toEqual({ status: 'cancelled' });
    expect(await s.isPlus()).toBe(false);
  });

  it('simulates an error without granting plus', async () => {
    const s = new MockBillingService({ purchaseOutcome: 'error' });
    const r = await s.purchase('passlane_plus_monthly');
    expect(r.status).toBe('error');
    expect(r.status === 'error' && r.message.length).toBeGreaterThan(0);
    expect(await s.isPlus()).toBe(false);
  });

  it('restore returns false with nothing to restore, true when configured', async () => {
    expect(await new MockBillingService().restore()).toBe(false);
    const s = new MockBillingService({ restoreFindsPlus: true });
    expect(await s.restore()).toBe(true);
    expect(await s.isPlus()).toBe(true);
  });

  it('honours artificial latency', async () => {
    jest.useFakeTimers();
    try {
      const s = new MockBillingService({ delayMs: 500 });
      let done = false;
      const p = s.isPlus().then(() => { done = true; });
      await Promise.resolve();
      expect(done).toBe(false);
      jest.advanceTimersByTime(500);
      await p;
      expect(done).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('UnavailableBillingService', () => {
  it('never grants plus and purchases fail', async () => {
    const s = new UnavailableBillingService();
    await s.init();
    expect(await s.isPlus()).toBe(false);
    expect(await s.getOffers()).toEqual([]);
    const r = await s.purchase('passlane_plus_annual');
    expect(r.status).toBe('error');
    expect(await s.isPlus()).toBe(false);
    expect(await s.restore()).toBe(false);
    expect(await s.getAppUserId()).toBe('');
  });

  it('is reported as unable to purchase; the mock is able', () => {
    expect(canPurchase(new UnavailableBillingService())).toBe(false);
    expect(canPurchase(new MockBillingService())).toBe(true);
  });
});
