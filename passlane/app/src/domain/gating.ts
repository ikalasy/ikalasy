// STUB (Worker 1 implements). Free/Plus rules exactly as SPEC.md "Monetisation".
import type { AccessDecision, Feature, Pack } from './types';
const NI = (): never => { throw new Error('not implemented'); };
export const FREE_PRACTICE_TEST_LIMIT = 1;
/**
 * Plus: everything allowed. Free: dailySession on a free pack only; practiceTest on a free pack
 * while freePracticeTestsUsed < 1 (reason 'freeTestUsed' after); examSimulator, missedReview,
 * aiExplain, topicPractice -> 'plusFeature'; anything on a non-free pack -> 'plusPack'.
 */
export function canAccess(a: { feature: Feature; pack: Pack; isPlus: boolean; freePracticeTestsUsed: number }): AccessDecision { return NI(); }
/** Packs the daily session may draw from: Plus -> the user's selected packs; free -> free packs only. */
export function studyPacks(a: { packs: Pack[]; selectedPackIds: string[]; isPlus: boolean }): Pack[] { return NI(); }
