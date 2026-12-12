// STUB (Worker 2 implements). Local-first app state: one provider, one hook.
import type { ReactNode } from 'react';
import type { DayKey, Pack, Profile, ProgressState, ReminderSettings, SessionSummary } from '../domain/types';
const NI = (): never => { throw new Error('not implemented'); };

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
    /** records one answer (SRS + day log); call for every answered question except in demo mode */
    answerQuestion(questionId: string, correct: boolean): void;
    /** call once at the end of a session; sets lastResult, updates streak/tests. isPlus comes from useBilling() */
    finishSession(summary: SessionSummary, isPlus: boolean): void;
    /** persists settings and (re)schedules or cancels the local notification; ok=false when permission denied or unsupported (web) */
    setReminder(reminder: ReminderSettings): Promise<{ ok: boolean; reason?: 'denied' | 'unsupported' }>;
    markPaywallSeen(): void;
    /** wipes local progress (settings screen) */
    resetAll(): Promise<void>;
  };
}
export function AppStoreProvider(props: { children: ReactNode }): ReactNode { return NI(); }
export function useApp(): AppStore { return NI(); }
