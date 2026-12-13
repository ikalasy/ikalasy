import type { PlanOffer } from '../types';
import {
  comparisonRows, DEFAULT_OFFERS, DEFAULT_PLAN, ENTITLEMENTS, formatMoney, freeIncludes, isProPlan, ONE_TIME_LABEL, paywallContext,
  perMonthEquivalent, planCta, planDisclosure, proBenefits, PRO_PLANS, PRODUCT_IDS, tierName, unlockBenefits, unlockExcludes,
} from '../pricing';
import { buildShareMessage } from '../share';
import { reminderCopy } from '../reminder';
import { bandLabel } from '../readiness';

const annual = DEFAULT_OFFERS.find((o) => o.plan === 'annual') as PlanOffer;
const monthly = DEFAULT_OFFERS.find((o) => o.plan === 'monthly') as PlanOffer;
const unlock = DEFAULT_OFFERS.find((o) => o.plan === 'unlock') as PlanOffer;

describe('constants', () => {
  it('match the billing contract', () => {
    expect(ENTITLEMENTS).toEqual({ pro: 'pro', unlock: 'unlock' });
    expect(PRODUCT_IDS).toEqual({ annual: 'passlane_pro_annual', monthly: 'passlane_pro_monthly', unlock: 'passlane_full_unlock' });
    expect(DEFAULT_PLAN).toBe('annual');
    expect(PRO_PLANS).toEqual(['annual', 'monthly']);
    expect(DEFAULT_OFFERS).toEqual([
      { plan: 'annual', productId: 'passlane_pro_annual', price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 },
      { plan: 'monthly', productId: 'passlane_pro_monthly', price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 },
      { plan: 'unlock', productId: 'passlane_full_unlock', price: 4.99, currencyCode: 'USD', priceString: '$4.99', trialDays: 0 },
    ]);
    expect(isProPlan('annual') && isProPlan('monthly')).toBe(true);
    expect(isProPlan('unlock')).toBe(false);
  });
  it('has no weekly plan and nothing called Plus', () => {
    expect(DEFAULT_OFFERS.map((o) => o.plan)).toEqual(['annual', 'monthly', 'unlock']);
    expect(Object.keys(PRODUCT_IDS).join()).not.toMatch(/week/i);
    expect(Object.values(PRODUCT_IDS).join()).not.toMatch(/plus|week/i);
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

describe('one-time unlock disclosure', () => {
  it('is labelled one-time purchase, not a subscription, and never mentions renewal as a subscription would', () => {
    const text = planDisclosure(unlock);
    expect(ONE_TIME_LABEL).toBe('One-time purchase, not a subscription.');
    expect(text).toBe('$4.99 once. One-time purchase, not a subscription. It never renews and is restored with Restore purchases.');
    expect(text).not.toMatch(/per (year|month)|Renews every|trial/i);
  });
  it('ignores a trial on the one-time product', () => {
    expect(planCta({ ...unlock, trialDays: 7 })).toBe('Buy Full Unlock for $4.99');
  });
});

describe('planCta', () => {
  it('uses exact labels', () => {
    expect(planCta(annual)).toBe('Start 7-day free trial');
    expect(planCta(monthly)).toBe('Subscribe for $7.99/month');
    expect(planCta({ ...annual, trialDays: 0 })).toBe('Subscribe for $39.99/year');
    expect(planCta(unlock)).toBe('Buy Full Unlock for $4.99');
  });
});

describe('what each tier includes', () => {
  it('Full Unlock: packs, unlimited tests, exam simulator, missed review; says the cap and ads stay', () => {
    const all = unlockBenefits().join(' ');
    expect(all).toMatch(/eight/i);
    expect(all).toMatch(/Unlimited .*practice tests/i);
    expect(all).toMatch(/exam simulator/i);
    expect(all).toMatch(/missed/i);
    expect(all).not.toMatch(/explain|no ads|no daily/i);
    const ex = unlockExcludes().join(' ');
    expect(ex).toMatch(/Daily limit of 30/);
    expect(ex).toMatch(/Ads are still shown/);
    expect(ex).toMatch(/No AI/);
  });
  it('Pro: everything in Full Unlock plus no cap, no ads, AI explain', () => {
    const all = proBenefits().join(' ');
    expect(all).toMatch(/Everything in Full Unlock/);
    expect(all).toMatch(/No daily study limit/);
    expect(all).toMatch(/No ads/);
    expect(all).toMatch(/explain this differently/);
  });
  it('Free: GK, 30 a day, 10 tests, ads', () => {
    expect(freeIncludes()).toEqual(['General Knowledge pack', '30 study questions a day', '10 practice tests in total', 'Ads shown']);
  });
  it('comparison rows put Free, Full Unlock and Pro side by side consistently with the gating rules', () => {
    const rows = Object.fromEntries(comparisonRows().map(([f, ...v]) => [f, v]));
    expect(rows['Practice tests']).toEqual(['10 total', 'Unlimited', 'Unlimited']);
    expect(rows['Study questions a day']).toEqual(['30', '30', 'No limit']);
    expect(rows.Ads).toEqual(['Yes', 'Yes', 'No ads']);
    expect(rows['AI explain differently']).toEqual(['No', 'No', 'Yes']);
    expect(rows['Exam simulator']).toEqual(['No', 'Yes', 'Yes']);
    expect(rows['Missed-question review']).toEqual(['No', 'Yes', 'Yes']);
  });
  it('names the tiers', () => {
    expect([tierName('free'), tierName('unlock'), tierName('pro')]).toEqual(['Free', 'Full Unlock', 'PassLane Pro']);
  });
});

describe('paywallContext', () => {
  it.each(['lockedPack', 'topicPractice', 'practiceTest', 'examSimulator', 'missedReview'])('%s: says Full Unlock is enough', (from) => {
    const c = paywallContext(from);
    expect(c.needs).toBe('unlock');
    expect(c.message).toMatch(/Full Unlock is enough/);
  });
  it.each(['aiExplain', 'dailyCap', 'removeAds'])('%s: says only Pro helps and Full Unlock does not', (from) => {
    const c = paywallContext(from);
    expect(c.needs).toBe('pro');
    expect(`${c.title} ${c.message}`).toMatch(/Only (PassLane )?Pro/);
    expect(c.message).toMatch(/Full Unlock (does not|both)|Free and Full Unlock both/);
  });
  it.each([undefined, null, 'onboarding', 'settings', 'nonsense'])('%p: neutral', (from) => {
    expect(paywallContext(from).needs).toBeNull();
  });
  it('never implies the one-time price is credited toward Pro', () => {
    for (const from of ['lockedPack', 'aiExplain', 'dailyCap', 'removeAds', 'settings']) {
      const c = paywallContext(from);
      expect(`${c.title} ${c.message}`).not.toMatch(/credit|upgrade price|discount/i);
    }
  });
});

describe('honesty: no guarantee language anywhere in user copy', () => {
  it('pricing, share, reminder and readiness copy never says guarantee', () => {
    const texts: string[] = [
      ...DEFAULT_OFFERS.flatMap((o) => [planDisclosure(o), planCta(o), perMonthEquivalent(o)]),
      ...unlockBenefits(), ...unlockExcludes(), ...proBenefits(), ...freeIncludes(),
      ...['lockedPack', 'practiceTest', 'aiExplain', 'dailyCap', 'removeAds', 'settings'].flatMap((f) => Object.values(paywallContext(f)).map(String)),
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
