import { chooseBillingKind } from '../createBillingService';

describe('chooseBillingKind', () => {
  const cases: [string, boolean, boolean, string][] = [
    // platform, isDev, hasKey, expected
    ['android', false, true, 'revenuecat'],
    ['android', true, true, 'revenuecat'],
    ['android', true, false, 'mock'],
    ['android', false, false, 'unavailable'], // release build without key must never use the mock
    ['web', false, false, 'mock'],
    ['web', true, false, 'mock'],
    ['web', false, true, 'mock'],
    ['ios', true, false, 'mock'],
    ['ios', false, false, 'unavailable'],
    ['ios', false, true, 'unavailable'],
  ];
  it.each(cases)('%s dev=%s key=%s -> %s', (platform, isDev, hasKey, expected) => {
    expect(chooseBillingKind({ platform, isDev, hasKey })).toBe(expected);
  });
});
