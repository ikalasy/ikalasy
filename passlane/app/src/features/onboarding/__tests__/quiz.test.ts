import type { PlanOffer } from '../../../domain/types';
import {
  buildProfile, canContinue, daysToTestLine, DEFAULT_GOAL, GOAL_OPTIONS, goalLine, INITIAL_ANSWERS,
  initialPlan, offerFor, paywallExit, resolveTestDate, toggleEndorsement, FREE_TIER_LINE,
} from '../quiz';

// minimal local addDays so these tests do not depend on another worker's module
const addDays = (d: string, n: number) => {
  const [y, m, day] = d.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + n));
  return dt.toISOString().slice(0, 10);
};

describe('toggleEndorsement', () => {
  it('adds and removes in canonical order', () => {
    expect(toggleEndorsement(['T'], 'H').next).toEqual(['H', 'T']);
    expect(toggleEndorsement(['H', 'T'], 'H').next).toEqual(['T']);
  });
  it('selecting S auto-selects P and says so', () => {
    expect(toggleEndorsement([], 'S')).toEqual({ next: ['P', 'S'], autoAddedP: true, blocked: false });
    expect(toggleEndorsement(['P'], 'S')).toEqual({ next: ['P', 'S'], autoAddedP: false, blocked: false });
  });
  it('P cannot be removed while S is selected; removing S keeps P', () => {
    expect(toggleEndorsement(['P', 'S'], 'P')).toEqual({ next: ['P', 'S'], autoAddedP: false, blocked: true });
    expect(toggleEndorsement(['P', 'S'], 'S').next).toEqual(['P']);
  });
});

describe('dates and profile', () => {
  it('resolves quick picks via addDays', () => {
    expect(resolveTestDate('none', '2026-12-12', addDays)).toBeNull();
    expect(resolveTestDate('1w', '2026-12-12', addDays)).toBe('2026-12-19');
    expect(resolveTestDate('2w', '2026-12-12', addDays)).toBe('2026-12-26');
    expect(resolveTestDate('1m', '2026-12-12', addDays)).toBe('2027-01-11');
    expect(resolveTestDate('2m', '2026-12-12', addDays)).toBe('2027-02-10');
  });
  it('gates Continue per step', () => {
    expect(canContinue(0, INITIAL_ANSWERS)).toBe(false);
    expect(canContinue(0, { ...INITIAL_ANSWERS, licenceClass: 'B' })).toBe(true);
    expect(canContinue(1, INITIAL_ANSWERS)).toBe(true);
    expect(canContinue(2, INITIAL_ANSWERS)).toBe(false);
    expect(canContinue(2, { ...INITIAL_ANSWERS, date: 'none' })).toBe(true);
    expect(canContinue(3, INITIAL_ANSWERS)).toBe(true);
  });
  it('defaults the goal to 10 with an honest estimate', () => {
    expect(DEFAULT_GOAL).toBe(10);
    expect(INITIAL_ANSWERS.dailyGoal).toBe(10);
    expect(GOAL_OPTIONS.find((g) => g.goal === 10)?.description).toBe('About 3 minutes');
    expect(GOAL_OPTIONS.map((g) => g.goal)).toEqual([5, 10, 20]);
  });
  it('builds the profile', () => {
    expect(buildProfile({ licenceClass: 'A', endorsements: ['H'], date: '1w', dailyGoal: 20 }, '2026-12-12', addDays))
      .toEqual({ licenceClass: 'A', endorsements: ['H'], testDate: '2026-12-19', dailyGoal: 20 });
    expect(buildProfile({ licenceClass: 'C', endorsements: [], date: 'none', dailyGoal: 10 }, '2026-12-12', addDays).testDate).toBeNull();
    expect(() => buildProfile(INITIAL_ANSWERS, '2026-12-12', addDays)).toThrow();
  });
});

describe('copy', () => {
  it('describes the test date honestly', () => {
    expect(daysToTestLine(null)).toMatch(/No test date/);
    expect(daysToTestLine(0)).toBe('Your test is today.');
    expect(daysToTestLine(1)).toBe('Your test is tomorrow.');
    expect(daysToTestLine(14)).toBe('Your test is in 14 days.');
    expect(daysToTestLine(-2)).toMatch(/passed/);
    expect(goalLine(10)).toBe('10 questions a day (about 3 minutes).');
  });
  it('states the free tier and makes no guarantee', () => {
    expect(FREE_TIER_LINE).toMatch(/General Knowledge pack/);
    expect(FREE_TIER_LINE).toMatch(/30 study questions a day/);
    expect(FREE_TIER_LINE).toMatch(/10 practice tests/);
    expect(FREE_TIER_LINE).toMatch(/with ads/);
    expect(FREE_TIER_LINE.toLowerCase()).not.toMatch(/guarantee/);
  });
});

describe('paywall helpers', () => {
  const annual: PlanOffer = { plan: 'annual', productId: 'a', price: 39.99, currencyCode: 'USD', priceString: '$39.99', trialDays: 7 };
  const monthly: PlanOffer = { plan: 'monthly', productId: 'm', price: 7.99, currencyCode: 'USD', priceString: '$7.99', trialDays: 0 };
  it('pre-selects annual', () => {
    expect(initialPlan([monthly, annual])).toBe('annual');
    expect(initialPlan([monthly])).toBe('monthly');
    expect(initialPlan([])).toBeNull();
    // the one-time unlock is never the pre-selected Pro plan
    const unlock: PlanOffer = { plan: 'unlock', productId: 'u', price: 4.99, currencyCode: 'USD', priceString: '$4.99', trialDays: 0 };
    expect(initialPlan([unlock, monthly, annual])).toBe('annual');
    expect(initialPlan([unlock, monthly])).toBe('monthly');
    expect(initialPlan([unlock])).toBeNull();
    expect(offerFor([monthly, annual], 'monthly')).toBe(monthly);
  });
  it('exits to tabs only from onboarding', () => {
    expect(paywallExit('onboarding')).toBe('tabs');
    expect(paywallExit(['onboarding'])).toBe('tabs');
    expect(paywallExit('aiExplain')).toBe('back');
    expect(paywallExit(undefined)).toBe('back');
  });
});
