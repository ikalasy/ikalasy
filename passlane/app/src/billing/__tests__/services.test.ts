import type { PlanOffer } from '../../domain/types';
import { MockBillingService, MOCK_APP_USER_ID } from '../MockBillingService';
import { UnavailableBillingService } from '../UnavailableBillingService';
import { canPurchase } from '../createBillingService';
import { DEFAULT_OFFERS } from '../../domain/pricing';

const OFFERS: PlanOffer[] = [
  { plan: 'annual', productId: 'passlane_pro_annual', price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
  { plan: 'monthly', productId: 'passlane_pro_monthly', price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
  { plan: 'unlock', productId: 'passlane_full_unlock', price: 4.99, currencyCode: 'USD', priceString: '$4.99', trialDays: 0 },
];

describe('MockBillingService', () => {
  it('starts free, with mock-user id and the given offers', async () => {
    const s = new MockBillingService({ offers: OFFERS });
    await s.init();
    expect(await s.getTier()).toBe('free');
    expect(await s.getAppUserId()).toBe(MOCK_APP_USER_ID);
    expect(MOCK_APP_USER_ID).toBe('mock-user');
    expect(await s.getOffers()).toEqual(OFFERS);
  });

  it('buying a Pro plan grants pro and notifies listeners once', async () => {
    const s = new MockBillingService();
    const seen: string[] = [];
    const off = s.onEntitlementChange((v) => seen.push(v));
    expect(await s.purchase('passlane_pro_annual')).toEqual({ status: 'purchased' });
    expect(await s.getTier()).toBe('pro');
    await s.purchase('passlane_pro_annual');
    expect(seen).toEqual(['pro']);
    off();
    s.simulateEntitlementChange('free');
    expect(seen).toEqual(['pro']);
    expect(s.calls.purchase).toEqual(['passlane_pro_annual', 'passlane_pro_annual']);
  });

  it('buying Full Unlock grants unlock; Pro later upgrades; unlock never downgrades Pro', async () => {
    const s = new MockBillingService();
    expect(await s.purchase('passlane_full_unlock')).toEqual({ status: 'purchased' });
    expect(await s.getTier()).toBe('unlock');
    await s.purchase('passlane_pro_monthly');
    expect(await s.getTier()).toBe('pro');
    await s.purchase('passlane_full_unlock');
    expect(await s.getTier()).toBe('pro');
  });

  it('refuses an unknown product', async () => {
    const r = await new MockBillingService().purchase('passlane_plus_annual');
    expect(r.status).toBe('error');
  });

  it('defaults to DEFAULT_OFFERS', async () => {
    expect(await new MockBillingService().getOffers()).toEqual(DEFAULT_OFFERS);
  });

  it('can start on any tier', async () => {
    expect(await new MockBillingService({ startTier: 'pro' }).getTier()).toBe('pro');
    expect(await new MockBillingService({ startTier: 'unlock' }).getTier()).toBe('unlock');
  });

  it('simulates cancel without granting anything', async () => {
    const s = new MockBillingService({ purchaseOutcome: 'cancel' });
    expect(await s.purchase('passlane_pro_monthly')).toEqual({ status: 'cancelled' });
    expect(await s.getTier()).toBe('free');
  });

  it('simulates an error without granting anything', async () => {
    const s = new MockBillingService({ purchaseOutcome: 'error' });
    const r = await s.purchase('passlane_full_unlock');
    expect(r.status).toBe('error');
    expect(r.status === 'error' && r.message.length).toBeGreaterThan(0);
    expect(await s.getTier()).toBe('free');
  });

  it('restore returns free with nothing to restore, and brings back the one-time unlock or Pro', async () => {
    expect(await new MockBillingService().restore()).toBe('free');
    const u = new MockBillingService({ restoreFinds: 'unlock' });
    expect(await u.restore()).toBe('unlock');
    expect(await u.getTier()).toBe('unlock');
    expect(await new MockBillingService({ restoreFinds: 'pro' }).restore()).toBe('pro');
    expect(await new MockBillingService({ startTier: 'pro', restoreFinds: 'unlock' }).restore()).toBe('pro');
  });

  it('honours artificial latency', async () => {
    jest.useFakeTimers();
    try {
      const s = new MockBillingService({ delayMs: 500 });
      let done = false;
      const p = s.getTier().then(() => { done = true; });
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
  it('is always free and purchases fail', async () => {
    const s = new UnavailableBillingService();
    await s.init();
    expect(await s.getTier()).toBe('free');
    expect(await s.getOffers()).toEqual([]);
    for (const id of ['passlane_pro_annual', 'passlane_full_unlock']) {
      const r = await s.purchase(id);
      expect(r.status).toBe('error');
    }
    expect(await s.getTier()).toBe('free');
    expect(await s.restore()).toBe('free');
    expect(await s.getAppUserId()).toBe('');
  });

  it('is reported as unable to purchase; the mock is able', () => {
    expect(canPurchase(new UnavailableBillingService())).toBe(false);
    expect(canPurchase(new MockBillingService())).toBe(true);
  });
});
