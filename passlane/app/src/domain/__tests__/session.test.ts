import type { CardState, Pack, Question } from '../types';
import { createRng } from '../rng';
import {
  buildDailySession, buildDemo, buildReviewSession, buildTest, buildTopicSession, countDue, countMissed,
  examTimeLimitSeconds,
} from '../session';

const T = '2026-12-12';

function makePack(packId: string, prefix: string, topics: string[], perTopic: number, extra: Partial<Pack> = {}): Pack {
  const questions: Question[] = [];
  topics.forEach((topicId) => {
    for (let i = 0; i < perTopic; i++) {
      questions.push({
        id: `${prefix}-${String(questions.length + 1).padStart(4, '0')}`, topicId, prompt: `${topicId} ${i}`,
        choices: ['a', 'b', 'c'], answerIndex: 0, explanation: 'e', source: 'CDL Manual section 2.1',
      });
    }
  });
  return {
    packId, exam: 'cdl', title: packId, description: 'd', version: 1, free: packId === 'cdl-general-knowledge',
    passMark: 0.8, examQuestionCount: 10, topics: topics.map((id) => ({ id, title: id })), questions, ...extra,
  };
}

function card(over: Partial<CardState> = {}): CardState {
  return { box: 2, dueDay: '2026-12-20', lastSeenDay: '2026-12-01', seen: 1, correct: 1, lapses: 0, lastCorrect: true, ...over };
}

const gk = makePack('cdl-general-knowledge', 'gk', ['t1', 't2', 't3', 't4'], 6); // 24 questions
const ab = makePack('cdl-air-brakes', 'ab', ['a1', 'a2'], 4);

const ids = (qs: Question[]) => qs.map((q) => q.id);

describe('buildDailySession', () => {
  it('returns `size` questions without duplicates', () => {
    const qs = buildDailySession({ packs: [gk], cards: {}, today: T, size: 10, rng: createRng(1) });
    expect(qs).toHaveLength(10);
    expect(new Set(ids(qs)).size).toBe(10);
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const a = buildDailySession({ packs: [gk], cards: {}, today: T, size: 10, rng: createRng(3) });
    const b = buildDailySession({ packs: [gk], cards: {}, today: T, size: 10, rng: createRng(3) });
    const c = buildDailySession({ packs: [gk], cards: {}, today: T, size: 10, rng: createRng(4) });
    expect(ids(a)).toEqual(ids(b));
    expect(ids(a)).not.toEqual(ids(c));
  });

  it('spreads unseen questions over topics', () => {
    const qs = buildDailySession({ packs: [gk], cards: {}, today: T, size: 8, rng: createRng(11) });
    const counts = new Map<string, number>();
    for (const q of qs) counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
    expect(counts.size).toBe(4);
    for (const n of counts.values()) expect(n).toBe(2);
  });

  it('orders due missed, then other due, then unseen, then filler', () => {
    const cards: Record<string, CardState> = {
      'gk-0001': card({ dueDay: '2026-12-25', lastSeenDay: '2026-11-01' }), // filler (oldest)
      'gk-0002': card({ dueDay: '2026-12-25', lastSeenDay: '2026-12-10' }), // filler
      'gk-0003': card({ dueDay: '2026-12-10', box: 3 }), // due review
      'gk-0004': card({ dueDay: T, box: 1, lapses: 1, lastCorrect: false }), // due missed
      'gk-0005': card({ dueDay: '2026-12-11', box: 1, lapses: 2, lastCorrect: false }), // due missed, older
      'gk-0006': card({ dueDay: '2026-12-13', box: 1, lapses: 1, lastCorrect: false }), // missed, not due
    };
    const small = { ...gk, questions: gk.questions.slice(0, 8) }; // 0007, 0008 unseen
    const qs = buildDailySession({ packs: [small], cards, today: T, size: 20, rng: createRng(2) });
    expect(ids(qs).slice(0, 3)).toEqual(['gk-0005', 'gk-0004', 'gk-0003']);
    expect(new Set(ids(qs).slice(3, 5))).toEqual(new Set(['gk-0007', 'gk-0008']));
    expect(ids(qs).slice(5)).toEqual(['gk-0001', 'gk-0006', 'gk-0002']);
  });

  it('due reviews beat unseen when size is small', () => {
    const cards = { 'gk-0024': card({ dueDay: '2026-12-01' }) };
    const qs = buildDailySession({ packs: [gk], cards, today: T, size: 1, rng: createRng(8) });
    expect(ids(qs)).toEqual(['gk-0024']);
  });

  it('returns everything (fewer than size) for tiny packs', () => {
    const tiny = makePack('cdl-general-knowledge', 'tn', ['x'], 3);
    expect(buildDailySession({ packs: [tiny], cards: {}, today: T, size: 10, rng: createRng(1) })).toHaveLength(3);
    expect(buildDailySession({ packs: [], cards: {}, today: T, size: 10, rng: createRng(1) })).toEqual([]);
    expect(buildDailySession({ packs: [tiny], cards: {}, today: T, size: 0, rng: createRng(1) })).toEqual([]);
  });

  it('draws only from the given packs', () => {
    const free = buildDailySession({ packs: [gk], cards: {}, today: T, size: 30, rng: createRng(1) });
    expect(free.every((q) => q.id.startsWith('gk-'))).toBe(true);
    const both = buildDailySession({ packs: [gk, ab], cards: {}, today: T, size: 32, rng: createRng(1) });
    expect(both).toHaveLength(32);
    expect(both.some((q) => q.id.startsWith('ab-'))).toBe(true);
    expect(new Set(ids(both)).size).toBe(32);
  });

  it('does not duplicate a question that appears in two packs', () => {
    const dup = { ...ab, questions: [...ab.questions, gk.questions[0]] };
    const qs = buildDailySession({ packs: [gk, dup], cards: {}, today: T, size: 100, rng: createRng(1) });
    expect(qs).toHaveLength(32);
    expect(new Set(ids(qs)).size).toBe(32);
  });
});

