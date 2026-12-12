import type { KVLike } from "./types";

export const DEFAULT_DAILY_QUOTA = 20;
/** Counters live ~48 h so a key for "today" always outlives the UTC day it counts. */
export const QUOTA_TTL_SECONDS = 48 * 60 * 60;

export function dailyLimit(raw: string | undefined): number {
  const n = raw === undefined ? NaN : Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_DAILY_QUOTA;
}

/** UTC calendar day, YYYY-MM-DD. */
export function utcDay(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function userQuotaKey(userId: string, day: string): string {
  return `quota:${userId}:${day}`;
}

export function installQuotaKey(installId: string, day: string): string {
  return `quota-install:${installId}:${day}`;
}

async function readCount(kv: KVLike, key: string): Promise<number> {
  const v = await kv.get(key);
  const n = v === null ? 0 : Number(v);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export interface QuotaState {
  userKey: string;
  installKey: string;
  userUsed: number;
  installUsed: number;
}

export async function readQuota(kv: KVLike, userId: string, installId: string, nowMs: number): Promise<QuotaState> {
  const day = utcDay(nowMs);
  const userKey = userQuotaKey(userId, day);
  const installKey = installQuotaKey(installId, day);
  const [userUsed, installUsed] = await Promise.all([readCount(kv, userKey), readCount(kv, installKey)]);
  return { userKey, installKey, userUsed, installUsed };
}

/**
 * Records one use against both counters. Read-modify-write on eventually consistent KV: under
 * concurrent requests the count can undershoot (see README, "Known limitations").
 */
export async function consumeQuota(kv: KVLike, state: QuotaState): Promise<void> {
  await Promise.all([
    kv.put(state.userKey, String(state.userUsed + 1), { expirationTtl: QUOTA_TTL_SECONDS }),
    kv.put(state.installKey, String(state.installUsed + 1), { expirationTtl: QUOTA_TTL_SECONDS }),
  ]);
}
