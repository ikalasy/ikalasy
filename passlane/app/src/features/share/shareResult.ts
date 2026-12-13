/**
 * Share a finished session. Never throws.
 * - native: capture the ResultCard view as a PNG (react-native-view-shot) and open the share
 *   sheet with expo-sharing; if that is not possible, fall back to React Native's Share with the
 *   plain-text message.
 * - web: navigator.share when present, else copy the message to the clipboard.
 */
import type { RefObject } from 'react';
import { Platform, Share, type HostInstance } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { APP_LINK, APP_NAME, buildShareMessage } from '../../domain/share';

export type ShareOutcome =
  | { status: 'shared'; method: 'image' | 'text' | 'webShare' }
  | { status: 'copied' }
  | { status: 'cancelled' }
  | { status: 'failed' };

export interface ShareInput { correct: number; total: number; title: string; streak: number; passed?: boolean }

/** Message from the domain builder, with a local fallback so sharing never fails on it. */
export function safeShareMessage(a: ShareInput): string {
  try {
    const m = buildShareMessage(a);
    if (typeof m === 'string' && m.length > 0) return m;
  } catch {
    // fall through
  }
  const streak = a.streak > 0 ? ` Streak: ${a.streak} ${a.streak === 1 ? 'day' : 'days'}.` : '';
  return `I scored ${a.correct}/${a.total} on ${a.title} with ${APP_NAME}.${streak} ${APP_LINK}`;
}

/** Minimal shape of the browser APIs used, injectable for tests. */
export interface WebShareEnv {
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
  clipboardWrite?: (text: string) => Promise<void>;
}

export async function shareOnWeb(message: string, env: WebShareEnv): Promise<ShareOutcome> {
  if (env.share) {
    try {
      await env.share({ title: APP_NAME, text: message });
      return { status: 'shared', method: 'webShare' };
    } catch (e) {
      if (e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError') return { status: 'cancelled' };
      // otherwise fall back to the clipboard
    }
  }
  if (env.clipboardWrite) {
    try {
      await env.clipboardWrite(message);
      return { status: 'copied' };
    } catch {
      return { status: 'failed' };
    }
  }
  return { status: 'failed' };
}

function browserEnv(): WebShareEnv {
  const nav = (globalThis as { navigator?: Navigator }).navigator;
  if (!nav) return {};
  return {
    share: typeof nav.share === 'function' ? (d) => nav.share(d) : undefined,
    clipboardWrite: nav.clipboard && typeof nav.clipboard.writeText === 'function' ? (t) => nav.clipboard.writeText(t) : undefined,
  };
}

export async function shareResult(a: ShareInput & { cardRef?: RefObject<HostInstance | null> }): Promise<ShareOutcome> {
  const message = safeShareMessage(a);
  try {
    if (Platform.OS === 'web') return await shareOnWeb(message, browserEnv());

    if (a.cardRef?.current) {
      try {
        const available = await Sharing.isAvailableAsync();
        if (available) {
          const uri = await captureRef(a.cardRef, { format: 'png', quality: 1, result: 'tmpfile', fileName: 'passlane-result' });
          await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Share your ${APP_NAME} result` });
          return { status: 'shared', method: 'image' };
        }
      } catch {
        // fall back to text below
      }
    }
    const r = await Share.share({ message, title: APP_NAME });
    return r.action === Share.dismissedAction ? { status: 'cancelled' } : { status: 'shared', method: 'text' };
  } catch {
    return { status: 'failed' };
  }
}

/** Short on-screen confirmation for an outcome (null = say nothing). */
export function outcomeMessage(o: ShareOutcome): string | null {
  switch (o.status) {
    case 'shared': return 'Shared.';
    case 'copied': return 'Result copied to the clipboard. Paste it anywhere to share.';
    case 'cancelled': return null;
    case 'failed': return "Sharing isn't available here. You can take a screenshot of the card instead.";
  }
}
