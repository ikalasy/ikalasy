// Minimal async key-value store so persistence can be swapped for an in-memory one in tests.
import type AsyncStorageType from '@react-native-async-storage/async-storage';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// Required lazily: the native module throws at import time where it is not linked (plain Jest),
// and only code that actually touches device storage should pay for that.
let asyncStorage: typeof AsyncStorageType | null = null;
function getAsyncStorage(): typeof AsyncStorageType {
  if (!asyncStorage) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-async-storage/async-storage') as { default?: typeof AsyncStorageType };
    asyncStorage = (mod.default ?? mod) as typeof AsyncStorageType;
  }
  return asyncStorage;
}

/** Device storage (AsyncStorage; uses localStorage on web). */
export const asyncStorageStore: KeyValueStore = {
  getItem: async (key) => getAsyncStorage().getItem(key),
  setItem: async (key, value) => getAsyncStorage().setItem(key, value),
  removeItem: async (key) => getAsyncStorage().removeItem(key),
};

/** In-memory store for tests and previews. `data` is exposed for assertions. */
export function createMemoryStore(initial?: Record<string, string>): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    data,
    async getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async removeItem(key) {
      data.delete(key);
    },
  };
}
