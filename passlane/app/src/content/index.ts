// STUB (Worker 2 implements). The only module screens use to reach content.
import type { Pack, Question } from '../domain/types';
const NI = (): never => { throw new Error('not implemented'); };
/** All bundled packs (real packs from ../content/packs when present, else fixtures), general knowledge first. Validated once. */
export function getPacks(): Pack[] { return NI(); }
export function getPack(packId: string): Pack | undefined { return NI(); }
export function getFreePack(): Pack { return NI(); }
export function findQuestion(questionId: string): { pack: Pack; question: Question } | undefined { return NI(); }
/** 'bundled' when real Team B packs were found at build time, 'fixture' otherwise. */
export function contentSource(): 'bundled' | 'fixture' { return NI(); }
