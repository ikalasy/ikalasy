import type { Pack, Profile } from '../types';
import { daysUntilTest, PACK_IDS, recommendedPackIds } from '../plan';

const mk = (packId: string): Pack => ({
  packId, exam: 'cdl', title: packId, description: 'd', version: 1, free: false, passMark: 0.8, examQuestionCount: 1, topics: [], questions: [],
});
const all = Object.values(PACK_IDS).map(mk);
const profile = (over: Partial<Profile> = {}): Profile => ({ licenceClass: 'A', endorsements: [], testDate: null, dailyGoal: 10, ...over });

describe('recommendedPackIds', () => {
  it('maps licence classes', () => {
    expect(recommendedPackIds(profile({ licenceClass: 'A' }), all)).toEqual(['cdl-general-knowledge', 'cdl-air-brakes', 'cdl-combination-vehicles']);
    expect(recommendedPackIds(profile({ licenceClass: 'B' }), all)).toEqual(['cdl-general-knowledge', 'cdl-air-brakes']);
    expect(recommendedPackIds(profile({ licenceClass: 'C' }), all)).toEqual(['cdl-general-knowledge']);
  });
  it('maps endorsements', () => {
    expect(recommendedPackIds(profile({ licenceClass: 'C', endorsements: ['H'] }), all)).toEqual(['cdl-general-knowledge', 'cdl-hazardous-materials']);
    expect(recommendedPackIds(profile({ licenceClass: 'C', endorsements: ['N'] }), all)).toEqual(['cdl-general-knowledge', 'cdl-tanker-vehicles']);
    expect(recommendedPackIds(profile({ licenceClass: 'C', endorsements: ['P'] }), all)).toEqual(['cdl-general-knowledge', 'cdl-passenger-transport']);
    expect(recommendedPackIds(profile({ licenceClass: 'C', endorsements: ['S'] }), all)).toEqual(['cdl-general-knowledge', 'cdl-passenger-transport', 'cdl-school-bus']);
    expect(recommendedPackIds(profile({ licenceClass: 'C', endorsements: ['T'] }), all)).toEqual(['cdl-general-knowledge', 'cdl-doubles-triples']);
  });
  it('combines and dedupes', () => {
    const ids = recommendedPackIds(profile({ licenceClass: 'A', endorsements: ['T', 'S', 'P', 'H', 'N'] }), all);
    expect(ids[0]).toBe('cdl-general-knowledge');
    expect(ids).toHaveLength(8);
    expect(new Set(ids).size).toBe(8);
  });
  it('filters to available packs', () => {
    const available = [mk('cdl-general-knowledge'), mk('cdl-air-brakes')];
    expect(recommendedPackIds(profile({ licenceClass: 'A', endorsements: ['H'] }), available)).toEqual(['cdl-general-knowledge', 'cdl-air-brakes']);
    expect(recommendedPackIds(profile(), [])).toEqual([]);
  });
  it('null profile -> general knowledge only', () => {
    expect(recommendedPackIds(null, all)).toEqual(['cdl-general-knowledge']);
  });
});

describe('daysUntilTest', () => {
  it('counts whole days', () => {
    expect(daysUntilTest(null, '2026-12-12')).toBeNull();
    expect(daysUntilTest(profile(), '2026-12-12')).toBeNull();
    expect(daysUntilTest(profile({ testDate: '2026-12-12' }), '2026-12-12')).toBe(0);
    expect(daysUntilTest(profile({ testDate: '2027-01-02' }), '2026-12-12')).toBe(21);
    expect(daysUntilTest(profile({ testDate: '2026-12-01' }), '2026-12-12')).toBe(-11);
  });
});
