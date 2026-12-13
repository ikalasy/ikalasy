// Session scoring. Pure, no framework imports.
import type { AnswerRecord, DayKey, Pack, Question, SessionMode, SessionSummary, TopicScore } from './types';

/** Correct answers needed to pass: ceil(passMark * total). */
export function requiredCorrect(passMark: number, total: number): number {
  if (total <= 0) return 0;
  // Small epsilon so 0.7 * 10 (= 7.000000000000001) needs 7, not 8.
  return Math.min(total, Math.max(0, Math.ceil(passMark * total - 1e-9)));
}

/**
 * Build the summary of a finished session. Unanswered questions (chosenIndex null or missing
 * from `answers`) count as wrong. passMark/passed/requiredCorrect are set only for practice/exam.
 */
export function summarize(a: {
  id: string; mode: SessionMode; pack: Pack; title: string; day: DayKey;
  questions: Question[]; answers: AnswerRecord[];
}): SessionSummary {
  const answerById = new Map<string, AnswerRecord>();
  for (const ans of a.answers) if (!answerById.has(ans.questionId)) answerById.set(ans.questionId, ans);

  const topicOrder = a.pack.topics.map((t) => t.id);
  const scores = new Map<string, TopicScore>();
  const answers: AnswerRecord[] = [];
  let correct = 0;
  for (const q of a.questions) {
    const given = answerById.get(q.id);
    const chosenIndex = given && typeof given.chosenIndex === 'number' ? given.chosenIndex : null;
    const isCorrect = chosenIndex !== null && chosenIndex === q.answerIndex;
    answers.push({ questionId: q.id, chosenIndex, correct: isCorrect });
    if (isCorrect) correct++;
    const s = scores.get(q.topicId) ?? { topicId: q.topicId, correct: 0, total: 0 };
    s.total++;
    if (isCorrect) s.correct++;
    scores.set(q.topicId, s);
  }
  const rank = (id: string) => {
    const i = topicOrder.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const byTopic = [...scores.values()].sort((x, y) => rank(x.topicId) - rank(y.topicId));

  const total = a.questions.length;
  const summary: SessionSummary = {
    id: a.id, mode: a.mode, packId: a.pack.packId, title: a.title, day: a.day,
    correct, total, byTopic, answers,
  };
  if (a.mode === 'practice' || a.mode === 'exam') {
    const required = requiredCorrect(a.pack.passMark, total);
    summary.passMark = a.pack.passMark;
    summary.requiredCorrect = required;
    summary.passed = total > 0 && correct >= required;
  }
  return summary;
}
