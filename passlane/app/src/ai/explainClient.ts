// STUB (Worker 2 implements). Client for SPEC.md "AI proxy contract". Never throws.
import type { ExplainResult } from '../domain/types';
const NI = (): never => { throw new Error('not implemented'); };
/** process.env.EXPO_PUBLIC_PROXY_URL without trailing slash, or null when unset. */
export function getProxyUrl(): string | null { return NI(); }
export function isExplainConfigured(): boolean { return NI(); }
export function explainDifferently(a: {
  questionId: string; chosenIndex: number; installId: string; appUserId: string;
  proxyUrl?: string | null; fetchImpl?: typeof fetch; timeoutMs?: number;
}): Promise<ExplainResult> { return NI(); }
