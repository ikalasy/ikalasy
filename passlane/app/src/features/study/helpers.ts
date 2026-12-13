/**
 * Pure presentation helpers for the study, result, progress and settings screens.
 * No React, no Expo, no domain stubs: everything here is unit-tested on its own.
 */
import type {
  AccessReason, DayKey, DayLog, ExplainResult, Feature, SessionMode, SessionSummary, StreakView,
} from '../../domain/types';

// ---------- session route params ----------

export type RunnerMode = Exclude<SessionMode, 'demo'>;
const RUNNER_MODES: readonly RunnerMode[] = ['daily', 'practice', 'exam', 'review', 'topic'];

export interface SessionParams { mode: RunnerMode; packId: string | null; topicId: string | null }

function firstParam(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && s.trim() !== '' ? s.trim() : null;
}

/** Reads `/session?mode=&packId=&topicId=`; unknown or missing mode falls back to 'daily'. */
export function parseSessionParams(raw: Record<string, string | string[] | undefined>): SessionParams {
  const m = firstParam(raw.mode);
  const mode = (RUNNER_MODES as readonly string[]).includes(m ?? '') ? (m as RunnerMode) : 'daily';
  return { mode, packId: firstParam(raw.packId), topicId: firstParam(raw.topicId) };
}

/** Gated feature behind each session mode. */
export function featureForMode(mode: RunnerMode): Feature {
  switch (mode) {
    case 'daily': return 'dailySession';
    case 'practice': return 'practiceTest';
    case 'exam': return 'examSimulator';
    case 'review': return 'missedReview';
    case 'topic': return 'topicPractice';
  }
}

/** Modes where the explanation is shown right after each answer (everything but the exam simulator). */
export function revealsAfterEachAnswer(mode: RunnerMode): boolean {
  return mode !== 'exam';
}

export function modeTitle(mode: RunnerMode): string {
  switch (mode) {
    case 'daily': return "Today's session";
    case 'practice': return 'Practice test';
    case 'exam': return 'Exam simulator';
    case 'review': return 'Missed questions';
    case 'topic': return 'Topic practice';
  }
}

/** Paywall route; `from` tells the paywall why it opened (see domain/pricing paywallContext). */
export function paywallHref(from: string): string {
  return `/paywall?from=${encodeURIComponent(from)}`;
}

/** Route for the honest daily-limit screen. */
export const LIMIT_HREF = '/limit';

/**
 * Where a refused feature goes: the daily cap opens the limit screen (when it resets, what
 * removes it); a locked pack, used-up free tests or a Full Unlock feature open the paywall saying
 * Full Unlock is enough; AI explain opens the paywall saying only Pro has it.
 */
export function gateHref(feature: Feature, reason: AccessReason): string {
  switch (reason) {
    case 'dailyCap': return LIMIT_HREF;
    case 'lockedPack': return paywallHref('lockedPack');
    case 'freeTestsUsed': return paywallHref('practiceTest');
    case 'proFeature': return paywallHref('aiExplain');
    case 'unlockFeature': return paywallHref(feature);
  }
}

/** Route that opens a session. */
export function sessionHref(mode: RunnerMode, packId?: string | null, topicId?: string | null): string {
  const q = [`mode=${mode}`];
  if (packId) q.push(`packId=${encodeURIComponent(packId)}`);
  if (topicId) q.push(`topicId=${encodeURIComponent(topicId)}`);
  return `/session?${q.join('&')}`;
}

// ---------- clock ----------

/** 3725 -> '62:05'; negative clamps to '0:00'. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/** Spoken form for screen readers: '12 minutes 5 seconds left'. */
export function spokenClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const parts: string[] = [];
  if (m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  if (r > 0 || m === 0) parts.push(`${r} ${r === 1 ? 'second' : 'seconds'}`);
  return `${parts.join(' ')} left`;
}

/**
 * Text for the polite live region of the exam clock. It only changes at a few milestones, so a
 * screen reader announces it then and stays quiet otherwise: every 10 minutes, then 5 min,
 * 1 min, 10 s and "Time is up".
 */
