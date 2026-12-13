import { applyAnswer, completeOnboarding, initialProgress } from '../../domain/progress';
import type { ProgressState } from '../../domain/types';
import { createInstallId, createPersister, loadProgress, PROGRESS_KEY, saveProgress } from '../persistence';
import { createMemoryStore } from '../storage';
import type { KeyValueStore } from '../storage';

const profile = { licenceClass: 'A' as const, endorsements: [], testDate: null, dailyGoal: 10 };

function quiet<T>(fn: () => Promise<T>): Promise<T> {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  return fn().finally(() => warn.mockRestore());
}

describe('loadProgress / saveProgress', () => {
  it('uses the passlane/progress/v1 key', () => {
    expect(PROGRESS_KEY).toBe('passlane/progress/v1');
  });

  it('returns null when nothing is stored', async () => {
    expect(await loadProgress(createMemoryStore())).toBeNull();
  });

  it('round-trips a state', async () => {
    const store = createMemoryStore();
    let s = completeOnboarding(initialProgress('install-1'), profile);
    s = applyAnswer(s, 'gk-0001', true, '2026-12-12');
    await saveProgress(store, s);
    expect(store.data.has(PROGRESS_KEY)).toBe(true);
    expect(await loadProgress(store)).toEqual(s);
  });

  it('returns null for corrupt JSON, invalid data or an unknown schema version', async () => {
    await quiet(async () => {
      expect(await loadProgress(createMemoryStore({ [PROGRESS_KEY]: '{not json' }))).toBeNull();
      expect(await loadProgress(createMemoryStore({ [PROGRESS_KEY]: '42' }))).toBeNull();
      const future = { ...initialProgress('x'), schemaVersion: 99 };
      expect(await loadProgress(createMemoryStore({ [PROGRESS_KEY]: JSON.stringify(future) }))).toBeNull();
    });
  });

  it('returns null when the store itself fails', async () => {
    const broken: KeyValueStore = {
      getItem: async () => { throw new Error('disk'); },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };
    await quiet(async () => expect(await loadProgress(broken)).toBeNull());
  });
});

describe('createInstallId', () => {
  it('returns distinct non-empty ids', () => {
    const a = createInstallId();
    const b = createInstallId();
    expect(a.length).toBeGreaterThan(8);
    expect(a).not.toBe(b);
  });
});

describe('createPersister', () => {
  const stateN = (n: number): ProgressState => ({ ...initialProgress(`id-${n}`), freePracticeTestsUsed: n });
  const stored = async (store: KeyValueStore) => (await loadProgress(store))?.freePracticeTestsUsed;

  it('debounces and writes only the latest state', async () => {
    jest.useFakeTimers();
    try {
      const store = createMemoryStore();
      const setItem = jest.spyOn(store, 'setItem');
      const p = createPersister(store, { delayMs: 100 });
      p.schedule(stateN(1));
      p.schedule(stateN(2));
      p.schedule(stateN(3));
      expect(setItem).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(100);
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(await stored(store)).toBe(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('flush writes immediately', async () => {
    const store = createMemoryStore();
    const p = createPersister(store, { delayMs: 10_000 });
    p.schedule(stateN(5));
    await p.flush();
    expect(await stored(store)).toBe(5);
    p.dispose();
  });

  it('never lets an older state overwrite a newer one, even when writes finish out of order', async () => {
    const data = new Map<string, string>();
    let call = 0;
    // First write is slow, second is fast: without serialisation the older one would land last.
    const slowFirst: KeyValueStore = {
      getItem: async (k) => data.get(k) ?? null,
      setItem: (k, v) => {
        const delay = call++ === 0 ? 30 : 0;
        return new Promise((resolve) => setTimeout(() => { data.set(k, v); resolve(); }, delay));
      },
      removeItem: async (k) => { data.delete(k); },
    };
    const p = createPersister(slowFirst, { delayMs: 0 });
    p.schedule(stateN(1));
    p.schedule(stateN(2));
    await p.flush();
    expect(await stored(slowFirst)).toBe(2);
  });

  it('clear removes the blob after in-flight writes and drops queued state', async () => {
    const store = createMemoryStore();
    const p = createPersister(store, { delayMs: 10_000 });
    p.schedule(stateN(1));
    await p.flush();
    p.schedule(stateN(2));
    await p.clear();
    await p.flush();
    expect(store.data.has(PROGRESS_KEY)).toBe(false);
  });

  it('dispose flushes pending state', async () => {
    const store = createMemoryStore();
    const p = createPersister(store, { delayMs: 10_000 });
    p.schedule(stateN(7));
    p.dispose();
    await p.flush();
    expect(await stored(store)).toBe(7);
  });

  it('a failing write is logged and does not block later writes', async () => {
    let fail = true;
    const data = new Map<string, string>();
    const store: KeyValueStore = {
      getItem: async (k) => data.get(k) ?? null,
      setItem: async (k, v) => {
        if (fail) { fail = false; throw new Error('quota'); }
        data.set(k, v);
      },
      removeItem: async (k) => { data.delete(k); },
    };
    const p = createPersister(store, { delayMs: 0 });
    await quiet(async () => {
      p.schedule(stateN(1));
      await p.flush();
      p.schedule(stateN(2));
      await p.flush();
    });
    expect(await stored(store)).toBe(2);
  });
});
