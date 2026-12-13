// Pure day arithmetic on 'YYYY-MM-DD' keys. Pure, no framework imports.
// Day keys are calendar dates, so arithmetic is done on UTC midnights: no DST effects.
import type { DayKey } from './types';

const MS_PER_DAY = 86_400_000;

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

function parse(day: DayKey): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) throw new Error(`invalid DayKey: ${String(day)}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatUtc(ms: number): DayKey {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Local-time day key of a Date. */
export function toDayKey(date: Date): DayKey {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(day: DayKey, n: number): DayKey {
  return formatUtc(parse(day) + Math.trunc(n) * MS_PER_DAY);
}

/** b - a in whole days (positive when b is later). DST-safe. */
export function dayDiff(a: DayKey, b: DayKey): number {
  return Math.round((parse(b) - parse(a)) / MS_PER_DAY);
}

/** DayKey of the Monday of the week containing `day`. */
export function weekKey(day: DayKey): DayKey {
  const ms = parse(day);
  const dow = new Date(ms).getUTCDay(); // 0 = Sunday
  const sinceMonday = (dow + 6) % 7;
  return formatUtc(ms - sinceMonday * MS_PER_DAY);
}
