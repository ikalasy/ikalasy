import { addDays, dayDiff, toDayKey, weekKey } from '../dates';

describe('toDayKey', () => {
  it('formats local dates with zero padding', () => {
    expect(toDayKey(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05');
    expect(toDayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(toDayKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });
  it('uses local time around DST changes (US 2026: Mar 8, Nov 1)', () => {
    expect(toDayKey(new Date(2026, 2, 8, 0, 30))).toBe('2026-03-08');
    expect(toDayKey(new Date(2026, 2, 8, 23, 30))).toBe('2026-03-08');
    expect(toDayKey(new Date(2026, 10, 1, 23, 30))).toBe('2026-11-01');
  });
});

describe('addDays', () => {
  it.each([
    ['2026-01-31', 1, '2026-02-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2026-03-07', 1, '2026-03-08'],
    ['2026-03-08', 1, '2026-03-09'],
    ['2026-10-31', 2, '2026-11-02'],
    ['2026-06-15', 0, '2026-06-15'],
    ['2026-06-15', 30, '2026-07-15'],
    ['2026-01-01', 365, '2027-01-01'],
  ])('%s + %d = %s', (day, n, expected) => {
    expect(addDays(day, n)).toBe(expected);
  });
  it('rejects invalid keys', () => {
    expect(() => addDays('2026/01/01', 1)).toThrow();
  });
});

describe('dayDiff', () => {
  it.each([
    ['2026-01-01', '2026-01-01', 0],
    ['2026-01-01', '2026-01-02', 1],
    ['2026-01-02', '2026-01-01', -1],
    ['2026-03-07', '2026-03-09', 2],
    ['2026-10-31', '2026-11-02', 2],
    ['2026-12-31', '2027-01-01', 1],
    ['2028-02-01', '2028-03-01', 29],
    ['2026-01-01', '2027-01-01', 365],
  ])('%s -> %s = %d', (a, b, expected) => {
    expect(dayDiff(a, b)).toBe(expected);
  });
  it('is consistent with addDays', () => {
    for (let n = -40; n <= 400; n += 7) expect(dayDiff('2026-02-20', addDays('2026-02-20', n))).toBe(n);
  });
});

describe('weekKey', () => {
  it.each([
    ['2026-12-07', '2026-12-07'], // Monday
    ['2026-12-12', '2026-12-07'], // Saturday
    ['2026-12-13', '2026-12-07'], // Sunday belongs to the week that started Monday
    ['2026-12-14', '2026-12-14'],
    ['2027-01-01', '2026-12-28'], // Friday, week spans the year boundary
    ['2026-03-01', '2026-02-23'], // Sunday, week spans the month boundary
    ['2026-03-08', '2026-03-02'], // DST start Sunday
    ['2026-11-01', '2026-10-26'], // DST end Sunday
  ])('weekKey(%s) = %s', (day, expected) => {
    expect(weekKey(day)).toBe(expected);
  });
});