export function clockMilestone(remainingSeconds: number): string {
  const s = Math.floor(remainingSeconds);
  if (s <= 0) return 'Time is up';
  if (s <= 10) return '10 seconds left';
  if (s <= 60) return '1 minute left';
  if (s <= 300) return '5 minutes left';
  return `${Math.ceil(s / 600) * 10} minutes left`;
}

// ---------- streak / test date ----------

/** Words for the freeze state, so it is never shown only as a colour or icon. */
export function streakCaption(view: StreakView): string {
  if (view.freezeCoveringGap) return 'Freeze covered yesterday. Study today to keep the streak going.';
  if (view.current === 0) return view.freezeAvailable ? 'Start a streak today. 1 freeze available this week.' : 'Start a streak today.';
  const today = view.activeToday ? 'Done for today.' : 'Not studied yet today.';
  return `${today} ${view.freezeAvailable ? '1 freeze available this week.' : 'Freeze used this week.'}`;
}

export function streakUnit(n: number): string {
  return n === 1 ? 'day' : 'days';
}

/** null = no date set. */
export function testDateLabel(days: number | null): string {
  if (days === null) return 'No test date set';
  if (days < 0) return 'Test date has passed';
  if (days === 0) return 'Test is today';
  if (days === 1) return 'Test is tomorrow';
  return `${days} days until your test`;
}

// ---------- numbers ----------

export function percent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// ---------- results ----------

export interface Verdict {
  /** short sign text, e.g. 'PASS MARK MET' */
  sign: string;
  headline: string;
  detail: string;
  /** null for sessions without a pass mark */
  passed: boolean | null;
}

/** Honest verdict text. Never a guarantee about the real test. */
export function resultVerdict(s: Pick<SessionSummary, 'mode' | 'correct' | 'total' | 'passed' | 'requiredCorrect'>): Verdict {
  const score = `${s.correct} of ${s.total} correct`;
  if ((s.mode === 'practice' || s.mode === 'exam') && typeof s.passed === 'boolean' && typeof s.requiredCorrect === 'number') {
    const need = `You needed ${s.requiredCorrect} of ${s.total}.`;
    if (s.passed) {
      return { sign: 'Pass mark met', headline: score, detail: `${need} Keep practising until you feel ready on test day.`, passed: true };
    }
    const short = Math.max(0, s.requiredCorrect - s.correct);
    return {
      sign: 'Below pass mark', headline: score,
      detail: `${need} ${plural(short, 'more correct answer', 'more correct answers')} would have met it. Your missed questions will come back for review.`,
      passed: false,
    };
  }
  if (s.total === 0) return { sign: 'Session done', headline: 'No questions answered', detail: '', passed: null };
  const detail = s.correct === s.total
    ? 'Every answer right. These questions will come back later to make them stick.'
    : 'Missed questions come back in your next sessions.';
  return { sign: 'Session done', headline: score, detail, passed: null };
}

// ---------- activity strip ----------

export type DayStatus = 'studied' | 'freeze' | 'missed' | 'today' | 'before';

export interface DayCell { day: DayKey; status: DayStatus; answered: number; label: string }

const STATUS_WORDS: Record<DayStatus, string> = {
  studied: 'studied', freeze: 'covered by streak freeze', missed: 'no study',
  today: 'today, not studied yet', before: 'before you started',
};

/**
 * Status for each of `days` (oldest first, last one is today). Days before `firstDay` (the first
 * day with any activity) are 'before' so new users are not shown a wall of misses.
 */
export function activityCells(a: {
  days: DayKey[]; today: DayKey; dayLog: Record<DayKey, DayLog>; frozenDays: DayKey[];
}): DayCell[] {
  const active = Object.keys(a.dayLog).filter((d) => (a.dayLog[d]?.answered ?? 0) > 0 || (a.dayLog[d]?.sessions ?? 0) > 0);
  const firstDay = active.length ? active.sort()[0] : null;
  const frozen = new Set(a.frozenDays);
  return a.days.map((day) => {
    const log = a.dayLog[day];
    const answered = log?.answered ?? 0;
    let status: DayStatus;
    if (answered > 0 || (log?.sessions ?? 0) > 0) status = 'studied';
    else if (frozen.has(day)) status = 'freeze';
    else if (day === a.today) status = 'today';
    else if (firstDay === null || day < firstDay) status = 'before';
    else status = 'missed';
    const extra = status === 'studied' ? `, ${plural(answered, 'question', 'questions')}` : '';
    return { day, status, answered, label: `${day}: ${STATUS_WORDS[status]}${extra}` };
  });
}

