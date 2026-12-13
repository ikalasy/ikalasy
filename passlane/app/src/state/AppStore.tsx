// Local-first app state: one provider, one hook. All transitions go through the pure functions
// in domain/progress.ts; persistence is serialised through state/persistence.ts.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import type { AppStateStatus } from 'react-native';
import { getPacks } from '../content';
import { toDayKey } from '../domain/dates';
import {
  completeOnboarding as domainCompleteOnboarding,
  applyAnswer,
  completeSession,
  initialProgress,
  markPaywallSeen as domainMarkPaywallSeen,
  consumeFreePracticeTest as domainConsumeFreePracticeTest,
  setReminder as domainSetReminder,
} from '../domain/progress';
import { normalizeTime, reminderCopy } from '../domain/reminder';
import type { DayKey, Pack, Profile, ProgressState, ReminderSettings, SessionSummary, Tier } from '../domain/types';
import { applyReminder, cancelReminder } from '../notifications/reminders';
import { createInstallId, createPersister, loadProgress } from './persistence';
import { asyncStorageStore } from './storage';
import type { KeyValueStore } from './storage';

export interface AppStore {
  /** false until persisted state has been loaded; screens render nothing/splash until true */
  ready: boolean;
  progress: ProgressState;
  packs: Pack[];
  /** local day key, refreshed when the app returns to the foreground */
  today: DayKey;
  /** most recently finished session (not persisted); read by /result */
  lastResult: SessionSummary | null;
  actions: {
    completeOnboarding(profile: Profile): void;
    /**
     * records one answer (SRS + day log); call for every answered question except in demo mode.
     * `opts.study` counts it toward the daily study cap (daily, topic and review sessions).
     */
    answerQuestion(questionId: string, correct: boolean, opts?: { study?: boolean }): void;
    /** call once at the end of a session; sets lastResult, updates streak/tests. tier comes from useBilling() */
    finishSession(summary: SessionSummary, tier: Tier): void;
    /** persists settings and (re)schedules or cancels the local notification; ok=false when permission denied or unsupported (web) */
    setReminder(reminder: ReminderSettings): Promise<{ ok: boolean; reason?: 'denied' | 'unsupported' }>;
    markPaywallSeen(): void;
    /** free tier only: spends one of the free practice tests (call on the first answer of a practice test) */
    consumeFreePracticeTest(): void;
    /** wipes local progress (settings screen) */
    resetAll(): Promise<void>;
  };
}

const AppStoreContext = createContext<AppStore | null>(null);

/** Placeholder until storage has been read; actions are ignored while !ready. */
function placeholderProgress(): ProgressState {
  return initialProgress('pending');
}

export function AppStoreProvider(props: {
  children: ReactNode;
  /** storage to use; defaults to AsyncStorage. Optional, for tests and previews. */
  store?: KeyValueStore;
  /** debounce for writes in ms (default 250). finishSession, setReminder and resetAll always flush. */
  persistDelayMs?: number;
}): ReactNode {
  const { children, store = asyncStorageStore, persistDelayMs = 250 } = props;

  const persister = useMemo(() => createPersister(store, { delayMs: persistDelayMs }), [store, persistDelayMs]);
  const [ready, setReady] = useState(false);
  const [progress, setProgressState] = useState<ProgressState>(placeholderProgress);
  const [today, setToday] = useState<DayKey>(() => toDayKey(new Date()));
  const [lastResult, setLastResult] = useState<SessionSummary | null>(null);
  const packs = useMemo(() => getPacks(), []);

  // The ref always holds the newest state so several actions in one tick compose correctly.
  const progressRef = useRef<ProgressState>(progress);
  const readyRef = useRef(false);

  const commit = useCallback(
    (next: ProgressState) => {
      progressRef.current = next;
      setProgressState(next);
      persister.schedule(next);
    },
    [persister],
  );

  const currentDay = useCallback((): DayKey => {
    const day = toDayKey(new Date());
    setToday((prev) => (prev === day ? prev : day));
    return day;
  }, []);

  // Load once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadProgress(store);
      if (cancelled) return;
      const state = loaded ?? initialProgress(createInstallId());
      progressRef.current = state;
      setProgressState(state);
      if (!loaded) persister.schedule(state);
      readyRef.current = true;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      persister.dispose();
    };
  }, [store, persister]);

  // Refresh `today` when the app returns to the foreground; flush writes when it leaves.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (status === 'active') {
        const day = toDayKey(new Date());
        setToday((prev) => (prev === day ? prev : day));
      } else if (status === 'background' || status === 'inactive') {
        void persister.flush();
      }
    });
    return () => sub.remove();
  }, [persister]);

  const guard = useCallback((action: string): boolean => {
    if (!readyRef.current) {
      console.warn(`[state] ${action} ignored: state not loaded yet`);
      return false;
    }
    return true;
  }, []);

  const actions = useMemo<AppStore['actions']>(
    () => ({
      completeOnboarding(profile) {
        if (!guard('completeOnboarding')) return;
        commit(domainCompleteOnboarding(progressRef.current, profile));
      },
      answerQuestion(questionId, correct, opts) {
        if (!guard('answerQuestion')) return;
        commit(applyAnswer(progressRef.current, questionId, correct, currentDay(), { study: opts?.study === true }));
        // the study count gates the next session, so it must survive the app being killed
        if (opts?.study) void persister.flush();
      },
      finishSession(summary, tier) {
        setLastResult(summary);
        if (!guard('finishSession')) return;
        commit(completeSession(progressRef.current, summary, tier));
        void persister.flush();
      },
      async setReminder(reminder) {
        if (!guard('setReminder')) return { ok: false, reason: 'unsupported' as const };
        const time = normalizeTime(reminder.hour, reminder.minute);
        const wanted: ReminderSettings = { enabled: reminder.enabled, ...time };
        commit(domainSetReminder(progressRef.current, wanted));
        await persister.flush();
        // A repeating notification cannot carry a due count that stays accurate, so the copy is
        // built without one (dueCount 0) to keep it informative and never stale.
        const copy = reminderCopy({ dailyGoal: progressRef.current.profile?.dailyGoal ?? 10, dueCount: 0 });
        let result: { ok: boolean; reason?: 'denied' | 'unsupported' };
        try {
          result = await applyReminder(wanted, copy);
        } catch (e) {
          console.warn('[state] could not apply reminder', e);
          result = { ok: false, reason: 'unsupported' };
        }
        if (!result.ok && wanted.enabled) {
          commit(domainSetReminder(progressRef.current, { ...wanted, enabled: false }));
          await persister.flush();
        }
        return result;
      },
      consumeFreePracticeTest() {
        if (!guard('consumeFreePracticeTest')) return;
        commit(domainConsumeFreePracticeTest(progressRef.current));
        void persister.flush();
      },
      markPaywallSeen() {
        if (!guard('markPaywallSeen')) return;
        commit(domainMarkPaywallSeen(progressRef.current));
      },
      async resetAll() {
        try {
          await cancelReminder();
        } catch (e) {
          console.warn('[state] could not cancel reminder', e);
        }
        await persister.clear();
        const fresh = initialProgress(createInstallId());
        setLastResult(null);
        commit(fresh);
        await persister.flush();
        readyRef.current = true;
        setReady(true);
      },
    }),
    [commit, currentDay, guard, persister],
  );

  const value = useMemo<AppStore>(
    () => ({ ready, progress, packs, today, lastResult, actions }),
    [ready, progress, packs, today, lastResult, actions],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useApp(): AppStore {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useApp() must be used inside <AppStoreProvider> (see src/app/_layout.tsx)');
  return ctx;
}
