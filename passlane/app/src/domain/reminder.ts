// Reminder copy and time helpers. Pure.
import type { ReminderSettings } from './types';

export const DEFAULT_REMINDER: ReminderSettings = { enabled: false, hour: 19, minute: 0 };

/** Informative, no guilt, no streak-loss threats. Mentions due reviews when dueCount > 0. */
export function reminderCopy(a: { dailyGoal: number; dueCount: number }): { title: string; body: string } {
  const goal = Math.max(1, Math.floor(a.dailyGoal) || 10);
  const minutes = Math.max(1, Math.round((goal * 18) / 60));
  const session = `Your ${goal}-question session takes about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  const due = Math.max(0, Math.floor(a.dueCount) || 0);
  const body = due > 0
    ? `${due} review question${due === 1 ? ' is' : 's are'} due today. ${session}`
    : `${session} Open PassLane when it suits you.`;
  return { title: 'Daily CDL practice is ready', body };
}

/** '7:00 PM' */
export function formatTime(hour: number, minute: number): string {
  const t = normalizeTime(hour, minute);
  const suffix = t.hour < 12 ? 'AM' : 'PM';
  const h12 = t.hour % 12 === 0 ? 12 : t.hour % 12;
  return `${h12}:${String(t.minute).padStart(2, '0')} ${suffix}`;
}

/** Clamp to a valid time (hour 0-23, minute 0-59, integers). */
export function normalizeTime(hour: number, minute: number): { hour: number; minute: number } {
  const clamp = (v: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0);
  return { hour: clamp(hour, 23), minute: clamp(minute, 59) };
}
