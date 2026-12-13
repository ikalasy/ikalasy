// Study plan from the onboarding profile. Pure.
import type { DayKey, Pack, Profile } from './types';
import { dayDiff } from './dates';

export const PACK_IDS = {
  general: 'cdl-general-knowledge', airBrakes: 'cdl-air-brakes', combination: 'cdl-combination-vehicles',
  hazmat: 'cdl-hazardous-materials', passenger: 'cdl-passenger-transport', tanker: 'cdl-tanker-vehicles',
  doublesTriples: 'cdl-doubles-triples', schoolBus: 'cdl-school-bus',
} as const;

/**
 * Pack ids this profile should study, general knowledge first, filtered to `available`.
 * A: general + air brakes + combination; B: general + air brakes; C: general.
 * H hazmat, N tanker, P passenger, S school bus (+passenger), T doubles/triples.
 */
export function recommendedPackIds(profile: Profile | null, available: Pack[]): string[] {
  const wanted: string[] = [PACK_IDS.general];
  if (profile) {
    if (profile.licenceClass === 'A') wanted.push(PACK_IDS.airBrakes, PACK_IDS.combination);
    if (profile.licenceClass === 'B') wanted.push(PACK_IDS.airBrakes);
    const e = new Set(profile.endorsements ?? []);
    if (e.has('H')) wanted.push(PACK_IDS.hazmat);
    if (e.has('N')) wanted.push(PACK_IDS.tanker);
    if (e.has('P') || e.has('S')) wanted.push(PACK_IDS.passenger);
    if (e.has('S')) wanted.push(PACK_IDS.schoolBus);
    if (e.has('T')) wanted.push(PACK_IDS.doublesTriples);
  }
  const have = new Set(available.map((p) => p.packId));
  return [...new Set(wanted)].filter((id) => have.has(id));
}

/** Whole days from today until the test (null when no date; 0 = today; negative = past). */
export function daysUntilTest(profile: Profile | null, today: DayKey): number | null {
  if (!profile || !profile.testDate) return null;
  return dayDiff(today, profile.testDate);
}
