// STUB (Worker 1 implements).
import type { CardState, Pack, Readiness, ReadinessBand } from './types';
const NI = (): never => { throw new Error('not implemented'); };
type Cards = Record<string, CardState>;
/** Per question: unseen 0, last answer wrong 0.15, else min(1, 0.4 + 0.15*box); score = mean*100 rounded. */
export function topicReadiness(pack: Pack, topicId: string, cards: Cards): Readiness { return NI(); }
export function packReadiness(pack: Pack, cards: Cards): Readiness { return NI(); }
/** 0 seen -> notStarted; <70 building; <85 nearlyReady; else ready. */
export function bandFor(score: number, seen: number): ReadinessBand { return NI(); }
/** Honest labels, never a guarantee: 'Not started' | 'Building' | 'Nearly ready' | 'Ready to test'. */
export function bandLabel(band: ReadinessBand): string { return NI(); }
