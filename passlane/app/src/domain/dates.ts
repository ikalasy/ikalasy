// STUB (signatures are the contract; Worker 1 implements). Pure, no framework imports.
import type { DayKey } from './types';
const NI = (): never => { throw new Error('not implemented'); };
/** Local-time day key of a Date. */
export function toDayKey(date: Date): DayKey { return NI(); }
export function addDays(day: DayKey, n: number): DayKey { return NI(); }
/** b - a in whole days (positive when b is later). DST-safe. */
export function dayDiff(a: DayKey, b: DayKey): number { return NI(); }
/** DayKey of the Monday of the week containing `day`. */
export function weekKey(day: DayKey): DayKey { return NI(); }
