// Forgiving streak: one automatic freeze per week (Mon-Sun), never sold. Pure.
import type { DayKey, StreakState, StreakView } from './types';
import { addDays, dayDiff, weekKey } from './dates';

export function initialStreak(): StreakState {
  return { current: 0, longest: 0, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [] };
}

/** The freeze of the week containing `day` has not been spent yet. */
function freezeUnusedFor(state: StreakState, day: DayKey): boolean {
  return state.lastFreezeWeek !== weekKey(day);
}

/**
 * Called when a session is completed on `today`. Same day: unchanged. Next day: +1. Exactly one
 * missed day and the freeze of that missed day's week is unused: freeze is spent automatically
 * (frozenDays gets the missed day) and the streak continues +1. Otherwise restarts at 1.
 */
export function recordActivity(state: StreakState, today: DayKey): StreakState {
  if (state.lastActiveDay === null) {
    return { ...state, current: 1, longest: Math.max(state.longest, 1), lastActiveDay: today };
  }
  const gap = dayDiff(state.lastActiveDay, today);
  // Same day, or the clock moved backwards: nothing changes.
  if (gap <= 0) return state;

  let next: StreakState;
  if (gap === 1) {
    next = { ...state, current: state.current + 1, lastActiveDay: today };
  } else if (gap === 2 && state.current > 0 && freezeUnusedFor(state, addDays(state.lastActiveDay, 1))) {
    const missed = addDays(state.lastActiveDay, 1);
    next = {
      ...state,
      current: state.current + 1,
      lastActiveDay: today,
      lastFreezeWeek: weekKey(missed),
      frozenDays: [...state.frozenDays, missed],
    };
  } else {
    next = { ...state, current: 1, lastActiveDay: today };
  }
  return { ...next, longest: Math.max(state.longest, next.current) };
}

/** What to display today without mutating anything. */
export function viewStreak(state: StreakState, today: DayKey): StreakView {
  const thisWeek = weekKey(today);
  const base = { longest: Math.max(state.longest, state.current) };
  if (state.lastActiveDay === null) {
    return { ...base, current: 0, activeToday: false, freezeCoveringGap: false, freezeAvailable: state.lastFreezeWeek !== thisWeek };
  }
  const gap = dayDiff(state.lastActiveDay, today);
  if (gap <= 0) {
    return { ...base, current: state.current, activeToday: gap === 0, freezeCoveringGap: false, freezeAvailable: state.lastFreezeWeek !== thisWeek };
  }
  if (gap === 1) {
    return { ...base, current: state.current, activeToday: false, freezeCoveringGap: false, freezeAvailable: state.lastFreezeWeek !== thisWeek };
  }
  if (gap === 2) {
    const missed = addDays(state.lastActiveDay, 1);
    if (state.current > 0 && freezeUnusedFor(state, missed)) {
      // The freeze of the missed day's week will be spent when the user studies today.
      const freezeAvailable = state.lastFreezeWeek !== thisWeek && weekKey(missed) !== thisWeek;
      return { ...base, current: state.current, activeToday: false, freezeCoveringGap: true, freezeAvailable };
    }
  }
  return { ...base, current: 0, activeToday: false, freezeCoveringGap: false, freezeAvailable: state.lastFreezeWeek !== thisWeek };
}
