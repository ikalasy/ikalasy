import type { AccessDecision, Feature, Pack } from '../types';
import { canAccess, FREE_PRACTICE_TEST_LIMIT, studyPacks } from '../gating';

const mk = (packId: string, free: boolean): Pack => ({
  packId, exam: 'cdl', title: packId, description: 'd', version: 1, free, passMark: 0.8, examQuestionCount: 1, topics: [], questions: [],
});
const freePack = mk('cdl-general-knowledge', true);
const plusPack = mk('cdl-air-brakes', false);
const otherPlus = mk('cdl-hazardous-materials', false);

const FEATURES: Feature[] = ['dailySession', 'practiceTest', 'examSimulator', 'missedReview', 'aiExplain', 'topicPractice'];

function expected(feature: Feature, packFree: boolean, isPlus: boolean, used: number): AccessDecision {
  if (isPlus) return { allowed: true };
  if (!packFree) return { allowed: false, reason: 'plusPack' };
  if (feature === 'dailySession') return { allowed: true };
  if (feature === 'practiceTest') return used < 1 ? { allowed: true } : { allowed: false, reason: 'freeTestUsed' };
  return { allowed: false, reason: 'plusFeature' };
}

const table: Array<[Feature, boolean, boolean, number]> = [];
for (const f of FEATURES) for (const packFree of [true, false]) for (const isPlus of [true, false]) for (const used of [0, 1]) {
  table.push([f, packFree, isPlus, used]);
}

describe('canAccess', () => {
  it('has a free practice test limit of 1', () => {
    expect(FREE_PRACTICE_TEST_LIMIT).toBe(1);
  });
  it.each(table)('%s, free pack %p, plus %p, tests used %d', (feature, packFree, isPlus, used) => {
    const decision = canAccess({ feature, pack: packFree ? freePack : plusPack, isPlus, freePracticeTestsUsed: used });
    expect(decision).toEqual(expected(feature, packFree, isPlus, used));
  });
  it('spells out the key rules explicitly', () => {
    expect(canAccess({ feature: 'practiceTest', pack: freePack, isPlus: false, freePracticeTestsUsed: 0 })).toEqual({ allowed: true });
    expect(canAccess({ feature: 'practiceTest', pack: freePack, isPlus: false, freePracticeTestsUsed: 3 }).reason).toBe('freeTestUsed');
    expect(canAccess({ feature: 'examSimulator', pack: freePack, isPlus: false, freePracticeTestsUsed: 0 }).reason).toBe('plusFeature');
    expect(canAccess({ feature: 'dailySession', pack: plusPack, isPlus: false, freePracticeTestsUsed: 0 }).reason).toBe('plusPack');
    expect(canAccess({ feature: 'aiExplain', pack: plusPack, isPlus: true, freePracticeTestsUsed: 9 })).toEqual({ allowed: true });
  });
});

describe('studyPacks', () => {
  const packs = [freePack, plusPack, otherPlus];
  it('free users get free packs only, whatever they selected', () => {
    expect(studyPacks({ packs, selectedPackIds: ['cdl-air-brakes'], isPlus: false })).toEqual([freePack]);
    expect(studyPacks({ packs, selectedPackIds: [], isPlus: false })).toEqual([freePack]);
  });
  it('Plus users get their selected packs in pack order', () => {
    expect(studyPacks({ packs, selectedPackIds: ['cdl-hazardous-materials', 'cdl-air-brakes'], isPlus: true })).toEqual([plusPack, otherPlus]);
    expect(studyPacks({ packs, selectedPackIds: ['cdl-general-knowledge'], isPlus: true })).toEqual([freePack]);
  });
  it('Plus users with no valid selection fall back to the free packs', () => {
    expect(studyPacks({ packs, selectedPackIds: [], isPlus: true })).toEqual([freePack]);
    expect(studyPacks({ packs, selectedPackIds: ['missing'], isPlus: true })).toEqual([freePack]);
  });
});
