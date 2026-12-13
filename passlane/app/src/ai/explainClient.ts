// Client for SPEC.md "AI proxy contract". Never throws. Sends only ids, never free-form text,
// and ships no API key: the proxy authorises with the RevenueCat app user id.
import type { ExplainResult } from '../domain/types';

export const DEFAULT_EXPLAIN_TIMEOUT_MS = 12_000;

function normalizeUrl(url: string | null | undefined): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

/** process.env.EXPO_PUBLIC_PROXY_URL without trailing slash, or null when unset. */
export function getProxyUrl(): string | null {
  // Must be referenced literally so Expo inlines it at build time.
  return normalizeUrl(process.env.EXPO_PUBLIC_PROXY_URL);
}

export function isExplainConfigured(): boolean {
  return getProxyUrl() !== null;
}

function parseOkBody(body: unknown): ExplainResult {
  if (!body || typeof body !== 'object') return { status: 'unavailable' };
  const { explanation, remainingToday } = body as { explanation?: unknown; remainingToday?: unknown };
  if (typeof explanation !== 'string' || explanation.trim().length === 0) return { status: 'unavailable' };
  if (typeof remainingToday !== 'number' || !Number.isFinite(remainingToday)) return { status: 'unavailable' };
  return { status: 'ok', explanation, remainingToday: Math.max(0, Math.floor(remainingToday)) };
}

export async function explainDifferently(a: {
  questionId: string; chosenIndex: number; installId: string; appUserId: string;
  proxyUrl?: string | null; fetchImpl?: typeof fetch; timeoutMs?: number;
}): Promise<ExplainResult> {
  try {
    const base = a.proxyUrl === undefined ? getProxyUrl() : normalizeUrl(a.proxyUrl);
    if (!base) return { status: 'unavailable' };
    const fetchFn: typeof fetch | undefined = a.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
    if (!fetchFn) return { status: 'unavailable' };

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutMs = a.timeoutMs ?? DEFAULT_EXPLAIN_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => {
        controller?.abort();
        resolve('timeout');
      }, timeoutMs);
    });

    try {
      const request = fetchFn(`${base}/v1/explain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${a.appUserId}`,
        },
        body: JSON.stringify({ questionId: a.questionId, chosenIndex: a.chosenIndex, installId: a.installId }),
        signal: controller?.signal,
      });
      request.catch(() => undefined); // avoid an unhandled rejection if the timer wins
      // Race against the timer as well, in case the fetch implementation ignores the signal.
      const res = await Promise.race([request, timeout]);
      if (res === 'timeout') return { status: 'unavailable' };

      switch (res.status) {
        case 200: {
          const json = res.json() as Promise<unknown>;
          json.catch(() => undefined);
          const body = await Promise.race([json, timeout]);
          if (body === 'timeout') return { status: 'unavailable' };
          return parseOkBody(body);
        }
        case 401:
          return { status: 'notEntitled' };
        case 429:
          return { status: 'quotaReached' };
        case 400:
          return { status: 'unknownQuestion' };
        default:
          return { status: 'unavailable' };
      }
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  } catch {
    return { status: 'unavailable' };
  }
}
