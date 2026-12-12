import { Platform } from 'react-native';

const mockN = {
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'passlane-daily-reminder'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
};
jest.mock('expo-notifications', () => mockN);

// eslint-disable-next-line import/first
import { applyReminder, cancelReminder, REMINDER_ID } from '../reminders';

const copy = { title: 'Practice time', body: 'Your 10-question session is ready.' };
const originalOS = Platform.OS;
function setOS(os: string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

beforeEach(() => {
  jest.clearAllMocks();
  setOS('android');
});
afterAll(() => setOS(originalOS));

it('is unsupported on web and never touches the native module', async () => {
  setOS('web');
  await expect(applyReminder({ enabled: true, hour: 19, minute: 0 }, copy)).resolves.toEqual({ ok: false, reason: 'unsupported' });
  await cancelReminder();
  for (const fn of [mockN.getPermissionsAsync, mockN.cancelScheduledNotificationAsync, mockN.scheduleNotificationAsync]) {
    expect(fn).not.toHaveBeenCalled();
  }
});

it('disabling cancels and never asks for permission', async () => {
  await expect(applyReminder({ enabled: false, hour: 19, minute: 0 }, copy)).resolves.toEqual({ ok: true });
  expect(mockN.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
  expect(mockN.getPermissionsAsync).not.toHaveBeenCalled();
  expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(mockN.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('enabling asks for permission, creates the channel and schedules one daily trigger with a fixed id', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  mockN.requestPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  await expect(applyReminder({ enabled: true, hour: 7, minute: 30 }, copy)).resolves.toEqual({ ok: true });
  expect(mockN.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(mockN.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
  expect(mockN.setNotificationChannelAsync).toHaveBeenCalledWith('daily-reminder', expect.objectContaining({ importance: 5 }));
  expect(mockN.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: REMINDER_ID,
    content: { title: copy.title, body: copy.body },
    trigger: { type: 'daily', hour: 7, minute: 30, channelId: 'daily-reminder' },
  });
  // cancel happens before schedule
  expect(mockN.cancelScheduledNotificationAsync.mock.invocationCallOrder[0]).toBeLessThan(
    mockN.scheduleNotificationAsync.mock.invocationCallOrder[0],
  );
});

it('does not prompt again when already granted', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  await applyReminder({ enabled: true, hour: 19, minute: 0 }, copy);
  expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
});

it('returns denied when permission is refused', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  mockN.requestPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
  await expect(applyReminder({ enabled: true, hour: 19, minute: 0 }, copy)).resolves.toEqual({ ok: false, reason: 'denied' });
  expect(mockN.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('returns denied without prompting when the OS will not ask again', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
  await expect(applyReminder({ enabled: true, hour: 19, minute: 0 }, copy)).resolves.toEqual({ ok: false, reason: 'denied' });
  expect(mockN.requestPermissionsAsync).not.toHaveBeenCalled();
});

it('clamps an out-of-range time', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  await applyReminder({ enabled: true, hour: 25, minute: -3 }, copy);
  expect(mockN.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({ trigger: expect.objectContaining({ hour: 23, minute: 0 }) }),
  );
});

it('never throws when scheduling fails', async () => {
  mockN.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  mockN.scheduleNotificationAsync.mockRejectedValueOnce(new Error('boom'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await expect(applyReminder({ enabled: true, hour: 19, minute: 0 }, copy)).resolves.toEqual({ ok: false, reason: 'unsupported' });
  warn.mockRestore();
});
