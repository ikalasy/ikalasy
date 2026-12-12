// STUB (Worker 1 implements).
import type { ReminderSettings } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export const DEFAULT_REMINDER: ReminderSettings = { enabled: false, hour: 19, minute: 0 };
/** Informative, no guilt, no streak-loss threats. Mentions due reviews when dueCount > 0. */
export function reminderCopy(a: { dailyGoal: number; dueCount: number }): { title: string; body: string } { return NI(); }
/** '7:00 PM' */
export function formatTime(hour: number, minute: number): string { return NI(); }
/** Clamp to a valid time (hour 0-23, minute 0-59, integers). */
export function normalizeTime(hour: number, minute: number): { hour: number; minute: number } { return NI(); }
