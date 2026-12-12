import {
  activityCells, clockMilestone, explainView, featureForMode, formatClock, freeTestLabel,
  paywallHref, parseSessionParams, percent, resultVerdict, revealsAfterEachAnswer, sessionHref,
  spokenClock, stepTime, streakCaption, testDateLabel,
} from '../helpers';

describe('parseSessionParams', () => {
  it('reads mode, packId and topicId', () => {
    expect(parseSessionParams({ mode: 'topic', packId: 'cdl-air-brakes', topicId: 'brake-checks' }))
      .toEqual({ mode: 'topic', packId: 'cdl-air-brakes', topicId: 'brake-checks' });
  });
  it('falls back to daily for missing or unknown modes, including demo', () => {
    expect(parseSessionParams({}).mode).toBe('daily');
    expect(parseSessionParams({ mode: 'demo' }).mode).toBe('daily');
    expect(parseSessionParams({ mode: 'bogus' }).mode).toBe('daily');
  });
  it('takes the first value of array params and treats blanks as null', () => {
    expect(parseSessionParams({ mode: ['exam', 'daily'], packId: ['p1'], topicId: '  ' }))
      .toEqual({ mode: 'exam', packId: 'p1', topicId: null });
  });
});

describe('modes and routes', () => {
  it('maps every mode to its gated feature', () => {
    expect(featureForMode('daily')).toBe('dailySession');
    expect(featureForMode('practice')).toBe('practiceTest');
    expect(featureForMode('exam')).toBe('examSimulator');
    expect(featureForMode('review')).toBe('missedReview');
    expect(featureForMode('topic')).toBe('topicPractice');
  });
  it('only the exam simulator hides feedback', () => {
    expect(revealsAfterEachAnswer('exam')).toBe(false);
    expect(revealsAfterEachAnswer('practice')).toBe(true);
    expect(revealsAfterEachAnswer('daily')).toBe(true);
  });
  it('builds hrefs', () => {
    expect(sessionHref('daily')).toBe('/session?mode=daily');
    expect(sessionHref('topic', 'cdl-general-knowledge', 'vehicle-inspection'))
      .toBe('/session?mode=topic&packId=cdl-general-knowledge&topicId=vehicle-inspection');
    expect(paywallHref('examSimulator')).toBe('/paywall?from=examSimulator');
  });
});

describe('clock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(3600)).toBe('60:00');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(9.9)).toBe('0:09');
    expect(formatClock(-3)).toBe('0:00');
  });
  it('speaks the clock', () => {
    expect(spokenClock(61)).toBe('1 minute 1 second left');
    expect(spokenClock(120)).toBe('2 minutes left');
    expect(spokenClock(0)).toBe('0 seconds left');
  });
  it('changes the announced text only at milestones', () => {
    expect(clockMilestone(3600)).toBe('60 minutes left');
    expect(clockMilestone(3001)).toBe('60 minutes left');
    expect(clockMilestone(3000)).toBe('50 minutes left');
    expect(clockMilestone(301)).toBe('10 minutes left');
    expect(clockMilestone(300)).toBe('5 minutes left');
    expect(clockMilestone(61)).toBe('5 minutes left');
    expect(clockMilestone(60)).toBe('1 minute left');
    expect(clockMilestone(10)).toBe('10 seconds left');
    expect(clockMilestone(0)).toBe('Time is up');
  });
});

describe('streak and test date copy', () => {
  const base = { current: 4, longest: 9, activeToday: false, freezeCoveringGap: false, freezeAvailable: true };
  it('explains the freeze state in words', () => {
    expect(streakCaption({ ...base, freezeCoveringGap: true })).toMatch(/Freeze covered yesterday/);
    expect(streakCaption(base)).toMatch(/1 freeze available this week/);
    expect(streakCaption({ ...base, freezeAvailable: false, activeToday: true })).toBe('Done for today. Freeze used this week.');
    expect(streakCaption({ ...base, current: 0 })).toMatch(/Start a streak today/);
  });
  it('labels the test date', () => {
    expect(testDateLabel(null)).toBe('No test date set');
    expect(testDateLabel(-2)).toBe('Test date has passed');
    expect(testDateLabel(0)).toBe('Test is today');
    expect(testDateLabel(1)).toBe('Test is tomorrow');
    expect(testDateLabel(12)).toBe('12 days until your test');
  });
});

describe('resultVerdict', () => {
  it('states the required score for a passed practice test without guarantees', () => {
    const v = resultVerdict({ mode: 'practice', correct: 42, total: 50, passed: true, requiredCorrect: 40 });
    expect(v.passed).toBe(true);
    expect(v.headline).toBe('42 of 50 correct');
    expect(v.detail).toContain('You needed 40 of 50.');
    expect(`${v.sign} ${v.headline} ${v.detail}`.toLowerCase()).not.toMatch(/guarantee/);
  });
  it('states the gap for a failed exam', () => {
    const v = resultVerdict({ mode: 'exam', correct: 37, total: 50, passed: false, requiredCorrect: 40 });
    expect(v.passed).toBe(false);
    expect(v.detail).toContain('3 more correct answers');
  });
  it('has no pass mark for daily sessions', () => {
    const v = resultVerdict({ mode: 'daily', correct: 10, total: 10 });
    expect(v.passed).toBeNull();
    expect(v.headline).toBe('10 of 10 correct');
  });
  it('handles empty sessions', () => {
    expect(resultVerdict({ mode: 'review', correct: 0, total: 0 }).headline).toBe('No questions answered');
  });
});

describe('activityCells', () => {
  it('marks studied, freeze, missed, today and before-start days', () => {
    const cells = activityCells({
      days: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
      today: '2026-12-12',
      dayLog: {
        '2026-12-08': { answered: 10, correct: 8, sessions: 1 },
        '2026-12-11': { answered: 5, correct: 5, sessions: 1 },
      },
      frozenDays: ['2026-12-09'],
    });
    expect(cells.map((c) => c.status)).toEqual(['before', 'studied', 'freeze', 'missed', 'studied', 'today']);
    expect(cells[1].label).toBe('2026-12-08: studied, 10 questions');
    expect(cells[2].label).toContain('streak freeze');
  });
  it('a brand-new user sees no misses', () => {
    const cells = activityCells({ days: ['2026-12-11', '2026-12-12'], today: '2026-12-12', dayLog: {}, frozenDays: [] });
    expect(cells.map((c) => c.status)).toEqual(['before', 'today']);
  });
});

describe('misc', () => {
  it('steps time with wrap-around', () => {
    expect(stepTime(23, 45, 15)).toEqual({ hour: 0, minute: 0 });
    expect(stepTime(0, 0, -15)).toEqual({ hour: 23, minute: 45 });
    expect(stepTime(7, 0, 30)).toEqual({ hour: 7, minute: 30 });
  });
  it('percent', () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(2, 3)).toBe(67);
  });
  it('maps every explain outcome to calm copy', () => {
    expect(explainView({ status: 'ok', explanation: 'x', remainingToday: 4 })).toEqual({ kind: 'text', text: 'x', remaining: '4 left today' });
    expect(explainView({ status: 'unavailable' })).toEqual({ kind: 'message', text: 'Not available right now. The explanation above still applies.' });
    for (const status of ['quotaReached', 'notEntitled', 'unknownQuestion'] as const) {
      expect(explainView({ status }).kind).toBe('message');
    }
  });
  it('is honest about the free practice test', () => {
    expect(freeTestLabel(0, 1)).toBe('1 free practice test remaining on General Knowledge.');
    expect(freeTestLabel(1, 1)).toMatch(/used/);
  });
});
