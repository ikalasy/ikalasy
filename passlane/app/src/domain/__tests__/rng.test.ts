import { createRng, shuffle } from '../rng';

describe('createRng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const xs = Array.from({ length: 20 }, () => a());
    const ys = Array.from({ length: 20 }, () => b());
    expect(xs).toEqual(ys);
  });
  it('differs between seeds', () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });
  it('stays in [0, 1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const x = r();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });
  it('is roughly uniform', () => {
    const r = createRng(123);
    const buckets = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) buckets[Math.floor(r() * 4)]++;
    for (const b of buckets) expect(b).toBeGreaterThan(800);
  });
});

describe('shuffle', () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it('does not mutate and keeps every item', () => {
    const copy = [...items];
    const out = shuffle(items, createRng(5));
    expect(items).toEqual(copy);
    expect([...out].sort((a, b) => a - b)).toEqual(items);
    expect(out).not.toBe(items);
  });
  it('is deterministic for a seed and changes order for some seed', () => {
    expect(shuffle(items, createRng(9))).toEqual(shuffle(items, createRng(9)));
    expect(shuffle(items, createRng(9))).not.toEqual(items);
  });
  it('handles empty and single arrays', () => {
    expect(shuffle([], createRng(1))).toEqual([]);
    expect(shuffle(['a'], createRng(1))).toEqual(['a']);
  });
  it('tolerates an rng that returns values close to 1', () => {
    expect(shuffle([1, 2, 3], () => 0.9999999999).sort()).toEqual([1, 2, 3]);
  });
});
