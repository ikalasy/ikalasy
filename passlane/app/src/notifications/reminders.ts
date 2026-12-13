// Opt-in, at most one local notification a day, at the user's time.
import { Platform } from 'react-native';
import type { ReminderSettings } from '../domain/types';

type NotificationsModule = typeof import('expo-notifications');

/** Fixed identifier: scheduling always replaces/cancels this one, so there is never more than one. */
export const REMINDER_ID = 'passlane-daily-reminder';
export const REMINDER_CHANNEL_ID = 'daily-reminder';

function isSupported(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

/** Loaded lazily so web never touches the native module. */
function loadNotifications(): NotificationsModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as NotificationsModule;
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

async function ensurePermission(N: NotificationsModule): Promise<boolean> {
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await N.requestPermissionsAsync();
  return asked.granted;
}

/** Asks permission only when enabling. Cancels any existing PassLane reminder first so there is never more than one. */
export async function applyReminder(
  reminder: ReminderSettings,
  copy: { title: string; body: string },
): Promise<{ ok: boolean; reason?: 'denied' | 'unsupported' }> {
  if (!isSupported()) return { ok: false, reason: 'unsupported' };
  let N: NotificationsModule;
  try {
    N = loadNotifications();
  } catch {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    await N.cancelScheduledNotificationAsync(REMINDER_ID);
  } catch {
    // nothing scheduled yet
  }
  if (!reminder.enabled) return { ok: true };

  try {
    if (!(await ensurePermission(N))) return { ok: false, reason: 'denied' };

    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
        name: 'Daily practice reminder',
        description: 'One reminder a day at the time you chose in Settings.',
        importance: N.AndroidImportance.DEFAULT,
      });
    }

    await N.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: { title: copy.title, body: copy.body },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DAILY,
        hour: clampInt(reminder.hour, 0, 23),
        minute: clampInt(reminder.minute, 0, 59),
        channelId: REMINDER_CHANNEL_ID,
      },
    });
    return { ok: true };
  } catch (e) {
    console.warn('[reminders] could not schedule reminder', e);
    return { ok: false, reason: 'unsupported' };
  }
}

export async function cancelReminder(): Promise<void> {
  if (!isSupported()) return;
  try {
    await loadNotifications().cancelScheduledNotificationAsync(REMINDER_ID);
  } catch {
    // nothing to cancel, or module unavailable
  }
}
