// STUB (Worker 1 implements).
export type Rng = () => number; // [0,1)
const NI = (): never => { throw new Error('not implemented'); };
/** Deterministic seeded generator (e.g. mulberry32). */
export function createRng(seed: number): Rng { return NI(); }
/** Non-mutating Fisher-Yates. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] { return NI(); }
