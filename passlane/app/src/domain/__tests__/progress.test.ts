import type { ProgressState, SessionSummary } from '../types';
import {
  applyAnswer, completeOnboarding, completeSession, consumeFreePracticeTest, cumulativeStats, hydrateProgress, initialProgress, markPaywallSeen, setReminder,
} from '../progress';

const T = '2026-12-12';

function summary(over: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: 's1', mode: 'daily', packId: 'cdl-general-knowledge', title: 'General Knowledge', day: T,
    correct: 8, total: 10, byTopic: [], answers: [], ...over,
  };
}

function richState(): ProgressState {
  let s = initialProgress('install-1');
  s = completeOnboarding(s, { licenceClass: 'B', endorsements: ['P', 'S'], testDate: '2027-01-15', dailyGoal: 20 });
  s = applyAnswer(s, 'gk-0001', true, '2026-12-10');
  s = applyAnswer(s, 'gk-0002', false, '2026-12-10');
  s = completeSession(s, summary({ day: '2026-12-10' }), 'free');
  s = completeSession(s, summary({ id: 's2', mode: 'practice', day: '2026-12-12', passed: true, passMark: 0.8, requiredCorrect: 8 }), 'free');
  s = setReminder(s, { enabled: true, hour: 8, minute: 15 });
  return markPaywallSeen(s);
}

describe('initialProgress', () => {
  it('starts empty', () => {
    const s = initialProgress('abc');
    expect(s).toEqual({
      schemaVersion: 1, installId: 'abc', onboarded: false, paywallSeen: false, profile: null, cards: {},
      streak: { current: 0, longest: 0, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [] },
      dayLog: {}, tests: [], freePracticeTestsUsed: 0, studyCount: null, reminder: { enabled: false, hour: 19, minute: 0 },
    });
  });
});

