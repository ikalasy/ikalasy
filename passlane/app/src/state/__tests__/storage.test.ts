import AsyncStorage from '@react-native-async-storage/async-storage';
import { asyncStorageStore, createMemoryStore } from '../storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('createMemoryStore', () => {
  it('gets, sets and removes', async () => {
    const s = createMemoryStore({ a: '1' });
    expect(await s.getItem('a')).toBe('1');
    expect(await s.getItem('missing')).toBeNull();
    await s.setItem('b', '2');
    expect(await s.getItem('b')).toBe('2');
    await s.removeItem('a');
    expect(await s.getItem('a')).toBeNull();
    expect([...s.data.keys()]).toEqual(['b']);
  });

  it('keeps separate stores independent', async () => {
    const s1 = createMemoryStore();
    const s2 = createMemoryStore();
    await s1.setItem('k', 'v');
    expect(await s2.getItem('k')).toBeNull();
  });
});

describe('asyncStorageStore', () => {
  beforeEach(() => AsyncStorage.clear());

  it('round-trips through AsyncStorage', async () => {
    await asyncStorageStore.setItem('passlane/test', '{"x":1}');
    expect(await AsyncStorage.getItem('passlane/test')).toBe('{"x":1}');
    expect(await asyncStorageStore.getItem('passlane/test')).toBe('{"x":1}');
    await asyncStorageStore.removeItem('passlane/test');
    expect(await asyncStorageStore.getItem('passlane/test')).toBeNull();
  });
});
