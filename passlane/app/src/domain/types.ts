/**
 * Shared types for PassLane. CONTRACT FILE: owned by the lead (Master Engineer A).
 * Workers must not change or remove existing fields; if you need an addition, add an
 * optional field and say so in your report.
 */

/** Local calendar day, 'YYYY-MM-DD'. All day arithmetic goes through domain/dates.ts. */
export type DayKey = string;

// ---- Content packs (schema in ../../../SPEC.md) ----
export interface Topic { id: string; title: string }
export interface Question {
  id: string;
  topicId: string;
  prompt: string;
  choices: string[]; // 3 or 4
  answerIndex: number;
  explanation: string;
  source: string;
}
export interface Pack {
  packId: string;
  exam: string;
  title: string;
  description: string;
  version: number;
  free: boolean;
  passMark: number; // 0..1
  examQuestionCount: number;
  topics: Topic[];
  questions: Question[];
}

// ---- Spaced repetition ----
export interface CardState {
  /** Leitner box 1..5. Wrong answer -> 1. */
  box: number;
  dueDay: DayKey;
  lastSeenDay: DayKey;
  seen: number;
  correct: number;
  /** number of times answered wrong */
  lapses: number;
  lastCorrect: boolean;
}

// ---- Streak ----
export interface StreakState {
  current: number;
  longest: number;
  lastActiveDay: DayKey | null;
  /** weekKey (Monday DayKey) of the week in which the automatic freeze was last used */
  lastFreezeWeek: DayKey | null;
  /** days that were covered by a freeze (for the calendar on the progress screen) */
  frozenDays: DayKey[];
}
export interface StreakView {
  /** streak length to display today (0 if broken) */
  current: number;
  longest: number;
  activeToday: boolean;
  /** true when yesterday was missed and the weekly freeze is (or will be) covering it */
  freezeCoveringGap: boolean;
  /** true if the automatic freeze has not been used in the current week */
  freezeAvailable: boolean;
}

// ---- User profile from onboarding ----
export type LicenceClass = 'A' | 'B' | 'C';
/** H hazmat, N tanker, P passenger, S school bus, T doubles/triples */
export type Endorsement = 'H' | 'N' | 'P' | 'S' | 'T';
export interface Profile {
  licenceClass: LicenceClass;
  endorsements: Endorsement[];
  /** null = "not booked yet" */
  testDate: DayKey | null;
  /** questions per daily session: 5, 10 or 20 */
  dailyGoal: number;
}

// ---- Sessions and results ----
export type SessionMode = 'daily' | 'practice' | 'exam' | 'review' | 'topic' | 'demo';
export interface AnswerRecord { questionId: string; chosenIndex: number | null; correct: boolean }
export interface TopicScore { topicId: string; correct: number; total: number }
export interface SessionSummary {
  id: string;
  mode: SessionMode;
  packId: string;
  /** title to show on the result/share card, e.g. pack or topic title */
  title: string;
  day: DayKey;
  correct: number;
  total: number;
  /** true when the session stopped early because the daily study limit was reached */
  endedByCap?: boolean;
  /** only for practice/exam: pass mark of the pack and whether it was met */
  passMark?: number;
  passed?: boolean;
  requiredCorrect?: number;
  byTopic: TopicScore[];
  answers: AnswerRecord[];
}
/** Compact persisted record of a finished practice test / exam. */
export interface TestRecord {
  id: string; mode: 'practice' | 'exam'; packId: string; day: DayKey;
  correct: number; total: number; passed: boolean;
}

export interface DayLog { answered: number; correct: number; sessions: number }
/**
 * Study-mode answers (daily, topic, missed review) counted against the daily study cap. Only the
 * latest local day is kept; practice tests and the exam simulator never count.
 */
export interface StudyCount { day: DayKey; answered: number }
export interface ReminderSettings { enabled: boolean; hour: number; minute: number }

/** Everything persisted on the device (single JSON blob, no account, no backend). */
export interface ProgressState {
  schemaVersion: 1;
  installId: string;
  onboarded: boolean;
  paywallSeen: boolean;
  profile: Profile | null;
  cards: Record<string, CardState>;
  streak: StreakState;
  dayLog: Record<DayKey, DayLog>;
  tests: TestRecord[];
  /** practice tests started while on the free tier (spent on the first answer; the free tier allows 10) */
  freePracticeTestsUsed: number;
  /** study answers counted toward the daily cap; null until the first study answer (older saves lack it) */
  studyCount: StudyCount | null;
  reminder: ReminderSettings;
}

// ---- Gating ----
export type Feature =
  | 'dailySession' | 'practiceTest' | 'examSimulator' | 'missedReview' | 'aiExplain' | 'topicPractice';
/**
 * Why access was refused (undefined when allowed):
 *   lockedPack     a pack other than General Knowledge on the free tier (Full Unlock opens it)
 *   unlockFeature  exam simulator / missed review on the free tier (Full Unlock opens it)
 *   freeTestsUsed  the 10 free practice tests are spent (Full Unlock opens unlimited tests)
 *   proFeature     AI explain without Pro (only Pro opens it)
 *   dailyCap       the daily study limit is reached (only Pro removes it; it resets at midnight)
 */
export type AccessReason = 'lockedPack' | 'unlockFeature' | 'freeTestsUsed' | 'proFeature' | 'dailyCap';
export interface AccessDecision {
  allowed: boolean;
  reason?: AccessReason;
}

// ---- Readiness ----
export type ReadinessBand = 'notStarted' | 'building' | 'nearlyReady' | 'ready';
export interface Readiness {
  /** 0..100 integer */
  score: number;
  band: ReadinessBand;
  /** questions answered at least once / total */
  seen: number;
  total: number;
}

// ---- Billing ----
/** free; Full Unlock (one-time, entitlement `unlock`); PassLane Pro (subscription, entitlement `pro`, implies unlock). */
export type Tier = 'free' | 'unlock' | 'pro';
/** 'annual' and 'monthly' are the Pro subscriptions; 'unlock' is the one-time Full Unlock. */
export type PlanId = 'annual' | 'monthly' | 'unlock';
export interface PlanOffer {
  plan: PlanId;
  productId: string; // passlane_pro_annual | passlane_pro_monthly | passlane_full_unlock
  /** numeric price in major units, e.g. 39.99 */
  price: number;
  currencyCode: string; // 'USD'
  /** localized display string from the store, e.g. '$39.99' */
  priceString: string;
  /** 7 for annual, 0 for monthly and for the one-time unlock */
  trialDays: number;
}
export type PurchaseResult =
  | { status: 'purchased' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export interface BillingService {
  init(): Promise<void>;
  /** RevenueCat app user id; used as the Bearer token for the AI proxy */
  getAppUserId(): Promise<string>;
  getOffers(): Promise<PlanOffer[]>;
  /** current tier from the store's active entitlements (pro wins over unlock) */
  getTier(): Promise<Tier>;
  purchase(productId: string): Promise<PurchaseResult>;
  /** restores purchases (the one-time unlock and any active Pro subscription); returns the tier afterwards */
  restore(): Promise<Tier>;
  /** returns unsubscribe */
  onEntitlementChange(cb: (tier: Tier) => void): () => void;
}

// ---- AI explain ----
export type ExplainResult =
  | { status: 'ok'; explanation: string; remainingToday: number }
  | { status: 'unavailable' }      // no proxy URL, offline, timeout, 5xx, malformed body
  | { status: 'notEntitled' }      // 401
  | { status: 'quotaReached' }     // 429
  | { status: 'unknownQuestion' }; // 400
