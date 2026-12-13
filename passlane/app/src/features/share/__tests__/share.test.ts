/* eslint-disable import/first */
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => false), shareAsync: jest.fn() }));

import { APP_LINK } from '../../../domain/share';
import { displayLink } from '../ResultCard';
import { outcomeMessage, safeShareMessage, shareOnWeb } from '../shareResult';

describe('safeShareMessage', () => {
  it('always carries the score and the app link', () => {
    const m = safeShareMessage({ correct: 42, total: 50, title: 'General Knowledge', streak: 3, passed: true });
    expect(m).toContain('42');
    expect(m).toContain(APP_LINK);
  });
});

describe('shareOnWeb', () => {
  it('uses navigator.share when present', async () => {
    const share = jest.fn(async () => undefined);
    const clipboardWrite = jest.fn(async () => undefined);
    await expect(shareOnWeb('msg', { share, clipboardWrite })).resolves.toEqual({ status: 'shared', method: 'webShare' });
    expect(share).toHaveBeenCalledWith({ title: 'PassLane', text: 'msg' });
    expect(clipboardWrite).not.toHaveBeenCalled();
  });
  it('treats a dismissed share sheet as cancelled', async () => {
    const share = jest.fn(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); });
    await expect(shareOnWeb('msg', { share })).resolves.toEqual({ status: 'cancelled' });
  });
  it('falls back to the clipboard when share is missing or fails', async () => {
    const clipboardWrite = jest.fn(async () => undefined);
    await expect(shareOnWeb('msg', { clipboardWrite })).resolves.toEqual({ status: 'copied' });
    const share = jest.fn(async () => { throw new Error('NotAllowed'); });
    await expect(shareOnWeb('msg', { share, clipboardWrite })).resolves.toEqual({ status: 'copied' });
    expect(clipboardWrite).toHaveBeenCalledWith('msg');
  });
  it('never throws, even with nothing available', async () => {
    await expect(shareOnWeb('msg', {})).resolves.toEqual({ status: 'failed' });
    const clipboardWrite = jest.fn(async () => { throw new Error('denied'); });
    await expect(shareOnWeb('msg', { clipboardWrite })).resolves.toEqual({ status: 'failed' });
  });
});

describe('copy', () => {
  it('confirms copies on screen and stays quiet on cancel', () => {
    expect(outcomeMessage({ status: 'copied' })).toMatch(/copied/);
    expect(outcomeMessage({ status: 'cancelled' })).toBeNull();
  });
  it('shortens the link for display', () => {
    expect(displayLink('https://play.google.com/store/apps/details?id=com.passlane.app')).toBe('play.google.com/store/apps/details?id=com.passlane.app');
  });
});
