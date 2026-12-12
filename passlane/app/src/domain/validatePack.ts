// STUB (Worker 1 implements).
import type { Pack } from './types';
const NI = (): never => { throw new Error('not implemented'); };
/** Returns human-readable problems; empty array = valid per SPEC.md pack contract. */
export function validatePack(raw: unknown): string[] { return NI(); }
/** Cross-pack checks: question ids unique across all packs, only cdl-general-knowledge is free. */
export function validatePackSet(packs: Pack[]): string[] { return NI(); }
