// Free/Plus rules exactly as SPEC.md "Monetisation". Pure.
import type { AccessDecision, Feature, Pack } from './types';

export const FREE_PRACTICE_TEST_LIMIT = 1;

const PLUS_FEATURES: readonly Feature[] = ['examSimulator', 'missedReview', 'aiExplain', 'topicPractice'];

/**
 * Plus: everything allowed. Free: dailySession on a free pack only; practiceTest on a free pack
 * while freePracticeTestsUsed < 1 (reason 'freeTestUsed' after); examSimulator, missedReview,
 * aiExplain, topicPractice -> 'plusFeature'; anything on a non-free pack -> 'plusPack'.
 *
 * Precedence for a free user: a non-free pack is reported as 'plusPack' before the feature check.
 */
export function canAccess(a: { feature: Feature; pack: Pack; isPlus: boolean; freePracticeTestsUsed: number }): AccessDecision {
  if (a.isPlus) return { allowed: true };
  if (!a.pack.free) return { allowed: false, reason: 'plusPack' };
  if (PLUS_FEATURES.includes(a.feature)) return { allowed: false, reason: 'plusFeature' };
  if (a.feature === 'practiceTest') {
    return a.freePracticeTestsUsed < FREE_PRACTICE_TEST_LIMIT
      ? { allowed: true }
      : { allowed: false, reason: 'freeTestUsed' };
  }
  if (a.feature === 'dailySession') return { allowed: true };
  return { allowed: false, reason: 'plusFeature' };
}

/**
 * Packs the daily session may draw from: Plus -> the user's selected packs; free -> free packs only.
 * A Plus user with no selected pack that exists falls back to the free packs, so the daily
 * session is never empty. Result keeps the order of `packs`.
 */
export function studyPacks(a: { packs: Pack[]; selectedPackIds: string[]; isPlus: boolean }): Pack[] {
  const free = a.packs.filter((p) => p.free);
  if (!a.isPlus) return free;
  const selected = a.packs.filter((p) => a.selectedPackIds.includes(p.packId));
  return selected.length > 0 ? selected : free;
}
