// react-test-renderer is not installed; this uses `test-renderer` (its React 19 replacement),
// which jest-expo 58 ships as its own dependency. The probe renders nothing.
import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { Root } from 'test-renderer';
import { toDayKey } from '../../domain/dates';
import { initialProgress } from '../../domain/progress';
import type { SessionSummary } from '../../domain/types';
import { AppStoreProvider, useApp } from '../AppStore';
import type { AppStore } from '../AppStore';
import { loadProgress, PROGRESS_KEY } from '../persistence';
import { createMemoryStore } from '../storage';

jest.mock('../../notifications/reminders', () => ({
  applyReminder: jest.fn(async () => ({ ok: true })),
  cancelReminder: jest.fn(async () => undefined),
}));
// eslint-disable-next-line import/first
import { applyReminder, cancelReminder } from '../../notifications/reminders';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile = { licenceClass: 'B' as const, endorsements: [], testDate: null, dailyGoal: 10 };

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  jest.clearAllMocks();
});

async function mount(store = createMemoryStore()) {
  const ref: { current: AppStore | null } = { current: null };
  function Probe() {
    ref.current = useApp();
    return null;
  }
  root = createRoot();
  await act(async () => {
    root!.render(
      <AppStoreProvider store={store} persistDelayMs={0}>
        <Probe />
      </AppStoreProvider>,
    );
  });
  // let the async load resolve
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  return { app: () => ref.current as AppStore, store };
}

const flushWrites = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

it('useApp outside the provider throws a clear error', () => {
  function Bad() {
    useApp();
    return null;
  }
  const r = createRoot();
  const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => act(() => r.render(<Bad />))).toThrow(/AppStoreProvider/);
  err.mockRestore();
});

it('starts fresh with a random install id and persists it', async () => {
  const { app, store } = await mount();
  expect(app().ready).toBe(true);
  expect(app().progress.onboarded).toBe(false);
  expect(app().progress.installId.length).toBeGreaterThan(8);
  expect(app().today).toBe(toDayKey(new Date()));
  expect(app().packs.length).toBeGreaterThan(0);
  await flushWrites();
  expect((await loadProgress(store))?.installId).toBe(app().progress.installId);
});

it('loads existing progress from passlane/progress/v1', async () => {
  const saved = { ...initialProgress('saved-id'), onboarded: true, profile };
  const { app } = await mount(createMemoryStore({ [PROGRESS_KEY]: JSON.stringify(saved) }));
  expect(app().progress.installId).toBe('saved-id');
  expect(app().progress.onboarded).toBe(true);
});

it('runs transitions through the domain and persists after each change', async () => {
  const { app, store } = await mount();
  act(() => app().actions.completeOnboarding(profile));
  act(() => app().actions.markPaywallSeen());
  act(() => {
    // two answers in the same tick must both land
    app().actions.answerQuestion('gk-0001', true);
    app().actions.answerQuestion('gk-0002', false);
  });
  expect(app().progress.onboarded).toBe(true);
  expect(app().progress.paywallSeen).toBe(true);
  expect(Object.keys(app().progress.cards).sort()).toEqual(['gk-0001', 'gk-0002']);
  await flushWrites();
  const persisted = await loadProgress(store);
  expect(persisted).toEqual(app().progress);
});

it('finishSession sets lastResult, updates the streak and flushes', async () => {
  const { app, store } = await mount();
  const today = toDayKey(new Date());
  const summary: SessionSummary = {
    id: 's1', mode: 'daily', packId: 'cdl-general-knowledge', title: 'General Knowledge', day: today,
    correct: 1, total: 1, byTopic: [], answers: [{ questionId: 'gk-0001', chosenIndex: 0, correct: true }],
  };
  act(() => app().actions.answerQuestion('gk-0001', true));
  act(() => app().actions.finishSession(summary, 'free'));
  expect(app().lastResult).toBe(summary);
  expect(app().progress.streak.lastActiveDay).toBe(today);
  await flushWrites();
  expect((await loadProgress(store))?.streak.lastActiveDay).toBe(today);
});

it('setReminder persists and schedules; a refusal stores enabled false', async () => {
  const { app, store } = await mount();
  let res: unknown;
  await act(async () => {
    res = await app().actions.setReminder({ enabled: true, hour: 8, minute: 15 });
  });
  expect(res).toEqual({ ok: true });
  expect(applyReminder).toHaveBeenCalledWith(
    { enabled: true, hour: 8, minute: 15 },
    expect.objectContaining({ title: expect.any(String), body: expect.any(String) }),
  );
  expect((await loadProgress(store))?.reminder).toEqual({ enabled: true, hour: 8, minute: 15 });

  (applyReminder as jest.Mock).mockResolvedValueOnce({ ok: false, reason: 'denied' });
  await act(async () => {
    res = await app().actions.setReminder({ enabled: true, hour: 9, minute: 0 });
  });
  expect(res).toEqual({ ok: false, reason: 'denied' });
  expect(app().progress.reminder).toEqual({ enabled: false, hour: 9, minute: 0 });
  expect((await loadProgress(store))?.reminder.enabled).toBe(false);
});

it('resetAll clears storage, cancels the reminder and starts fresh', async () => {
  const { app, store } = await mount();
  act(() => app().actions.completeOnboarding(profile));
  const oldId = app().progress.installId;
  await act(async () => {
    await app().actions.resetAll();
  });
  expect(cancelReminder).toHaveBeenCalled();
  expect(app().progress.onboarded).toBe(false);
  expect(app().progress.installId).not.toBe(oldId);
  expect(app().lastResult).toBeNull();
  const persisted = await loadProgress(store);
  expect(persisted?.onboarded).toBe(false);
  expect(persisted?.installId).toBe(app().progress.installId);
});
