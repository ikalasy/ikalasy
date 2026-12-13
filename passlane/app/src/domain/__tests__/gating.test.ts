import type { AccessDecision, Feature, Pack, Tier } from '../types';
import { canAccess, DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT, hasUnlock, studyPacks, tierThatRemoves } from '../gating';

const mk = (packId: string, free: boolean): Pack => ({
  packId, exam: 'cdl', title: packId, description: 'd', version: 1, free, passMark: 0.8, examQuestionCount: 1, topics: [], questions: [],
});
const freePack = mk('cdl-general-knowledge', true);
const paidPack = mk('cdl-air-brakes', false);
const otherPaid = mk('cdl-hazardous-materials', false);

const FEATURES: Feature[] = ['dailySession', 'practiceTest', 'examSimulator', 'missedReview', 'aiExplain', 'topicPractice'];
const TIERS: Tier[] = ['free', 'unlock', 'pro'];
const STUDY: Feature[] = ['dailySession', 'topicPractice', 'missedReview'];

/** The SPEC rules written out independently of the implementation. */
function expected(feature: Feature, packFree: boolean, tier: Tier, used: number, studied: number): AccessDecision {
  if (tier === 'pro') return { allowed: true };
  if (feature === 'aiExplain') return { allowed: false, reason: 'proFeature' };
  if (tier === 'free') {
    if (!packFree) return { allowed: false, reason: 'lockedPack' };
    if (feature === 'examSimulator' || feature === 'missedReview') return { allowed: false, reason: 'unlockFeature' };
    if (feature === 'practiceTest' && used >= 10) return { allowed: false, reason: 'freeTestsUsed' };
  }
  if (STUDY.includes(feature) && studied >= 30) return { allowed: false, reason: 'dailyCap' };
  return { allowed: true };
}

const table: [Feature, boolean, Tier, number, number][] = [];
for (const f of FEATURES) for (const packFree of [true, false]) for (const tier of TIERS) for (const used of [0, 9, 10, 11]) for (const studied of [0, 29, 30, 31]) {
  table.push([f, packFree, tier, used, studied]);
}

describe('limits', () => {
  it('match SPEC.md: 10 free practice tests, 30 study questions a day', () => {
    expect(FREE_PRACTICE_TEST_LIMIT).toBe(10);
    expect(DAILY_STUDY_CAP).toBe(30);
  });
});

