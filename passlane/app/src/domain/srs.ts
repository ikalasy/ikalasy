// STUB (Worker 1 implements). Leitner boxes 1..5 with intervals in days.
import type { CardState, DayKey } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export const BOX_INTERVALS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
/**
 * Next card state after an answer. First-ever correct answer -> box 2; correct review -> box+1
 * (max 5); wrong -> box 1 due tomorrow, lapses+1. If opts.testDay is set, dueDay is capped at the
 * day before the test (but never earlier than tomorrow).
 */
export function scheduleAnswer(
  card: CardState | undefined, correct: boolean, today: DayKey, opts?: { testDay?: DayKey | null },
): CardState { return NI(); }
export function isDue(card: CardState, today: DayKey): boolean { return NI(); }
/** In the missed-question list: answered wrong at some point and not yet back to box >= 3. */
export function isMissed(card: CardState): boolean { return NI(); }
