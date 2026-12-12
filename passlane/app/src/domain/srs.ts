// Leitner boxes 1..5 with intervals in days. Pure, no framework imports.
import type { CardState, DayKey } from './types';
import { addDays } from './dates';

export const BOX_INTERVALS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
const MAX_BOX = 5;

/**
 * Next card state after an answer. First-ever correct answer -> box 2; correct review -> box+1
 * (max 5); wrong -> box 1 due tomorrow, lapses+1. If opts.testDay is set, dueDay is capped at the
 * day before the test (but never earlier than tomorrow).
 */
export function scheduleAnswer(
  card: CardState | undefined, correct: boolean, today: DayKey, opts?: { testDay?: DayKey | null },
): CardState {
  const prevBox = card ? Math.min(MAX_BOX, Math.max(1, Math.trunc(card.box) || 1)) : 0;
  const box = correct ? (card ? Math.min(MAX_BOX, prevBox + 1) : 2) : 1;
  const tomorrow = addDays(today, 1);
  let dueDay = correct ? addDays(today, BOX_INTERVALS[box]) : tomorrow;
  const testDay = opts?.testDay;
  if (correct && testDay) {
    const cap = addDays(testDay, -1);
    if (cap < dueDay) dueDay = cap < tomorrow ? tomorrow : cap;
  }
  return {
    box,
    dueDay,
    lastSeenDay: today,
    seen: (card?.seen ?? 0) + 1,
    correct: (card?.correct ?? 0) + (correct ? 1 : 0),
    lapses: (card?.lapses ?? 0) + (correct ? 0 : 1),
    lastCorrect: correct,
  };
}

export function isDue(card: CardState, today: DayKey): boolean {
  return card.dueDay <= today;
}

/** In the missed-question list: answered wrong at some point and not yet back to box >= 3. */
export function isMissed(card: CardState): boolean {
  return card.lapses > 0 && card.box < 3;
}