// ---------- reminder time ----------

/** Step a time by `deltaMinutes`, wrapping around midnight. */
export function stepTime(hour: number, minute: number, deltaMinutes: number): { hour: number; minute: number } {
  const total = (((hour * 60 + minute + deltaMinutes) % 1440) + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

export const PRESET_TIMES: readonly { hour: number; minute: number }[] = [
  { hour: 7, minute: 0 }, { hour: 12, minute: 0 }, { hour: 18, minute: 0 }, { hour: 20, minute: 30 },
];

// ---------- AI explain ----------

export type ExplainView =
  | { kind: 'text'; text: string; remaining: string }
  | { kind: 'message'; text: string };

/** Calm inline copy for every explain outcome. */
export function explainView(r: ExplainResult): ExplainView {
  switch (r.status) {
    case 'ok':
      return { kind: 'text', text: r.explanation, remaining: `${r.remainingToday} left today` };
    case 'unavailable':
      return { kind: 'message', text: 'Not available right now. The explanation above still applies.' };
    case 'quotaReached':
      return { kind: 'message', text: "You've used today's alternative explanations. They reset tomorrow; the explanation above still applies." };
    case 'notEntitled':
      return { kind: 'message', text: 'This needs an active PassLane Pro subscription. If you just subscribed, try Restore purchases in Settings.' };
    case 'unknownQuestion':
      return { kind: 'message', text: "An alternative explanation isn't available for this question yet. The explanation above still applies." };
  }
}

/** Support mailbox for user reports (matches the Play listing contact in store/listing.md). */
export const SUPPORT_EMAIL = 'support@getpasslane.app';

/**
 * mailto: link that reports a bad AI-generated explanation (Google Play AI-generated content
 * policy: users must be able to flag offensive or wrong AI output). Prefilled with the question
 * id, the answer the user chose and the explanation text so support can reproduce it.
 */
export function reportExplanationMailto(a: { questionId: string; chosenIndex: number | null; explanation: string }): string {
  const subject = `PassLane: report AI explanation for ${a.questionId}`;
  const chosen = a.chosenIndex === null || a.chosenIndex < 0 ? 'none' : String(a.chosenIndex + 1);
  const body = [
    'What is wrong with this explanation? (wrong, unclear, offensive, other)',
    '',
    '',
    '---',
    `Question: ${a.questionId}`,
    `Answer chosen: ${chosen}`,
    'AI explanation shown:',
    a.explanation.length > 1500 ? `${a.explanation.slice(0, 1500)}...` : a.explanation,
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// ---------- free tier / limits ----------

export function freeTestLabel(used: number, limit: number): string {
  const left = Math.max(0, limit - used);
  if (left === 0) return `Free practice tests used (${limit} of ${limit}). Full Unlock, a one-time purchase, gives unlimited tests.`;
  return `${left} of ${limit} free practice tests left on General Knowledge. A test is used when you answer its first question.`;
}

/**
 * Whether a running session stops at the daily study cap. The cap is checked after the answer is
 * recorded (`capLeft` is the live value), so the question that hits the cap is still answered and
 * explained; then the next button finishes the session with a result for `stopAfter` questions.
 * Not a stop when the cap is hit on the last question anyway, or for modes without a cap (null).
 */
export function capStop(a: { capLeft: number | null; revealed: boolean; index: number; total: number }): { stop: boolean; stopAfter: number } {
  const stop = a.capLeft !== null && a.capLeft <= 0 && a.revealed && a.index < a.total - 1;
  return { stop, stopAfter: a.index + 1 };
}

/** Today screen line for the daily study cap; null = no cap (Pro). */
export function studyCapLabel(left: number | null, cap: number): string | null {
  if (left === null) return null;
  if (left <= 0) return `Daily limit reached: ${cap} of ${cap} study questions answered. It resets at midnight.`;
  return `${left} of ${cap} study questions left today. Practice tests do not count.`;
}
