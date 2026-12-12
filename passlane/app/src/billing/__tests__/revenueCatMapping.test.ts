import {
  findPackage, isPlusFromCustomerInfo, offerFromProduct, offersFromOfferings, periodToDays,
  planForProductId, purchaseErrorToResult, trialDaysOf, type RcStoreProduct,
} from '../revenueCatMapping';

const annual = (over: Partial<RcStoreProduct> = {}): RcStoreProduct => ({
  identifier: 'passlane_plus_annual:annual-base',
  price: 39.99, priceString: '$39.99', currencyCode: 'USD',
  defaultOption: { freePhase: { billingPeriod: { unit: 'DAY', value: 7, iso8601: 'P7D' }, price: { amountMicros: 0 } } },
  subscriptionOptions: null,
  ...over,
});
const monthly = (over: Partial<RcStoreProduct> = {}): RcStoreProduct => ({
  identifier: 'passlane_plus_monthly:monthly-base',
  price: 7.99, priceString: '$7.99', currencyCode: 'USD',
  defaultOption: { freePhase: null }, subscriptionOptions: [{ freePhase: null }],
  ...over,
});

describe('planForProductId', () => {
  it('matches plain and basePlan-suffixed ids', () => {
    expect(planForProductId('passlane_plus_annual')).toBe('annual');
    expect(planForProductId('passlane_plus_annual:p1y')).toBe('annual');
    expect(planForProductId('passlane_plus_monthly:p1m')).toBe('monthly');
    expect(planForProductId('passlane_plus_weekly')).toBeNull();
    expect(planForProductId('passlane_plus_annual_old')).toBeNull();
  });
});

describe('trial length', () => {
  it('reads the free phase of the default option', () => {
    expect(trialDaysOf(annual())).toBe(7);
  });
  it('converts weeks and months', () => {
    expect(periodToDays({ unit: 'WEEK', value: 1 })).toBe(7);
    expect(periodToDays({ unit: 'MONTH', value: 1 })).toBe(30);
    expect(periodToDays({ unit: 'UNKNOWN', value: 3 })).toBe(0);
  });
  it('falls back to any subscription option free phase', () => {
    const p = annual({ defaultOption: { freePhase: null }, subscriptionOptions: [{ freePhase: null }, { freePhase: { billingPeriod: { unit: 'WEEK', value: 2 }, price: { amountMicros: 0 } } }] });
    expect(trialDaysOf(p)).toBe(14);
  });
  it('uses a zero-price intro price, ignores a paid one', () => {
    expect(trialDaysOf(annual({ defaultOption: null, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3 } }))).toBe(3);
    expect(trialDaysOf(annual({ defaultOption: null, introPrice: { price: 0.99, periodUnit: 'MONTH', periodNumberOfUnits: 1 } }))).toBe(0);
  });
  it('is 0 for monthly without a free phase', () => {
    expect(trialDaysOf(monthly())).toBe(0);
  });
});

describe('offers', () => {
  it('maps a product to a PlanOffer keeping the store id', () => {
    expect(offerFromProduct(annual())).toEqual({
      plan: 'annual', productId: 'passlane_plus_annual:annual-base', price: 39.99,
      currencyCode: 'USD', priceString: '$39.99', trialDays: 7,
    });
    expect(offerFromProduct({ ...monthly(), identifier: 'other' })).toBeNull();
  });

  it('orders annual first, dedupes, ignores unknown products', () => {
    const offers = offersFromOfferings({
      current: { availablePackages: [{ product: monthly() }, { product: { ...monthly(), identifier: 'x' } }, { product: annual() }, { product: annual({ price: 1 }) }] },
    });
    expect(offers.map((o) => o.plan)).toEqual(['annual', 'monthly']);
    expect(offers[0].price).toBe(39.99);
    expect(offers[1].trialDays).toBe(0);
  });

  it('falls back to other offerings when current is missing, empty when nothing', () => {
    expect(offersFromOfferings({ current: null, all: { a: { availablePackages: [{ product: monthly() }] } } }).map((o) => o.plan)).toEqual(['monthly']);
    expect(offersFromOfferings({ current: null, all: {} })).toEqual([]);
    expect(offersFromOfferings(null)).toEqual([]);
  });

  it('finds the package by exact id or by prefix', () => {
    const a = { product: annual() };
    const m = { product: monthly() };
    const offerings = { current: { availablePackages: [a, m] } };
    expect(findPackage(offerings, 'passlane_plus_annual:annual-base')).toBe(a);
    expect(findPackage(offerings, 'passlane_plus_monthly')).toBe(m);
    expect(findPackage(offerings, 'nope')).toBeNull();
    expect(findPackage(null, 'passlane_plus_monthly')).toBeNull();
  });
});

describe('entitlement', () => {
  it('is plus only when the plus entitlement is active', () => {
    expect(isPlusFromCustomerInfo({ entitlements: { active: { plus: { isActive: true } } } })).toBe(true);
    expect(isPlusFromCustomerInfo({ entitlements: { active: {} } })).toBe(false);
    expect(isPlusFromCustomerInfo({ entitlements: { active: { pro: { isActive: true } } } })).toBe(false);
    expect(isPlusFromCustomerInfo(null)).toBe(false);
  });
});

describe('purchase errors', () => {
  it('maps user cancellation to cancelled', () => {
    expect(purchaseErrorToResult({ code: '1', message: 'Purchase was cancelled.' })).toEqual({ status: 'cancelled' });
    expect(purchaseErrorToResult({ code: 1 })).toEqual({ status: 'cancelled' });
    expect(purchaseErrorToResult({ userCancelled: true, code: '2' })).toEqual({ status: 'cancelled' });
  });
  it('maps other failures to error with a message', () => {
    expect(purchaseErrorToResult({ code: '2', message: 'Store problem' })).toEqual({ status: 'error', message: 'Store problem' });
    const r = purchaseErrorToResult(undefined);
    expect(r.status).toBe('error');
  });
});
