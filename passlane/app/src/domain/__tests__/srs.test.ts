import type { CardState } from '../types';
import { BOX_INTERVALS, isDue, isMissed, scheduleAnswer } from '../srs';

const T = '2026-12-12';

function card(over: Partial<CardState> = {}): CardState {
  return { box: 3, dueDay: T, lastSeenDay: '2026-12-05', seen: 3, correct: 3, lapses: 0, lastCorrect: true, ...over };
}

describe('scheduleAnswer', () => {
  it('first-ever correct answer goes to box 2, due in 3 days', () => {
    const c = scheduleAnswer(undefined, true, T);
    expect(c).toEqual({ box: 2, dueDay: '2026-12-15', lastSeenDay: T, seen: 1, correct: 1, lapses: 0, lastCorrect: true });
  });
  it('first-ever wrong answer goes to box 1, due tomorrow, one lapse', () => {
    const c = scheduleAnswer(undefined, false, T);
    expect(c).toEqual({ box: 1, dueDay: '2026-12-13', lastSeenDay: T, seen: 1, correct: 0, lapses: 1, lastCorrect: false });
  });
  it('correct review moves up one box with the box interval', () => {
    for (let box = 1; box <= 4; box++) {
      const c = scheduleAnswer(card({ box }), true, T);
      expect(c.box).toBe(box + 1);
      expect(c.dueDay).toBe(new Date(Date.UTC(2026, 11, 12 + BOX_INTERVALS[box + 1])).toISOString().slice(0, 10));
    }
  });
  it('box never goes above 5', () => {
    const c = scheduleAnswer(card({ box: 5 }), true, T);
    expect(c.box).toBe(5);
    expect(c.dueDay).toBe('2027-01-11');
  });
  it('a wrong answer always returns the next day, from any box', () => {
    for (let box = 1; box <= 5; box++) {
      const c = scheduleAnswer(card({ box, lapses: 2 }), false, T);
      expect(c.box).toBe(1);
      expect(c.dueDay).toBe('2026-12-13');
      expect(c.lapses).toBe(3);
      expect(c.lastCorrect).toBe(false);
    }
  });
  it('counts seen and correct', () => {
    const c = scheduleAnswer(card({ seen: 3, correct: 2 }), true, T);
    expect(c.seen).toBe(4);
    expect(c.correct).toBe(3);
    expect(scheduleAnswer(c, false, T).correct).toBe(3);
  });
  it('does not mutate the input card', () => {
    const before = card();
    const snapshot = { ...before };
    scheduleAnswer(before, false, T);
    expect(before).toEqual(snapshot);
  });

  describe('test-date cap', () => {
    it('caps the due day at the day before the test', () => {
      const c = scheduleAnswer(card({ box: 4 }), true, T, { testDay: '2026-12-20' });
      expect(c.box).toBe(5);
      expect(c.dueDay).toBe('2026-12-19');
    });
    it('leaves due days that are already before the test', () => {
      expect(scheduleAnswer(undefined, true, T, { testDay: '2027-02-01' }).dueDay).toBe('2026-12-15');
    });
    it('never schedules earlier than tomorrow', () => {
      expect(scheduleAnswer(card(), true, T, { testDay: '2026-12-13' }).dueDay).toBe('2026-12-13');
      expect(scheduleAnswer(card(), true, T, { testDay: T }).dueDay).toBe('2026-12-13');
      expect(scheduleAnswer(card(), true, T, { testDay: '2026-11-01' }).dueDay).toBe('2026-12-13');
    });
    it('ignores a null test day', () => {
      expect(scheduleAnswer(card({ box: 4 }), true, T, { testDay: null }).dueDay).toBe('2027-01-11');
    });
    it('wrong answers stay due tomorrow with a test date', () => {
      expect(scheduleAnswer(card(), false, T, { testDay: '2026-12-14' }).dueDay).toBe('2026-12-13');
    });
  });
});

describe('isDue', () => {
  it('is due on and after the due day', () => {
    expect(isDue(card({ dueDay: '2026-12-11' }), T)).toBe(true);
    expect(isDue(card({ dueDay: T }), T)).toBe(true);
    expect(isDue(card({ dueDay: '2026-12-13' }), T)).toBe(false);
    expect(isDue(card({ dueDay: '2027-01-01' }), '2026-12-31')).toBe(false);
    expect(isDue(card({ dueDay: '2026-12-31' }), '2027-01-01')).toBe(true);
  });
});

describe('isMissed', () => {
  it('is missed after a lapse until back to box 3', () => {
    expect(isMissed(card({ lapses: 0, box: 1 }))).toBe(false);
    expect(isMissed(card({ lapses: 1, box: 1 }))).toBe(true);
    expect(isMissed(card({ lapses: 1, box: 2 }))).toBe(true);
    expect(isMissed(card({ lapses: 1, box: 3 }))).toBe(false);
  });
  it('a wrong answer puts the card in the list and two correct reviews take it out', () => {
    let c = scheduleAnswer(undefined, false, T);
    expect(isMissed(c)).toBe(true);
    c = scheduleAnswer(c, true, '2026-12-13');
    expect(isMissed(c)).toBe(true);
    c = scheduleAnswer(c, true, '2026-12-16');
    expect(c.box).toBe(3);
    expect(isMissed(c)).toBe(false);
  });
});
