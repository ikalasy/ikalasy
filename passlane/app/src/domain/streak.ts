// STUB (Worker 1 implements). Forgiving streak: one automatic freeze per week (Mon-Sun), never sold.
import type { DayKey, StreakState, StreakView } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export function initialStreak(): StreakState { return NI(); }
/**
 * Called when a session is completed on `today`. Same day: unchanged. Next day: +1. Exactly one
 * missed day and the freeze of that missed day's week is unused: freeze is spent automatically
 * (frozenDays gets the missed day) and the streak continues +1. Otherwise restarts at 1.
 */
export function recordActivity(state: StreakState, today: DayKey): StreakState { return NI(); }
/** What to display today without mutating anything. */
export function viewStreak(state: StreakState, today: DayKey): StreakView { return NI(); }