describe('buildTest', () => {
  it('uses examQuestionCount random distinct questions', () => {
    const qs = buildTest(gk, createRng(1));
    expect(qs).toHaveLength(10);
    expect(new Set(ids(qs)).size).toBe(10);
    expect(ids(buildTest(gk, createRng(1)))).toEqual(ids(qs));
    expect(ids(buildTest(gk, createRng(2)))).not.toEqual(ids(qs));
  });
  it('is limited by the number of questions', () => {
    expect(buildTest({ ...ab, examQuestionCount: 50 }, createRng(1))).toHaveLength(8);
  });
});

describe('buildReviewSession', () => {
  const cards: Record<string, CardState> = {
    'gk-0001': card({ box: 1, lapses: 1, lastCorrect: false }),
    'gk-0002': card({ box: 2, lapses: 3 }),
    'gk-0003': card({ box: 3, lapses: 5 }), // recovered, not missed
    'ab-0001': card({ box: 1, lapses: 2, lastCorrect: false }),
    'gk-0004': card({ box: 1, lapses: 0 }),
  };
  it('lists missed questions, most lapses first', () => {
    expect(ids(buildReviewSession({ packs: [gk, ab], cards, size: 10 }))).toEqual(['gk-0002', 'ab-0001', 'gk-0001']);
  });
  it('respects size and packs', () => {
    expect(ids(buildReviewSession({ packs: [gk, ab], cards, size: 1 }))).toEqual(['gk-0002']);
    expect(ids(buildReviewSession({ packs: [gk], cards, size: 10 }))).toEqual(['gk-0002', 'gk-0001']);
    expect(buildReviewSession({ packs: [gk], cards: {}, size: 10 })).toEqual([]);
  });
  it('counts missed and due', () => {
    expect(countMissed([gk, ab], cards)).toBe(3);
    expect(countMissed([ab], cards)).toBe(1);
    const due = { 'gk-0001': card({ dueDay: T }), 'gk-0002': card({ dueDay: '2026-12-13' }), 'ab-0001': card({ dueDay: '2026-01-01' }) };
    expect(countDue([gk, ab], due, T)).toBe(2);
    expect(countDue([gk], due, T)).toBe(1);
    expect(countDue([gk], {}, T)).toBe(0);
  });
});

describe('buildTopicSession', () => {
  it('returns only that topic, unseen first then weakest', () => {
    const cards: Record<string, CardState> = {
      'gk-0001': card({ box: 4, lastCorrect: true }),
      'gk-0002': card({ box: 1, lastCorrect: false, lapses: 1 }),
      'gk-0003': card({ box: 2, lastCorrect: true }),
    };
    const qs = buildTopicSession({ pack: gk, topicId: 't1', cards, size: 10, rng: createRng(1) });
    expect(qs).toHaveLength(6);
    expect(qs.every((q) => q.topicId === 't1')).toBe(true);
    expect(new Set(ids(qs).slice(0, 3))).toEqual(new Set(['gk-0004', 'gk-0005', 'gk-0006']));
    expect(ids(qs).slice(3)).toEqual(['gk-0002', 'gk-0003', 'gk-0001']);
  });
  it('respects size, determinism and unknown topics', () => {
    const a = buildTopicSession({ pack: gk, topicId: 't2', cards: {}, size: 2, rng: createRng(5) });
    expect(a).toHaveLength(2);
    expect(ids(buildTopicSession({ pack: gk, topicId: 't2', cards: {}, size: 2, rng: createRng(5) }))).toEqual(ids(a));
    expect(buildTopicSession({ pack: gk, topicId: 'nope', cards: {}, size: 5, rng: createRng(5) })).toEqual([]);
  });
});

describe('buildDemo', () => {
  it('takes questions from distinct topics, deterministically', () => {
    const qs = buildDemo(gk, 3);
    expect(ids(qs)).toEqual(['gk-0001', 'gk-0007', 'gk-0013']);
    expect(new Set(qs.map((q) => q.topicId)).size).toBe(3);
    expect(ids(buildDemo(gk, 3))).toEqual(ids(qs));
  });
  it('fills from repeated topics only when topics run out', () => {
    const qs = buildDemo(ab, 3);
    expect(qs).toHaveLength(3);
    expect(qs[0].topicId).not.toBe(qs[1].topicId);
    expect(buildDemo(ab, 100)).toHaveLength(8);
    expect(buildDemo(ab, 0)).toEqual([]);
  });
});

describe('examTimeLimitSeconds', () => {
  it('is 72 seconds per question', () => {
    expect(examTimeLimitSeconds(50)).toBe(3600);
    expect(examTimeLimitSeconds(10)).toBe(720);
    expect(examTimeLimitSeconds(0)).toBe(0);
    expect(examTimeLimitSeconds(-3)).toBe(0);
  });
});
