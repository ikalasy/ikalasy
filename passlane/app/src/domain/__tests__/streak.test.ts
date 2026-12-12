import type { StreakState } from '../types';
import { addDays } from '../dates';
import { initialStreak, recordActivity, viewStreak } from '../streak';

function run(days: string[], from: StreakState = initialStreak()): StreakState {
  return days.reduce((s, d) => recordActivity(s, d), from);
}

describe('initialStreak', () => {
  it('starts empty', () => {
    expect(initialStreak()).toEqual({ current: 0, longest: 0, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [] });
  });
});

describe('recordActivity', () => {
  it('starts at 1 and counts consecutive days', () => {
    const s = run(['2026-12-07', '2026-12-08', '2026-12-09']);
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
    expect(s.lastActiveDay).toBe('2026-12-09');
    expect(s.frozenDays).toEqual([]);
  });
  it('is unchanged on the same day', () => {
    const s = run(['2026-12-07']);
    expect(recordActivity(s, '2026-12-07')).toBe(s);
  });
  it('ignores a clock that moved backwards', () => {
    const s = run(['2026-12-07', '2026-12-08']);
    expect(recordActivity(s, '2026-12-01')).toBe(s);
  });
  it('spends the weekly freeze on a single missed day', () => {
    const s = run(['2026-12-07', '2026-12-08', '2026-12-10']); // missed Wed 12-09
    expect(s.current).toBe(3);
    expect(s.frozenDays).toEqual(['2026-12-09']);
    expect(s.lastFreezeWeek).toBe('2026-12-07');
  });
  it('allows only one freeze per week', () => {
    const s = run(['2026-12-07', '2026-12-09', '2026-12-11']); // missed Tue and Thu, same week
    expect(s.current).toBe(1);
    expect(s.frozenDays).toEqual(['2026-12-08']);
    expect(s.longest).toBe(2);
  });
  it('gives a new freeze in the next week', () => {
    const s = run(['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-15']);
    // missed 12-08 (week of 12-07) and 12-14 (Monday, week of 12-14)
    expect(s.current).toBe(7);
    expect(s.frozenDays).toEqual(['2026-12-08', '2026-12-14']);
    expect(s.lastFreezeWeek).toBe('2026-12-14');
  });
  it('charges the freeze to the week of the missed day (Sunday missed)', () => {
    // Freeze of week 12-07 already used on 12-08; Sunday 12-13 missed -> same week -> reset.
    const used = run(['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14']);
    expect(used.current).toBe(1);
    // Freeze of week 11-30 used; Sunday 12-06 missed belongs to week 11-30 -> reset even though Monday 12-07 is a new week.
    const s2 = run(['2026-11-30', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07']);
    expect(s2.current).toBe(1);
    // Monday missed after a week where the freeze was used: Monday's week is fresh -> continues.
    const s3 = run(['2026-11-30', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-08']);
    expect(s3.current).toBe(7);
    expect(s3.frozenDays).toEqual(['2026-12-01', '2026-12-07']);
  });
  it('always resets after two or more missed days', () => {
    expect(run(['2026-12-07', '2026-12-08', '2026-12-11']).current).toBe(1);
    expect(run(['2026-12-07', '2026-12-08', '2026-12-30']).current).toBe(1);
    expect(run(['2026-12-07', '2026-12-08', '2026-12-11']).frozenDays).toEqual([]);
  });
  it('never decreases longest', () => {
    const s = run(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-10', '2026-12-11']);
    expect(s.current).toBe(2);
    expect(s.longest).toBe(4);
  });
  it('handles month and year boundaries', () => {
    const s = run(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(s.current).toBe(4);
    const frozen = run(['2026-12-30', '2027-01-01']); // missed Thu 12-31, week of 12-28
    expect(frozen.current).toBe(2);
    expect(frozen.frozenDays).toEqual(['2026-12-31']);
    expect(frozen.lastFreezeWeek).toBe('2026-12-28');
    expect(run(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02']).current).toBe(4);
  });
  it('handles DST transition days', () => {
    expect(run(['2026-03-07', '2026-03-08', '2026-03-09']).current).toBe(3);
    expect(run(['2026-10-31', '2026-11-01', '2026-11-02']).current).toBe(3);
    const frozen = run(['2026-03-07', '2026-03-09']); // missed Sunday 03-08 (DST start)
    expect(frozen.current).toBe(2);
    expect(frozen.frozenDays).toEqual(['2026-03-08']);
    expect(frozen.lastFreezeWeek).toBe('2026-03-02');
  });
  it('a 60-day daily run reaches 60', () => {
    const days = Array.from({ length: 60 }, (_, i) => addDays('2026-11-15', i));
    expect(run(days).current).toBe(60);
  });
  it('does not mutate its input', () => {
    const s = run(['2026-12-07', '2026-12-08']);
    const snap = JSON.parse(JSON.stringify(s));
    recordActivity(s, '2026-12-10');
    expect(s).toEqual(snap);
  });
});

describe('viewStreak', () => {
  const s = run(['2026-12-07', '2026-12-08', '2026-12-09']); // Mon-Wed, freeze unused

  it('shows an empty streak for a new user', () => {
    expect(viewStreak(initialStreak(), '2026-12-12')).toEqual({
      current: 0, longest: 0, activeToday: false, freezeCoveringGap: false, freezeAvailable: true,
    });
  });
  it('is active on the day of activity', () => {
    expect(viewStreak(s, '2026-12-09')).toEqual({ current: 3, longest: 3, activeToday: true, freezeCoveringGap: false, freezeAvailable: true });
  });
  it('is alive but not active the next day', () => {
    expect(viewStreak(s, '2026-12-10')).toMatchObject({ current: 3, activeToday: false, freezeCoveringGap: false });
  });
  it('is kept alive by the freeze after a single missed day', () => {
    const v = viewStreak(s, '2026-12-11');
    expect(v).toEqual({ current: 3, longest: 3, activeToday: false, freezeCoveringGap: true, freezeAvailable: false });
  });
  it('agrees with recordActivity after the freeze', () => {
    expect(recordActivity(s, '2026-12-11').current).toBe(viewStreak(s, '2026-12-11').current + 1);
  });
  it('shows 0 once the streak is truly broken', () => {
    expect(viewStreak(s, '2026-12-12').current).toBe(0);
    expect(viewStreak(s, '2026-12-12').freezeCoveringGap).toBe(false);
    expect(viewStreak(s, '2026-12-12').longest).toBe(3);
  });
  it('shows 0 after a missed day when the freeze of that week is used', () => {
    const used = run(['2026-12-07', '2026-12-09']);
    expect(used.lastFreezeWeek).toBe('2026-12-07');
    const v = viewStreak(used, '2026-12-11');
    expect(v.current).toBe(0);
    expect(v.freezeCoveringGap).toBe(false);
    expect(v.freezeAvailable).toBe(false);
  });
  it('reports the freeze available again in a new week', () => {
    const used = run(['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(viewStreak(used, '2026-12-13').freezeAvailable).toBe(false);
    expect(viewStreak(used, '2026-12-14').freezeAvailable).toBe(true);
  });
  it('covering a missed Sunday from Monday keeps the new week freeze available', () => {
    const sat = run(['2026-12-11', '2026-12-12']); // Fri, Sat; Sunday 12-13 missed
    const v = viewStreak(sat, '2026-12-14');
    expect(v).toMatchObject({ current: 2, freezeCoveringGap: true, freezeAvailable: true });
  });
});
