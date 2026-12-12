// STUB (Worker 2 implements). Opt-in, at most one local notification a day, at the user's time.
import type { ReminderSettings } from '../domain/types';
const NI = (): never => { throw new Error('not implemented'); };
/** Asks permission only when enabling. Cancels any existing PassLane reminder first so there is never more than one. */
export function applyReminder(reminder: ReminderSettings, copy: { title: string; body: string }): Promise<{ ok: boolean; reason?: 'denied' | 'unsupported' }> { return NI(); }
export function cancelReminder(): Promise<void> { return NI(); }
