import type { PlanOffer } from '../types';
import {
  DEFAULT_OFFERS, DEFAULT_PLAN, ENTITLEMENT_ID, formatMoney, perMonthEquivalent, planCta, planDisclosure, plusBenefits, PRODUCT_IDS,
} from '../pricing';
import { buildShareMessage } from '../share';
import { reminderCopy } from '../reminder';
import { bandLabel } from '../readiness';

const annual = DEFAULT_OFFERS.find((o) => o.plan === 'annual') as PlanOffer;
const monthly = DEFAULT_OFFERS.find((o) => o.plan === 'monthly') as PlanOffer;

describe('constants', () => {
  it('match the billing contract', () => {
    expect(ENTITLEMENT_ID).toBe('plus');
    expect(PRODUCT_IDS).toEqual({ annual: 'passlane_plus_annual', monthly: 'passlane_plus_monthly' });
    expect(DEFAULT_PLAN).toBe('annual');
    expect(DEFAULT_OFFERS).toEqual([
      { plan: 'annual', productId: 'passlane_plus_annual', price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
      { plan: 'monthly', productId: 'passlane_plus_monthly', price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
    ]);
  });
  it('has no weekly plan', () => {
    expect(DEFAULT_OFFERS.map((o) => o.plan)).toEqual(['annual', 'monthly']);
    expect(Object.keys(PRODUCT_IDS).join()).not.toMatch(/week/i);
  });
});

describe('perMonthEquivalent', () => {
  it('shows $39.99/12 as $3.33 (rounded down)', () => {
    expect(perMonthEquivalent(annual)).toBe('$3.33');
  });
  it('rounds down to the cent', () => {
    expect(perMonthEquivalent({ ...annual, price: 59.99 })).toBe('$4.99');
    expect(perMonthEquivalent({ ...annual, price: 12 })).toBe('$1.00');
  });
  it('formats other currencies', () => {
    expect(perMonthEquivalent({ ...annual, price: 36, currencyCode: 'EUR', priceString: '36,00 EUR' })).toMatch(/3\.00/);
  });
});

describe('formatMoney', () => {
  it('uses Intl currency formatting', () => {
    expect(formatMoney(3.33, 'USD')).toBe('$3.33');
  });
  it('falls back for an invalid currency code', () => {
    expect(formatMoney(3.5, 'not-a-code')).toBe('not-a-code 3.50');
  });
  it('falls back when Intl.NumberFormat is unavailable', () => {
    const original = Intl.NumberFormat;
    (Intl as { NumberFormat: unknown }).NumberFormat = undefined;
    try {
      expect(formatMoney(3.33, 'USD')).toBe('$3.33');
      expect(formatMoney(3.33, 'GBP')).toBe('GBP 3.33');
    } finally {
      (Intl as { NumberFormat: unknown }).NumberFormat = original;
    }
  });
});

describe('planDisclosure', () => {
  it('annual: exact copy with price after trial, renewal period and cancellation', () => {
    const text = planDisclosure(annual);
    expect(text).toBe('7 days free, then $39.99 per year ($3.33/month). Renews every year until you cancel. Cancel anytime in Google Play.');
    expect(text).toContain('then $39.99 per year');
    expect(text).toContain('Renews every year');
    expect(text).toContain('Cancel anytime in Google Play');
  });
  it('monthly: exact copy without trial', () => {
    expect(planDisclosure(monthly)).toBe('$7.99 per month. Renews every month until you cancel. Cancel anytime in Google Play.');
  });
  it('uses the store price string', () => {
    expect(planDisclosure({ ...annual, priceString: 'US$39.99' })).toContain('then US$39.99 per year');
  });
  it('omits the trial phrase for an annual offer without trial', () => {
    expect(planDisclosure({ ...annual, trialDays: 0 })).toBe('$39.99 per year ($3.33/month). Renews every year until you cancel. Cancel anytime in Google Play.');
  });
});

describe('planCta', () => {
  it('uses exact labels', () => {
    expect(planCta(annual)).toBe('Start 7-day free trial');
    expect(planCta(monthly)).toBe('Subscribe for $7.99/month');
    expect(planCta({ ...annual, trialDays: 0 })).toBe('Subscribe for $39.99/year');
  });
});

describe('plusBenefits', () => {
  it('lists what Plus unlocks', () => {
    const b = plusBenefits();
    expect(b.length).toBeGreaterThanOrEqual(4);
    const all = b.join(' ');
    expect(all).toMatch(/practice tests/i);
    expect(all).toMatch(/exam simulator/i);
    expect(all).toMatch(/missed/i);
    expect(all).toMatch(/explain/i);
  });
});

describe('honesty: no guarantee language anywhere in user copy', () => {
  it('pricing, share, reminder and readiness copy never says guarantee', () => {
    const texts: string[] = [
      ...DEFAULT_OFFERS.flatMap((o) => [planDisclosure(o), planCta(o), perMonthEquivalent(o)]),
      ...plusBenefits(),
      buildShareMessage({ correct: 10, total: 10, title: 'General Knowledge', streak: 5, passed: true }),
      buildShareMessage({ correct: 2, total: 10, title: 'General Knowledge', streak: 0, passed: false }),
      buildShareMessage({ correct: 7, total: 10, title: 'Air Brakes', streak: 1 }),
      ...[0, 3].flatMap((dueCount) => Object.values(reminderCopy({ dailyGoal: 10, dueCount }))),
      ...(['notStarted', 'building', 'nearlyReady', 'ready'] as const).map(bandLabel),
    ];
    for (const t of texts) {
      expect(t).not.toMatch(/guarantee/i);
      expect(t).not.toMatch(/\b(sure to pass|100% pass)\b/i);
    }
  });
});
