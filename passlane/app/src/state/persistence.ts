// Non-React persistence logic behind AppStore: load/save the single progress blob and a
// serialised writer that can never let an older state overwrite a newer one.
import { hydrateProgress } from '../domain/progress';
import type { ProgressState } from '../domain/types';
import type { KeyValueStore } from './storage';

export const PROGRESS_KEY = 'passlane/progress/v1';

/** Reads and hydrates persisted progress. Missing, unparseable or invalid data -> null. Never throws. */
export async function loadProgress(store: KeyValueStore, key: string = PROGRESS_KEY): Promise<ProgressState | null> {
  let text: string | null;
  try {
    text = await store.getItem(key);
  } catch (e) {
    console.warn('[state] could not read progress', e);
    return null;
  }
  if (text == null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    console.warn('[state] stored progress is not valid JSON; starting fresh');
    return null;
  }
  try {
    return hydrateProgress(raw);
  } catch (e) {
    console.warn('[state] could not hydrate progress; starting fresh', e);
    return null;
  }
}

export async function saveProgress(store: KeyValueStore, state: ProgressState, key: string = PROGRESS_KEY): Promise<void> {
  await store.setItem(key, JSON.stringify(state));
}

/** Random install id: expo-crypto randomUUID when available, else a Math.random v4-style id. */
export function createInstallId(): string {
  try {
    // Required lazily so a missing native module (tests, odd platforms) falls back cleanly.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Crypto = require('expo-crypto') as { randomUUID?: () => string };
    const id = Crypto.randomUUID?.();
    if (typeof id === 'string' && id.length > 0) return id;
  } catch {
    // fall through
  }
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  try {
    const id = g.crypto?.randomUUID?.();
    if (typeof id === 'string' && id.length > 0) return id;
  } catch {
    // fall through
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export interface Persister {
  /** Queue `state` to be written (debounced by delayMs). Only the latest queued state is written. */
  schedule(state: ProgressState): void;
  /** Write any queued state now; resolves when every write issued so far has finished. */
  flush(): Promise<void>;
  /** Drop anything queued and remove the stored blob (ordered after in-flight writes). */
  clear(): Promise<void>;
  /** Cancel the debounce timer and write any queued state immediately (used on unmount). */
  dispose(): void;
}

/**
 * Writes are chained on a single promise, so they hit the store in the order they were issued,
 * and each write takes the newest queued state: an older state can never land after a newer one.
 */
export function createPersister(store: KeyValueStore, opts: { delayMs?: number; key?: string } = {}): Persister {
  const delayMs = opts.delayMs ?? 250;
  const key = opts.key ?? PROGRESS_KEY;
  let pending: ProgressState | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const enqueue = (op: () => Promise<void>): Promise<void> => {
    chain = chain.then(op).catch((e) => {
      console.warn('[state] could not write progress', e);
    });
    return chain;
  };

  const flush = (): Promise<void> => {
    clearTimer();
    const state = pending;
    pending = null;
    if (state) return enqueue(() => saveProgress(store, state, key));
    return chain;
  };

  return {
    schedule(state) {
      pending = state;
      if (delayMs <= 0) {
        void flush();
        return;
      }
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        void flush();
      }, delayMs);
    },
    flush,
    clear() {
      clearTimer();
      pending = null;
      return enqueue(() => store.removeItem(key));
    },
    dispose() {
      void flush();
    },
  };
}
