// STUB (Worker 1 implements).
import type { AnswerRecord, DayKey, Pack, Question, SessionMode, SessionSummary } from './types';
const NI = (): never => { throw new Error('not implemented'); };
/** Correct answers needed to pass: ceil(passMark * total). */
export function requiredCorrect(passMark: number, total: number): number { return NI(); }
/**
 * Build the summary of a finished session. Unanswered questions (chosenIndex null or missing
 * from `answers`) count as wrong. passMark/passed/requiredCorrect are set only for practice/exam.
 */
export function summarize(a: {
  id: string; mode: SessionMode; pack: Pack; title: string; day: DayKey;
  questions: Question[]; answers: AnswerRecord[];
}): SessionSummary { return NI(); }