describe('canAccess', () => {
  it.each(table)('%s, free pack %p, tier %s, tests used %d, studied today %d', (feature, packFree, tier, used, studied) => {
    const decision = canAccess({ feature, pack: packFree ? freePack : paidPack, tier, freePracticeTestsUsed: used, studyAnsweredToday: studied });
    expect(decision).toEqual(expected(feature, packFree, tier, used, studied));
  });

  it('free: General Knowledge study and topic sessions, 10 practice tests, nothing else', () => {
    const base = { pack: freePack, tier: 'free' as const, freePracticeTestsUsed: 0 };
    expect(canAccess({ ...base, feature: 'dailySession' })).toEqual({ allowed: true });
    expect(canAccess({ ...base, feature: 'topicPractice' })).toEqual({ allowed: true });
    expect(canAccess({ ...base, feature: 'practiceTest', freePracticeTestsUsed: 9 })).toEqual({ allowed: true });
    expect(canAccess({ ...base, feature: 'practiceTest', freePracticeTestsUsed: 10 }).reason).toBe('freeTestsUsed');
    expect(canAccess({ ...base, feature: 'examSimulator' }).reason).toBe('unlockFeature');
    expect(canAccess({ ...base, feature: 'missedReview' }).reason).toBe('unlockFeature');
    expect(canAccess({ ...base, feature: 'aiExplain' }).reason).toBe('proFeature');
    expect(canAccess({ ...base, feature: 'dailySession', pack: paidPack }).reason).toBe('lockedPack');
    expect(canAccess({ ...base, feature: 'topicPractice', pack: paidPack }).reason).toBe('lockedPack');
  });

  it('unlock: every pack, unlimited tests, exam and review; still capped; no AI explain', () => {
    const base = { tier: 'unlock' as const, freePracticeTestsUsed: 500 };
    for (const pack of [freePack, paidPack]) {
      for (const feature of ['practiceTest', 'examSimulator', 'missedReview', 'dailySession', 'topicPractice'] as Feature[]) {
        expect(canAccess({ ...base, pack, feature })).toEqual({ allowed: true });
      }
      expect(canAccess({ ...base, pack, feature: 'aiExplain' }).reason).toBe('proFeature');
      expect(canAccess({ ...base, pack, feature: 'dailySession', studyAnsweredToday: 30 }).reason).toBe('dailyCap');
      expect(canAccess({ ...base, pack, feature: 'missedReview', studyAnsweredToday: 30 }).reason).toBe('dailyCap');
    }
  });

  it('practice tests and the exam simulator never count against (or are blocked by) the daily cap', () => {
    for (const tier of ['free', 'unlock'] as Tier[]) {
      expect(canAccess({ feature: 'practiceTest', pack: freePack, tier, freePracticeTestsUsed: 0, studyAnsweredToday: 999 })).toEqual({ allowed: true });
    }
    expect(canAccess({ feature: 'examSimulator', pack: paidPack, tier: 'unlock', freePracticeTestsUsed: 0, studyAnsweredToday: 999 })).toEqual({ allowed: true });
  });

  it('pro: everything, no cap', () => {
    for (const feature of FEATURES) {
      expect(canAccess({ feature, pack: paidPack, tier: 'pro', freePracticeTestsUsed: 99, studyAnsweredToday: 999 })).toEqual({ allowed: true });
    }
  });

  it('the cap defaults to not reached when the caller omits the study count', () => {
    expect(canAccess({ feature: 'dailySession', pack: freePack, tier: 'free', freePracticeTestsUsed: 0 })).toEqual({ allowed: true });
  });

  it('reports a locked pack before the cap (Full Unlock is the honest answer there)', () => {
    expect(canAccess({ feature: 'topicPractice', pack: paidPack, tier: 'free', freePracticeTestsUsed: 0, studyAnsweredToday: 30 }).reason).toBe('lockedPack');
  });
});

describe('tierThatRemoves', () => {
  it('says Full Unlock is enough except for AI explain and the daily cap', () => {
    expect(tierThatRemoves('lockedPack')).toBe('unlock');
    expect(tierThatRemoves('unlockFeature')).toBe('unlock');
    expect(tierThatRemoves('freeTestsUsed')).toBe('unlock');
    expect(tierThatRemoves('proFeature')).toBe('pro');
    expect(tierThatRemoves('dailyCap')).toBe('pro');
  });
  it('pro implies unlock', () => {
    expect(hasUnlock('pro')).toBe(true);
    expect(hasUnlock('unlock')).toBe(true);
    expect(hasUnlock('free')).toBe(false);
  });
});

describe('studyPacks', () => {
  const packs = [freePack, paidPack, otherPaid];
  it('free users get free packs only, whatever they selected', () => {
    expect(studyPacks({ packs, selectedPackIds: ['cdl-air-brakes'], tier: 'free' })).toEqual([freePack]);
    expect(studyPacks({ packs, selectedPackIds: [], tier: 'free' })).toEqual([freePack]);
  });
  it.each(['unlock', 'pro'] as Tier[])('%s users get their selected packs in pack order', (tier) => {
    expect(studyPacks({ packs, selectedPackIds: ['cdl-hazardous-materials', 'cdl-air-brakes'], tier })).toEqual([paidPack, otherPaid]);
    expect(studyPacks({ packs, selectedPackIds: ['cdl-general-knowledge'], tier })).toEqual([freePack]);
  });
  it.each(['unlock', 'pro'] as Tier[])('%s users with no valid selection fall back to the free packs', (tier) => {
    expect(studyPacks({ packs, selectedPackIds: [], tier })).toEqual([freePack]);
    expect(studyPacks({ packs, selectedPackIds: ['missing'], tier })).toEqual([freePack]);
  });
});
