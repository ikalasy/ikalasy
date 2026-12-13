// Pure state transitions for everything persisted.
import type {
  CardState, DayKey, DayLog, Endorsement, LicenceClass, Profile, ProgressState, ReminderSettings,
  SessionSummary, StreakState, StudyCount, TestRecord, Tier,
} from './types';
import { recordStudyAnswer } from './limits';
import { scheduleAnswer } from './srs';
import { initialStreak, recordActivity } from './streak';
import { DEFAULT_REMINDER, normalizeTime } from './reminder';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const LICENCE_CLASSES: readonly LicenceClass[] = ['A', 'B', 'C'];
const ENDORSEMENTS: readonly Endorsement[] = ['H', 'N', 'P', 'S', 'T'];
const DAILY_GOALS = [5, 10, 20];
const DEFAULT_DAILY_GOAL = 10;

export function initialProgress(installId: string): ProgressState {
  return {
    schemaVersion: 1,
    installId,
    onboarded: false,
    paywallSeen: false,
    profile: null,
    cards: {},
    streak: initialStreak(),
    dayLog: {},
    tests: [],
    freePracticeTestsUsed: 0,
    studyCount: null,
    reminder: { ...DEFAULT_REMINDER },
  };
}

// ---- hydration helpers ----
function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isDay(v: unknown): v is DayKey {
  return typeof v === 'string' && DAY_RE.test(v);
}
function nonNegInt(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function hydrateProfile(v: unknown): Profile | null {
  if (!isObj(v)) return null;
  if (!LICENCE_CLASSES.includes(v.licenceClass as LicenceClass)) return null;
  const endorsements = Array.isArray(v.endorsements)
    ? [...new Set(v.endorsements.filter((e): e is Endorsement => ENDORSEMENTS.includes(e as Endorsement)))]
    : [];
  const dailyGoal = typeof v.dailyGoal === 'number' && DAILY_GOALS.includes(v.dailyGoal) ? v.dailyGoal : DEFAULT_DAILY_GOAL;
  return {
    licenceClass: v.licenceClass as LicenceClass,
    endorsements,
    testDate: isDay(v.testDate) ? v.testDate : null,
    dailyGoal,
  };
}

function hydrateCard(v: unknown): CardState | null {
  if (!isObj(v) || !isDay(v.dueDay) || !isDay(v.lastSeenDay)) return null;
  const box = typeof v.box === 'number' && Number.isFinite(v.box) ? Math.min(5, Math.max(1, Math.round(v.box))) : 1;
  const lapses = nonNegInt(v.lapses);
  return {
    box,
    dueDay: v.dueDay,
    lastSeenDay: v.lastSeenDay,
    seen: Math.max(1, nonNegInt(v.seen, 1)),
    correct: nonNegInt(v.correct),
    lapses,
    lastCorrect: typeof v.lastCorrect === 'boolean' ? v.lastCorrect : lapses === 0,
  };
}

function hydrateStreak(v: unknown): StreakState {
  if (!isObj(v)) return initialStreak();
  const current = nonNegInt(v.current);
  return {
    current,
    longest: Math.max(current, nonNegInt(v.longest)),
    lastActiveDay: isDay(v.lastActiveDay) ? v.lastActiveDay : null,
    lastFreezeWeek: isDay(v.lastFreezeWeek) ? v.lastFreezeWeek : null,
    frozenDays: Array.isArray(v.frozenDays) ? v.frozenDays.filter(isDay) : [],
  };
}

function hydrateDayLog(v: unknown): Record<DayKey, DayLog> {
  const out: Record<DayKey, DayLog> = {};
  if (!isObj(v)) return out;
  for (const [day, log] of Object.entries(v)) {
    if (!isDay(day) || !isObj(log)) continue;
    out[day] = { answered: nonNegInt(log.answered), correct: nonNegInt(log.correct), sessions: nonNegInt(log.sessions) };
  }
  return out;
}

function hydrateTest(v: unknown): TestRecord | null {
  if (!isObj(v)) return null;
  if (typeof v.id !== 'string' || (v.mode !== 'practice' && v.mode !== 'exam') || typeof v.packId !== 'string' || !isDay(v.day)) {
    return null;
  }
  return {
    id: v.id, mode: v.mode, packId: v.packId, day: v.day,
    correct: nonNegInt(v.correct), total: nonNegInt(v.total), passed: v.passed === true,
  };
}

function hydrateStudyCount(v: unknown): StudyCount | null {
  if (!isObj(v) || !isDay(v.day)) return null;
  return { day: v.day, answered: nonNegInt(v.answered) };
}

function hydrateReminder(v: unknown): ReminderSettings {
  if (!isObj(v)) return { ...DEFAULT_REMINDER };
  const t = normalizeTime(
    typeof v.hour === 'number' ? v.hour : DEFAULT_REMINDER.hour,
    typeof v.minute === 'number' ? v.minute : DEFAULT_REMINDER.minute,
  );
  return { enabled: v.enabled === true, hour: t.hour, minute: t.minute };
}

/**
 * Parse persisted JSON defensively: bad/missing/unknown-version data -> null (caller starts fresh);
 * fills defaults for missing fields. Saves from before the three-tier model (no `studyCount`,
 * `freePracticeTestsUsed` counted against a limit of 1) hydrate unchanged: the study count starts
 * at null (nothing counted today) and the used tests carry over against the new limit of 10.
 */
export function hydrateProgress(raw: unknown): ProgressState | null {
  if (!isObj(raw) || raw.schemaVersion !== 1) return null;
  if (typeof raw.installId !== 'string' || raw.installId.length === 0) return null;
  const cards: Record<string, CardState> = {};
  if (isObj(raw.cards)) {
    for (const [id, c] of Object.entries(raw.cards)) {
      const card = hydrateCard(c);
      if (card) cards[id] = card;
    }
  }
  const profile = hydrateProfile(raw.profile);
  return {
    schemaVersion: 1,
    installId: raw.installId,
    onboarded: raw.onboarded === true,
    paywallSeen: raw.paywallSeen === true,
    profile,
    cards,
    streak: hydrateStreak(raw.streak),
    dayLog: hydrateDayLog(raw.dayLog),
    tests: Array.isArray(raw.tests) ? raw.tests.map(hydrateTest).filter((t): t is TestRecord => t !== null) : [],
    freePracticeTestsUsed: nonNegInt(raw.freePracticeTestsUsed),
    studyCount: hydrateStudyCount(raw.studyCount),
    reminder: hydrateReminder(raw.reminder),
  };
}

// ---- transitions ----
export function completeOnboarding(state: ProgressState, profile: Profile): ProgressState {
  return { ...state, onboarded: true, profile: { ...profile, endorsements: [...profile.endorsements] } };
}

function emptyLog(): DayLog {
  return { answered: 0, correct: 0, sessions: 0 };
}

/**
 * Updates the card via srs.scheduleAnswer (capped by profile.testDate) and dayLog[today]. Does not
 * touch the streak. `opts.study` (daily, topic and review sessions) also counts the answer toward
 * the daily study cap; practice tests and the exam simulator pass false. The count is kept for
 * every tier, so it is right if a Pro subscription lapses later the same day.
 */
export function applyAnswer(state: ProgressState, questionId: string, correct: boolean, today: DayKey, opts: { study?: boolean } = {}): ProgressState {
  const card = scheduleAnswer(state.cards[questionId], correct, today, { testDay: state.profile?.testDate ?? null });
  const log = state.dayLog[today] ?? emptyLog();
  return {
    ...state,
    cards: { ...state.cards, [questionId]: card },
    dayLog: { ...state.dayLog, [today]: { ...log, answered: log.answered + 1, correct: log.correct + (correct ? 1 : 0) } },
    ...(opts.study ? { studyCount: recordStudyAnswer(state.studyCount, today) } : {}),
  };
}

/**
 * Called once when a session ends: dayLog sessions+1, streak.recordActivity, and for
 * practice/exam appends a TestRecord. Mode 'demo' changes nothing. Free practice tests are
 * counted by consumeFreePracticeTest when a test starts, not here (`tier` is kept for the
 * contract and is unused).
 */
export function completeSession(state: ProgressState, summary: SessionSummary, _tier: Tier): ProgressState {
  if (summary.mode === 'demo') return state;
  const day = summary.day;
  const log = state.dayLog[day] ?? emptyLog();
  const next: ProgressState = {
    ...state,
    dayLog: { ...state.dayLog, [day]: { ...log, sessions: log.sessions + 1 } },
    streak: recordActivity(state.streak, day),
  };
  if (summary.mode === 'practice' || summary.mode === 'exam') {
    const record: TestRecord = {
      id: summary.id, mode: summary.mode, packId: summary.packId, day,
      correct: summary.correct, total: summary.total, passed: summary.passed === true,
    };
    next.tests = [...state.tests, record];
  }
  return next;
}

/**
 * Spends one of the free tier's practice tests. Called when a free-tier user answers the first
 * question of a practice test, not when the test is completed: otherwise quitting (or closing the
 * app) just before the last question would hand out unlimited free tests.
 */
export function consumeFreePracticeTest(state: ProgressState): ProgressState {
  return { ...state, freePracticeTestsUsed: state.freePracticeTestsUsed + 1 };
}

export function setReminder(state: ProgressState, reminder: ReminderSettings): ProgressState {
  const t = normalizeTime(reminder.hour, reminder.minute);
  return { ...state, reminder: { enabled: reminder.enabled, hour: t.hour, minute: t.minute } };
}

export function markPaywallSeen(state: ProgressState): ProgressState {
  return state.paywallSeen ? state : { ...state, paywallSeen: true };
}

export interface CumulativeStats { answered: number; correct: number; accuracy: number; activeDays: number; sessions: number; mastered: number; testsTaken: number; testsPassed: number }

/** Totals for the progress screen. accuracy 0..1 (0 when nothing answered); mastered = cards with box >= 3. */
export function cumulativeStats(state: ProgressState): CumulativeStats {
  let answered = 0;
  let correct = 0;
  let sessions = 0;
  let activeDays = 0;
  for (const log of Object.values(state.dayLog)) {
    answered += log.answered;
    correct += log.correct;
    sessions += log.sessions;
    if (log.answered > 0 || log.sessions > 0) activeDays++;
  }
  return {
    answered,
    correct,
    accuracy: answered > 0 ? correct / answered : 0,
    activeDays,
    sessions,
    mastered: Object.values(state.cards).filter((c) => c.box >= 3).length,
    testsTaken: state.tests.length,
    testsPassed: state.tests.filter((t) => t.passed).length,
  };
}
