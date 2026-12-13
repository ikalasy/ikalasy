// Daily study cap and free practice-test allowance, exactly as SPEC.md "Monetisation" and
// "Limits". Pure: every function takes the day key / Date it needs, nothing reads the clock.
import { addDays, toDayKey } from './dates';
import type { DayKey, SessionMode, StudyCount, Tier } from './types';

/** Study-mode questions (daily, topic, missed review) a free or Full Unlock user may answer per local day. */
export const DAILY_STUDY_CAP = 30;
/** Practice tests a free user may start in total (a test is spent on its first answer). */
export const FREE_PRACTICE_TEST_LIMIT = 10;

/** Modes whose answers count toward the daily study cap. Practice tests, the exam simulator and the demo never do. */
export function countsTowardStudyCap(mode: SessionMode): boolean {
  return mode === 'daily' || mode === 'topic' || mode === 'review';
}

/** Whether a tier has the daily study cap (free and Full Unlock do; Pro does not). */
export function tierHasStudyCap(tier: Tier): boolean {
  return tier !== 'pro';
}

/**
 * Study answers already counted for `today`.
 *   - nothing stored, or the stored day is before today (a new local day): 0
 *   - same day: the stored count
 *   - stored day is AFTER today (the clock was moved backwards, or the user crossed time zones
 *     westwards after midnight): the stored count. Turning the clock back never hands out a
 *     fresh allowance; the count resets once the local day passes the stored day.
 */
export function studyAnsweredToday(count: StudyCount | null | undefined, today: DayKey): number {
  if (!count) return 0;
  if (today > count.day) return 0;
  return count.answered;
}

/** Records one study answer. Keeps the later of the stored day and today (see studyAnsweredToday). */
export function recordStudyAnswer(count: StudyCount | null | undefined, today: DayKey): StudyCount {
  if (!count || today > count.day) return { day: today, answered: 1 };
  return { day: count.day, answered: count.answered + 1 };
}

/** Study questions left today: null = unlimited (Pro); otherwise 0..DAILY_STUDY_CAP. */
export function studyCapLeft(a: { tier: Tier; count: StudyCount | null | undefined; today: DayKey }): number | null {
  if (!tierHasStudyCap(a.tier)) return null;
  return Math.max(0, DAILY_STUDY_CAP - studyAnsweredToday(a.count, a.today));
}

/** Free practice tests left (free tier only). */
export function freePracticeTestsLeft(used: number): number {
  return Math.max(0, FREE_PRACTICE_TEST_LIMIT - Math.max(0, Math.floor(used)));
}

/** Start of a local calendar day (local midnight; on a DST day without a midnight, the first instant of that day). */
export function localMidnight(day: DayKey): Date {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d, 0, 0, 0, 0);
  // Some zones skip midnight on their DST day (the clock jumps 00:00 -> 01:00); the Date
  // constructor then lands on the previous day's 23:00 in some engines. Walk forward to the day.
  for (let i = 0; i < 16 && toDayKey(date) < day; i++) date.setTime(date.getTime() + 15 * 60_000);
  return date;
}

/**
 * When the cap resets: the local midnight that starts the day after the counted day (or after
 * today, whichever is later). With the clock moved backwards that is later than tonight.
 */
export function studyCapResetsAt(count: StudyCount | null | undefined, now: Date): Date {
  const today = toDayKey(now);
  const base = count && count.day > today ? count.day : today;
  return localMidnight(addDays(base, 1));
}

/** '3 hours 20 minutes', '45 minutes', 'less than a minute'. Rounded up to the minute. */
export function durationWords(ms: number): string {
  const totalMin = Math.ceil(Math.max(0, ms) / 60_000);
  if (totalMin <= 0) return 'less than a minute';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

/** Honest copy for the screen that stops the user at the daily study cap. */
export interface CapCopy { title: string; limit: string; reset: string; remove: string; keep: string }

export function studyCapCopy(a: { tier: Tier; count: StudyCount | null | undefined; now: Date; freeTestsLeft?: number }): CapCopy {
  const resetAt = studyCapResetsAt(a.count, a.now);
  const inWords = durationWords(resetAt.getTime() - a.now.getTime());
  const tests = a.tier === 'free'
    ? `Practice tests do not count toward this limit (${a.freeTestsLeft ?? 0} of ${FREE_PRACTICE_TEST_LIMIT} free tests left).`
    : 'Practice tests and the exam simulator do not count toward this limit.';
  return {
    title: 'Daily study limit reached',
    limit: `You have answered ${DAILY_STUDY_CAP} study questions today, the daily limit on the ${a.tier === 'unlock' ? 'Full Unlock' : 'free'} plan. ${tests}`,
    reset: `Study questions reset at midnight, your local time (in about ${inWords}).`,
    remove: a.tier === 'unlock'
      ? 'PassLane Pro removes the daily limit. Full Unlock, which you already have, keeps it.'
      : 'PassLane Pro removes the daily limit. Full Unlock does not remove it.',
    keep: 'Your answers, streak and progress are kept. Questions you answered today stay reviewable, and missed questions come back in tomorrow’s session.',
  };
}
