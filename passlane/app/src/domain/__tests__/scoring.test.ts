import type { AnswerRecord, Pack, Question } from '../types';
import { requiredCorrect, summarize } from '../scoring';

const q = (id: string, topicId: string, answerIndex = 1): Question => ({
  id, topicId, prompt: id, choices: ['a', 'b', 'c'], answerIndex, explanation: 'e', source: 'CDL Manual section 2.1',
});
const pack: Pack = {
  packId: 'cdl-general-knowledge', exam: 'cdl', title: 'General Knowledge', description: 'd', version: 1, free: true,
  passMark: 0.8, examQuestionCount: 5, topics: [{ id: 'b', title: 'B' }, { id: 'a', title: 'A' }],
  questions: [q('q1', 'a'), q('q2', 'b'), q('q3', 'a'), q('q4', 'b'), q('q5', 'a')],
};
const ans = (questionId: string, chosenIndex: number | null, correct = false): AnswerRecord => ({ questionId, chosenIndex, correct });

describe('requiredCorrect', () => {
  it.each([
    [0.8, 50, 40], [0.8, 10, 8], [0.8, 6, 5], [0.8, 5, 4], [0.7, 10, 7], [0.8, 1, 1], [1, 7, 7], [0.5, 3, 2], [0.8, 0, 0],
  ])('passMark %d of %d needs %d', (pm, total, expected) => {
    expect(requiredCorrect(pm, total)).toBe(expected);
  });
});

describe('summarize', () => {
  const base = { id: 's1', pack, title: 'General Knowledge', day: '2026-12-12', questions: pack.questions };

  it('scores answers and groups by topic in pack topic order', () => {
    const s = summarize({ ...base, mode: 'daily', answers: [ans('q1', 1), ans('q2', 1), ans('q3', 0), ans('q4', 2), ans('q5', 1)] });
    expect(s.correct).toBe(3);
    expect(s.total).toBe(5);
    expect(s.byTopic).toEqual([{ topicId: 'b', correct: 1, total: 2 }, { topicId: 'a', correct: 2, total: 3 }]);
    expect(s.packId).toBe('cdl-general-knowledge');
    expect(s.mode).toBe('daily');
    expect(s.day).toBe('2026-12-12');
  });

  it('counts unanswered (null or missing) as wrong', () => {
    const s = summarize({ ...base, mode: 'daily', answers: [ans('q1', null, true), ans('q2', 1)] });
    expect(s.correct).toBe(1);
    expect(s.answers).toHaveLength(5);
    expect(s.answers[0]).toEqual({ questionId: 'q1', chosenIndex: null, correct: false });
    expect(s.answers[4]).toEqual({ questionId: 'q5', chosenIndex: null, correct: false });
  });

  it('only sets pass fields for practice and exam', () => {
    const answers = pack.questions.map((x) => ans(x.id, 1));
    const daily = summarize({ ...base, mode: 'daily', answers });
    expect(daily.passMark).toBeUndefined();
    expect(daily.passed).toBeUndefined();
    expect(daily.requiredCorrect).toBeUndefined();
    for (const mode of ['practice', 'exam'] as const) {
      const s = summarize({ ...base, mode, answers });
      expect(s.passMark).toBe(0.8);
      expect(s.requiredCorrect).toBe(4);
      expect(s.passed).toBe(true);
    }
  });

  it('passes exactly at the required count and fails below', () => {
    const four = summarize({ ...base, mode: 'practice', answers: [ans('q1', 1), ans('q2', 1), ans('q3', 1), ans('q4', 1), ans('q5', 0)] });
    expect(four.passed).toBe(true);
    const three = summarize({ ...base, mode: 'exam', answers: [ans('q1', 1), ans('q2', 1), ans('q3', 1)] });
    expect(three.passed).toBe(false);
  });

  it('handles an empty session', () => {
    const s = summarize({ ...base, questions: [], mode: 'practice', answers: [] });
    expect(s.total).toBe(0);
    expect(s.passed).toBe(false);
    expect(s.byTopic).toEqual([]);
  });
});
