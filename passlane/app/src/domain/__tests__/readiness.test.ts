import type { CardState, Pack } from '../types';
import { bandFor, bandLabel, packReadiness, topicReadiness } from '../readiness';

const pack: Pack = {
  packId: 'p', exam: 'cdl', title: 'P', description: 'd', version: 1, free: true, passMark: 0.8, examQuestionCount: 4,
  topics: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
  questions: ['a', 'a', 'a', 'a', 'b', 'b'].map((topicId, i) => ({
    id: `q${i + 1}`, topicId, prompt: 'p', choices: ['x', 'y', 'z'], answerIndex: 0, explanation: 'e', source: 's',
  })),
};
const card = (box: number, lastCorrect = true): CardState => ({
  box, dueDay: '2026-12-20', lastSeenDay: '2026-12-10', seen: 2, correct: 1, lapses: 0, lastCorrect,
});

describe('topicReadiness', () => {
  it('is 0 and notStarted when nothing is seen', () => {
    expect(topicReadiness(pack, 'a', {})).toEqual({ score: 0, band: 'notStarted', seen: 0, total: 4 });
  });
  it('weights per question as specified', () => {
    // q1 box 2 -> 0.7, q2 wrong -> 0.15, q3 box 5 -> 1, q4 unseen -> 0 ; mean 0.4625 -> 46
    const r = topicReadiness(pack, 'a', { q1: card(2), q2: card(3, false), q3: card(5) });
    expect(r).toEqual({ score: 46, band: 'building', seen: 3, total: 4 });
  });
  it('reaches ready when every card is high', () => {
    expect(topicReadiness(pack, 'b', { q5: card(4), q6: card(4) })).toEqual({ score: 100, band: 'ready', seen: 2, total: 2 });
    expect(topicReadiness(pack, 'b', { q5: card(3), q6: card(3) }).score).toBe(85);
  });
  it('handles an unknown topic', () => {
    expect(topicReadiness(pack, 'zzz', {})).toEqual({ score: 0, band: 'notStarted', seen: 0, total: 0 });
  });
});

describe('packReadiness', () => {
  it('averages over every question of the pack', () => {
    const r = packReadiness(pack, { q1: card(5), q2: card(5), q3: card(5) });
    expect(r).toEqual({ score: 50, band: 'building', seen: 3, total: 6 });
    const all = Object.fromEntries(pack.questions.map((q) => [q.id, card(2)]));
    expect(packReadiness(pack, all)).toEqual({ score: 70, band: 'nearlyReady', seen: 6, total: 6 });
  });
});

describe('bandFor and bandLabel', () => {
  it.each([
    [0, 0, 'notStarted'], [90, 0, 'notStarted'], [0, 1, 'building'], [69, 5, 'building'], [70, 5, 'nearlyReady'],
    [84, 5, 'nearlyReady'], [85, 5, 'ready'], [100, 5, 'ready'],
  ] as const)('score %d seen %d -> %s', (score, seen, band) => {
    expect(bandFor(score, seen)).toBe(band);
  });
  it('labels honestly', () => {
    expect(bandLabel('notStarted')).toBe('Not started');
    expect(bandLabel('building')).toBe('Building');
    expect(bandLabel('nearlyReady')).toBe('Nearly ready');
    expect(bandLabel('ready')).toBe('Ready to test');
    for (const b of ['notStarted', 'building', 'nearlyReady', 'ready'] as const) expect(bandLabel(b)).not.toMatch(/guarantee/i);
  });
});
