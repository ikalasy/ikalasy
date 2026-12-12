// STUB (Worker 1 implements).
import type { DayKey, Pack, Profile } from './types';
const NI = (): never => { throw new Error('not implemented'); };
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
export function recommendedPackIds(profile: Profile | null, available: Pack[]): string[] { return NI(); }
/** Whole days from today until the test (null when no date; 0 = today; negative = past). */
export function daysUntilTest(profile: Profile | null, today: DayKey): number | null { return NI(); }
