// STUB (Worker 1 implements). Pure state transitions for everything persisted.
import type { DayKey, Profile, ProgressState, ReminderSettings, SessionSummary } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export function initialProgress(installId: string): ProgressState { return NI(); }
/** Parse persisted JSON defensively: bad/missing/unknown-version data -> null (caller starts fresh); fills defaults for missing fields. */
export function hydrateProgress(raw: unknown): ProgressState | null { return NI(); }
export function completeOnboarding(state: ProgressState, profile: Profile): ProgressState { return NI(); }
/** Updates the card via srs.scheduleAnswer (capped by profile.testDate) and dayLog[today]. Does not touch the streak. */
export function applyAnswer(state: ProgressState, questionId: string, correct: boolean, today: DayKey): ProgressState { return NI(); }
/**
 * Called once when a session ends: dayLog sessions+1, streak.recordActivity, and for
 * practice/exam appends a TestRecord; a completed practice test while !isPlus increments
 * freePracticeTestsUsed. Mode 'demo' changes nothing.
 */
export function completeSession(state: ProgressState, summary: SessionSummary, isPlus: boolean): ProgressState { return NI(); }
export function setReminder(state: ProgressState, reminder: ReminderSettings): ProgressState { return NI(); }
export function markPaywallSeen(state: ProgressState): ProgressState { return NI(); }
export interface CumulativeStats { answered: number; correct: number; accuracy: number; activeDays: number; sessions: number; mastered: number; testsTaken: number; testsPassed: number }
/** Totals for the progress screen. accuracy 0..1 (0 when nothing answered); mastered = cards with box >= 3. */
export function cumulativeStats(state: ProgressState): CumulativeStats { return NI(); }
