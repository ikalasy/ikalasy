/** Pure helpers and copy for the onboarding quiz, demo and paywall (Worker 3). */
import type { DayKey, Endorsement, LicenceClass, PlanId, PlanOffer, Profile } from '../../domain/types';

export const QUIZ_STEPS = 4;

export const CLASS_OPTIONS: { id: LicenceClass; label: string; description: string }[] = [
  { id: 'A', label: 'Class A', description: 'Tractor-trailers and other combinations over 26,000 lb.' },
  { id: 'B', label: 'Class B', description: 'Single vehicles over 26,000 lb, such as straight trucks and buses.' },
  { id: 'C', label: 'Class C', description: 'Smaller vehicles carrying 16 or more people or placarded hazmat.' },
];

export const ENDORSEMENT_OPTIONS: { id: Endorsement; label: string; description: string }[] = [
  { id: 'H', label: 'H: Hazardous materials', description: 'Placarded hazardous materials.' },
  { id: 'N', label: 'N: Tank vehicles', description: 'Liquids or gases in bulk tanks.' },
  { id: 'P', label: 'P: Passenger', description: 'Vehicles designed to carry 16 or more people.' },
  { id: 'S', label: 'S: School bus', description: 'School buses. Also needs the P endorsement.' },
  { id: 'T', label: 'T: Doubles and triples', description: 'Pulling two or three trailers.' },
];

export type DateChoice = 'none' | '1w' | '2w' | '1m' | '2m';
export const DATE_OPTIONS: { id: DateChoice; label: string; days: number | null }[] = [
  { id: 'none', label: 'Not booked yet', days: null },
  { id: '1w', label: 'In about 1 week', days: 7 },
  { id: '2w', label: 'In about 2 weeks', days: 14 },
  { id: '1m', label: 'In about 1 month', days: 30 },
  { id: '2m', label: 'In 2 months or more', days: 60 },
];

export const GOAL_OPTIONS: { goal: number; label: string; description: string }[] = [
  { goal: 5, label: '5 questions a day', description: 'About 2 minutes' },
  { goal: 10, label: '10 questions a day', description: 'About 3 minutes' },
  { goal: 20, label: '20 questions a day', description: 'About 6 minutes' },
];
export const DEFAULT_GOAL = 10;

export const ENDORSEMENT_ORDER: Endorsement[] = ['H', 'N', 'P', 'S', 'T'];

/**
 * Toggle an endorsement. Selecting S also selects P (school bus needs passenger); P cannot be
 * removed while S is selected. `autoAddedP` is true when this toggle added P for the user.
 */
export function toggleEndorsement(current: Endorsement[], e: Endorsement): { next: Endorsement[]; autoAddedP: boolean; blocked: boolean } {
  const set = new Set(current);
  let autoAddedP = false;
  let blocked = false;
  if (set.has(e)) {
    if (e === 'P' && set.has('S')) blocked = true;
    else set.delete(e);
  } else {
    set.add(e);
    if (e === 'S' && !set.has('P')) { set.add('P'); autoAddedP = true; }
  }
  return { next: ENDORSEMENT_ORDER.filter((x) => set.has(x)), autoAddedP, blocked };
}

/** Resolve a quick-pick to a DayKey using the given addDays implementation (domain/dates). */
export function resolveTestDate(choice: DateChoice, today: DayKey, addDays: (d: DayKey, n: number) => DayKey): DayKey | null {
  const opt = DATE_OPTIONS.find((o) => o.id === choice);
  if (!opt || opt.days === null) return null;
  return addDays(today, opt.days);
}

export interface QuizAnswers {
  licenceClass: LicenceClass | null;
  endorsements: Endorsement[];
  date: DateChoice | null;
  dailyGoal: number;
}

export const INITIAL_ANSWERS: QuizAnswers = { licenceClass: null, endorsements: [], date: null, dailyGoal: DEFAULT_GOAL };

/** Whether Continue is enabled on a step (0-based). Endorsements are optional. */
export function canContinue(step: number, a: QuizAnswers): boolean {
  if (step === 0) return a.licenceClass !== null;
  if (step === 1) return true;
  if (step === 2) return a.date !== null;
  if (step === 3) return GOAL_OPTIONS.some((g) => g.goal === a.dailyGoal);
  return false;
}

export function buildProfile(a: QuizAnswers, today: DayKey, addDays: (d: DayKey, n: number) => DayKey): Profile {
  if (!a.licenceClass) throw new Error('licence class missing');
  return {
    licenceClass: a.licenceClass,
    endorsements: [...a.endorsements],
    testDate: a.date ? resolveTestDate(a.date, today, addDays) : null,
    dailyGoal: a.dailyGoal,
  };
}

/** Honest one-liner about the test date for the plan summary. */
export function daysToTestLine(days: number | null): string {
  if (days === null) return 'No test date yet. You can add one later in Settings.';
  if (days < 0) return 'Your test date has passed. You can update it in Settings.';
  if (days === 0) return 'Your test is today.';
  if (days === 1) return 'Your test is tomorrow.';
  return `Your test is in ${days} days.`;
}

export function goalLine(goal: number): string {
  const opt = GOAL_OPTIONS.find((g) => g.goal === goal);
  return `${goal} questions a day${opt ? ` (${opt.description.toLowerCase()})` : ''}.`;
}

/** Offer for a plan, or undefined. */
export function offerFor(offers: PlanOffer[], plan: PlanId): PlanOffer | undefined {
  return offers.find((o) => o.plan === plan);
}

/** Pro plan to pre-select: annual when offered, else the first Pro plan. The one-time unlock is never a Pro plan. */
export function initialPlan(offers: PlanOffer[]): PlanId | null {
  if (offerFor(offers, 'annual')) return 'annual';
  return offers.find((o) => o.plan !== 'unlock')?.plan ?? null;
}

/** Where the paywall goes when it closes or after a purchase (navigation contract). */
export function paywallExit(from: string | string[] | undefined): 'tabs' | 'back' {
  const f = Array.isArray(from) ? from[0] : from;
  return f === 'onboarding' ? 'tabs' : 'back';
}

export const FREE_TIER_LINE = 'Free forever: the General Knowledge pack, 30 study questions a day and 10 practice tests, with ads.';
