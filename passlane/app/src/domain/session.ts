// STUB (Worker 1 implements). All builders are pure and deterministic for a given rng.
import type { CardState, DayKey, Pack, Question } from './types';
import type { Rng } from './rng';
const NI = (): never => { throw new Error('not implemented'); };
type Cards = Record<string, CardState>;
/**
 * Daily session of `size` questions drawn from `packs` (already filtered to what the user may
 * study). Order of preference: due missed questions, other due reviews, unseen questions (spread
 * over topics), then least-recently-seen as filler. No duplicates; fewer than `size` only if the
 * packs hold fewer questions.
 */
export function buildDailySession(a: { packs: Pack[]; cards: Cards; today: DayKey; size: number; rng: Rng }): Question[] { return NI(); }
/** Full-length test: min(pack.examQuestionCount, questions.length) random questions, no duplicates. Used for practice test and exam simulator. */
export function buildTest(pack: Pack, rng: Rng): Question[] { return NI(); }
/** Missed questions (isMissed), most lapses first, at most `size`. */
export function buildReviewSession(a: { packs: Pack[]; cards: Cards; size: number }): Question[] { return NI(); }
/** Questions of one topic: unseen/weakest first, at most `size`. */
export function buildTopicSession(a: { pack: Pack; topicId: string; cards: Cards; size: number; rng: Rng }): Question[] { return NI(); }
/** First-value demo: `count` questions from distinct topics, deterministic (no rng). */
export function buildDemo(pack: Pack, count: number): Question[] { return NI(); }
/** Number of missed questions across packs (for badges). */
export function countMissed(packs: Pack[], cards: Cards): number { return NI(); }
/** Number of cards due today across packs. */
export function countDue(packs: Pack[], cards: Cards, today: DayKey): number { return NI(); }
/** Suggested exam-simulator time limit in seconds (72 s per question). */
export function examTimeLimitSeconds(questionCount: number): number { return NI(); }