describe('hydrateProgress', () => {
  it('round-trips through JSON', () => {
    const s = richState();
    expect(hydrateProgress(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const fresh = initialProgress('x');
    expect(hydrateProgress(JSON.parse(JSON.stringify(fresh)))).toEqual(fresh);
  });
  it.each([null, undefined, 'state', 42, [], [initialProgress('x')], true])('returns null for %p', (raw) => {
    expect(hydrateProgress(raw)).toBeNull();
  });
  it('returns null for a wrong schema version or missing installId', () => {
    expect(hydrateProgress({ ...initialProgress('x'), schemaVersion: 2 })).toBeNull();
    expect(hydrateProgress({ ...initialProgress('x'), schemaVersion: '1' })).toBeNull();
    const noId: Record<string, unknown> = { ...initialProgress('x') };
    delete noId.installId;
    expect(hydrateProgress(noId)).toBeNull();
  });
  it('repairs missing optional fields with defaults', () => {
    const s = hydrateProgress({ schemaVersion: 1, installId: 'id' });
    expect(s).toEqual(initialProgress('id'));
  });
  it('drops or repairs malformed parts', () => {
    const s = hydrateProgress({
      schemaVersion: 1, installId: 'id', onboarded: 'yes',
      profile: { licenceClass: 'A', endorsements: ['H', 'X', 'H'], testDate: 'soon', dailyGoal: 7 },
      cards: { good: { box: 9, dueDay: T, lastSeenDay: T, seen: 2, correct: 1, lapses: 1, lastCorrect: false }, bad: { box: 1 }, worse: null },
      streak: { current: 3, longest: 1, lastActiveDay: 'x', frozenDays: [T, 5] },
      dayLog: { [T]: { answered: 3 }, nonsense: { answered: 1 } },
      tests: [{ id: 't', mode: 'exam', packId: 'p', day: T, correct: 1, total: 2, passed: false }, { id: 'bad' }],
      freePracticeTestsUsed: -4,
      reminder: { enabled: true, hour: 30, minute: -1 },
    });
    expect(s).not.toBeNull();
    const v = s as ProgressState;
    expect(v.onboarded).toBe(false);
    expect(v.profile).toEqual({ licenceClass: 'A', endorsements: ['H'], testDate: null, dailyGoal: 10 });
    expect(Object.keys(v.cards)).toEqual(['good']);
    expect(v.cards.good.box).toBe(5);
    expect(v.streak).toEqual({ current: 3, longest: 3, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [T] });
    expect(v.dayLog).toEqual({ [T]: { answered: 3, correct: 0, sessions: 0 } });
    expect(v.tests).toHaveLength(1);
    expect(v.freePracticeTestsUsed).toBe(0);
    expect(v.reminder).toEqual({ enabled: true, hour: 23, minute: 0 });
  });
  it('hydrates a save from before the three-tier model (no studyCount, one free test used)', () => {
    // exact shape persisted by the previous release (free tier: 1 practice test, Plus subscription)
    const old = {
      schemaVersion: 1, installId: 'old-install', onboarded: true, paywallSeen: true,
      profile: { licenceClass: 'A', endorsements: ['H'], testDate: '2027-01-15', dailyGoal: 10 },
      cards: { 'gk-0001': { box: 2, dueDay: T, lastSeenDay: '2026-12-10', seen: 1, correct: 1, lapses: 0, lastCorrect: true } },
      streak: { current: 2, longest: 4, lastActiveDay: T, lastFreezeWeek: null, frozenDays: [] },
      dayLog: { [T]: { answered: 60, correct: 50, sessions: 2 } },
      tests: [{ id: 'p1', mode: 'practice', packId: 'cdl-general-knowledge', day: T, correct: 45, total: 50, passed: true }],
      freePracticeTestsUsed: 1,
      reminder: { enabled: true, hour: 7, minute: 0 },
    };
    const s = hydrateProgress(JSON.parse(JSON.stringify(old))) as ProgressState;
    expect(s).not.toBeNull();
    expect(s.installId).toBe('old-install');
    expect(s.freePracticeTestsUsed).toBe(1); // carries over: 9 of the new 10 left
    expect(s.studyCount).toBeNull(); // nothing counted toward today's cap (old dayLog mixed tests in)
    expect(s.cards['gk-0001'].box).toBe(2);
    expect(s.tests).toHaveLength(1);
    expect(s.streak.current).toBe(2);
    expect(hydrateProgress(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('repairs a malformed study count', () => {
    expect(hydrateProgress({ schemaVersion: 1, installId: 'id', studyCount: { day: T, answered: 12 } })?.studyCount).toEqual({ day: T, answered: 12 });
    expect(hydrateProgress({ schemaVersion: 1, installId: 'id', studyCount: { day: T, answered: -3 } })?.studyCount).toEqual({ day: T, answered: 0 });
    expect(hydrateProgress({ schemaVersion: 1, installId: 'id', studyCount: { day: 'today', answered: 3 } })?.studyCount).toBeNull();
    expect(hydrateProgress({ schemaVersion: 1, installId: 'id', studyCount: 30 })?.studyCount).toBeNull();
  });
  it('drops a profile without a valid licence class', () => {
    expect(hydrateProgress({ schemaVersion: 1, installId: 'id', profile: { licenceClass: 'Z' } })?.profile).toBeNull();
  });
});

describe('completeOnboarding and markPaywallSeen', () => {
  it('stores the profile and flags', () => {
    const profile = { licenceClass: 'A' as const, endorsements: ['H' as const], testDate: null, dailyGoal: 10 };
    const s = completeOnboarding(initialProgress('i'), profile);
    expect(s.onboarded).toBe(true);
    expect(s.profile).toEqual(profile);
    expect(markPaywallSeen(s).paywallSeen).toBe(true);
    expect(s.paywallSeen).toBe(false);
  });
});

describe('applyAnswer and the daily study count', () => {
  it('counts only study answers toward the cap; the day log counts everything', () => {
    let s = initialProgress('i');
    s = applyAnswer(s, 'q1', true, T, { study: true });
    s = applyAnswer(s, 'q2', false, T, { study: true });
    s = applyAnswer(s, 'q3', true, T); // practice test / exam answer
    s = applyAnswer(s, 'q4', true, T, { study: false });
    expect(s.studyCount).toEqual({ day: T, answered: 2 });
    expect(s.dayLog[T].answered).toBe(4);
  });
  it('rolls the study count over on a new day and never deletes progress', () => {
    let s = initialProgress('i');
    for (let i = 0; i < 30; i++) s = applyAnswer(s, `q${i}`, i % 2 === 0, T, { study: true });
    expect(s.studyCount).toEqual({ day: T, answered: 30 });
    s = applyAnswer(s, 'q99', true, '2026-12-13', { study: true });
    expect(s.studyCount).toEqual({ day: '2026-12-13', answered: 1 });
    expect(Object.keys(s.cards)).toHaveLength(31);
    expect(s.dayLog[T].answered).toBe(30);
  });
});

describe('applyAnswer', () => {
  it('updates the card and the day log, not the streak', () => {
    const s0 = initialProgress('i');
    const s1 = applyAnswer(s0, 'q1', true, T);
    const s2 = applyAnswer(s1, 'q2', false, T);
    expect(s2.cards.q1.box).toBe(2);
    expect(s2.cards.q2.box).toBe(1);
    expect(s2.dayLog[T]).toEqual({ answered: 2, correct: 1, sessions: 0 });
    expect(s2.streak).toEqual(s0.streak);
    expect(s0.cards).toEqual({});
  });
  it('caps scheduling by the profile test date', () => {
    const s = completeOnboarding(initialProgress('i'), { licenceClass: 'C', endorsements: [], testDate: '2026-12-14', dailyGoal: 10 });
    expect(applyAnswer(s, 'q1', true, T).cards.q1.dueDay).toBe('2026-12-13');
  });
});

describe('completeSession', () => {
  it('updates day log sessions and the streak', () => {
    const s = completeSession(initialProgress('i'), summary(), 'free');
    expect(s.dayLog[T]).toEqual({ answered: 0, correct: 0, sessions: 1 });
    expect(s.streak.current).toBe(1);
    expect(s.streak.lastActiveDay).toBe(T);
    const next = completeSession(s, summary({ day: '2026-12-13' }), 'free');
    expect(next.streak.current).toBe(2);
  });
  it('appends a test record for practice and exam only', () => {
    let s = completeSession(initialProgress('i'), summary({ mode: 'daily' }), 'pro');
    expect(s.tests).toEqual([]);
    s = completeSession(s, summary({ id: 'p1', mode: 'practice', passed: true }), 'pro');
    s = completeSession(s, summary({ id: 'e1', mode: 'exam', passed: false, correct: 3 }), 'pro');
    expect(s.tests).toEqual([
      { id: 'p1', mode: 'practice', packId: 'cdl-general-knowledge', day: T, correct: 8, total: 10, passed: true },
      { id: 'e1', mode: 'exam', packId: 'cdl-general-knowledge', day: T, correct: 3, total: 10, passed: false },
    ]);
    expect(s.dayLog[T].sessions).toBe(3);
  });
  it('never counts the free practice test at completion (it is spent when the test starts)', () => {
    const base = initialProgress('i');
    for (const mode of ['practice', 'exam', 'daily', 'review', 'topic'] as const) {
      expect(completeSession(base, summary({ mode }), 'free').freePracticeTestsUsed).toBe(0);
      expect(completeSession(base, summary({ mode }), 'pro').freePracticeTestsUsed).toBe(0);
    }
  });
  it('consumeFreePracticeTest spends one free test without touching anything else', () => {
    const base = initialProgress('i');
    const used = consumeFreePracticeTest(base);
    expect(used.freePracticeTestsUsed).toBe(1);
    expect({ ...used, freePracticeTestsUsed: 0 }).toEqual(base);
    expect(base.freePracticeTestsUsed).toBe(0);
    // an abandoned test is still spent: nothing but the counter is needed to gate the next one
    expect(completeSession(used, summary({ mode: 'practice' }), 'free').freePracticeTestsUsed).toBe(1);
  });
  it('demo is a no-op', () => {
    const base = initialProgress('i');
    expect(completeSession(base, summary({ mode: 'demo' }), 'free')).toBe(base);
  });
});

describe('setReminder', () => {
  it('stores a normalized time', () => {
    expect(setReminder(initialProgress('i'), { enabled: true, hour: 25, minute: 7.2 }).reminder).toEqual({ enabled: true, hour: 23, minute: 7 });
  });
});

describe('cumulativeStats', () => {
  it('is zero for a new user', () => {
    expect(cumulativeStats(initialProgress('i'))).toEqual({
      answered: 0, correct: 0, accuracy: 0, activeDays: 0, sessions: 0, mastered: 0, testsTaken: 0, testsPassed: 0,
    });
  });
  it('totals the state', () => {
    let s = richState();
    s = { ...s, cards: { ...s.cards, m: { box: 3, dueDay: T, lastSeenDay: T, seen: 3, correct: 3, lapses: 0, lastCorrect: true } } };
    const c = cumulativeStats(s);
    expect(c.answered).toBe(2);
    expect(c.correct).toBe(1);
    expect(c.accuracy).toBe(0.5);
    expect(c.activeDays).toBe(2);
    expect(c.sessions).toBe(2);
    expect(c.mastered).toBe(1);
    expect(c.testsTaken).toBe(1);
    expect(c.testsPassed).toBe(1);
  });
});
