import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { Root } from 'test-renderer';
import { BillingProvider, useBilling, type BillingContext } from '../index';
import { MockBillingService } from '../MockBillingService';
import { UnavailableBillingService } from '../UnavailableBillingService';
import type { PlanOffer } from '../../domain/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; });

async function mount(service: MockBillingService | UnavailableBillingService) {
  const ref: { current: BillingContext | null } = { current: null };
  function Probe() { ref.current = useBilling(); return null; }
  root = createRoot();
  await act(async () => { root!.render(<BillingProvider service={service}><Probe /></BillingProvider>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return () => ref.current as BillingContext;
}

describe('BillingProvider', () => {
  it('exposes tier, isPro and hasUnlock; Full Unlock then Pro', async () => {
    const b = await mount(new MockBillingService());
    expect(b().ready).toBe(true);
    expect([b().tier, b().isPro, b().hasUnlock]).toEqual(['free', false, false]);
    await act(async () => { await b().purchase('passlane_full_unlock'); });
    expect([b().tier, b().isPro, b().hasUnlock]).toEqual(['unlock', false, true]);
    await act(async () => { await b().purchase('passlane_pro_annual'); });
    expect([b().tier, b().isPro, b().hasUnlock]).toEqual(['pro', true, true]);
  });

  it('restore brings back the one-time unlock', async () => {
    const b = await mount(new MockBillingService({ restoreFinds: 'unlock' }));
    let restored = '';
    await act(async () => { restored = await b().restore(); });
    expect(restored).toBe('unlock');
    expect(b().tier).toBe('unlock');
  });

  it('follows store entitlement changes (e.g. Pro expiring back to unlock)', async () => {
    const s = new MockBillingService({ startTier: 'pro' });
    const b = await mount(s);
    expect(b().tier).toBe('pro');
    act(() => s.simulateEntitlementChange('unlock'));
    expect(b().tier).toBe('unlock');
  });

  it('fills in a plan the store did not return, so both columns of the paywall render', async () => {
    const only: PlanOffer[] = [{ plan: 'annual', productId: 'passlane_pro_annual', price: 49.99, currencyCode: 'USD', priceString: '$49.99', trialDays: 7 }];
    const b = await mount(new MockBillingService({ offers: only }));
    expect(b().offers.map((o) => o.plan)).toEqual(['annual', 'monthly', 'unlock']);
    expect(b().offers[0].price).toBe(49.99);
  });

  it('a build without a store key is always free and cannot purchase', async () => {
    const b = await mount(new UnavailableBillingService());
    expect(b().tier).toBe('free');
    expect(b().purchasesAvailable).toBe(false);
    await act(async () => { await b().purchase('passlane_full_unlock'); });
    expect(b().tier).toBe('free');
  });
});
