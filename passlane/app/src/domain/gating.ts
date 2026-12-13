// Free / Full Unlock / Pro rules exactly as SPEC.md "Monetisation" and "Limits". Pure.
//
//   free    General Knowledge only; daily session and topic sessions (study mode) capped at
//           DAILY_STUDY_CAP answers per local day; FREE_PRACTICE_TEST_LIMIT practice tests in
//           total; no exam simulator, no missed-question review, no AI explain.
//   unlock  every pack, unlimited practice tests, exam simulator, missed-question review; study
//           mode still capped; no AI explain.
//   pro     everything, no cap.
//
// Practice tests and the exam simulator never count toward (or are blocked by) the study cap.
import { DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT, tierHasStudyCap } from './limits';
import type { AccessDecision, AccessReason, Feature, Pack, Tier } from './types';

export { DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT };

/** Features gated by the daily study cap. */
const STUDY_FEATURES: readonly Feature[] = ['dailySession', 'topicPractice', 'missedReview'];
/** Features Full Unlock (and Pro) open; free users are refused with 'unlockFeature'. */
const UNLOCK_FEATURES: readonly Feature[] = ['examSimulator', 'missedReview'];

export function hasUnlock(tier: Tier): boolean {
  return tier === 'unlock' || tier === 'pro';
}

/**
 * Access decision for one feature on one pack.
 *
 * Precedence: AI explain needs Pro whatever the pack ('proFeature'); then, on the free tier, a
 * non-free pack is 'lockedPack', the exam simulator and missed review are 'unlockFeature' and an
 * 11th practice test is 'freeTestsUsed'; last, study features hit 'dailyCap' when the user has
 * answered DAILY_STUDY_CAP study questions today (free and unlock only). `studyAnsweredToday`
 * defaults to 0 (callers that only need the pack/feature check may omit it).
 */
export function canAccess(a: {
  feature: Feature; pack: Pack; tier: Tier; freePracticeTestsUsed: number; studyAnsweredToday?: number;
}): AccessDecision {
  const deny = (reason: AccessReason): AccessDecision => ({ allowed: false, reason });
  if (a.tier === 'pro') return { allowed: true };
  if (a.feature === 'aiExplain') return deny('proFeature');
  if (a.tier === 'free') {
    if (!a.pack.free) return deny('lockedPack');
    if (UNLOCK_FEATURES.includes(a.feature)) return deny('unlockFeature');
    if (a.feature === 'practiceTest' && a.freePracticeTestsUsed >= FREE_PRACTICE_TEST_LIMIT) return deny('freeTestsUsed');
  }
  if (STUDY_FEATURES.includes(a.feature) && tierHasStudyCap(a.tier) && (a.studyAnsweredToday ?? 0) >= DAILY_STUDY_CAP) {
    return deny('dailyCap');
  }
  return { allowed: true };
}

/** The cheapest tier that removes a refusal: Full Unlock is enough for everything but AI explain and the daily cap. */
export function tierThatRemoves(reason: AccessReason): 'unlock' | 'pro' {
  return reason === 'proFeature' || reason === 'dailyCap' ? 'pro' : 'unlock';
}

/**
 * Packs the daily session may draw from: unlock/Pro -> the user's selected packs; free -> free
 * packs only. A paying user with no selected pack that exists falls back to the free packs, so
 * the daily session is never empty. Result keeps the order of `packs`.
 */
export function studyPacks(a: { packs: Pack[]; selectedPackIds: string[]; tier: Tier }): Pack[] {
  const free = a.packs.filter((p) => p.free);
  if (!hasUnlock(a.tier)) return free;
  const selected = a.packs.filter((p) => a.selectedPackIds.includes(p.packId));
  return selected.length > 0 ? selected : free;
}
