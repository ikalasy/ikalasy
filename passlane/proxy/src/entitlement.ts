import { UpstreamError } from "./errors";
import type { Deps, Env } from "./types";

/**
 * Only PassLane Pro (the subscription) grants AI explanations. The one-time Full Unlock grants the
 * `unlock` entitlement, which is deliberately not accepted here.
 */
export const ENTITLEMENT_ID = "pro";
/** Positive results are cached this long (seconds), never past the entitlement's own expiry. */
export const ENTITLEMENT_POSITIVE_TTL = 600;
/** Negative results are cached this long (seconds). 60 is also the Workers KV minimum TTL. */
export const ENTITLEMENT_NEGATIVE_TTL = 60;
const KV_MIN_TTL = 60;
const REVENUECAT_TIMEOUT_MS = 8000;

/**
 * RevenueCat app user ids: 1-128 chars from a conservative set. Covers RevenueCat anonymous ids
 * ("$RCAnonymousID:<hex>") and typical custom ids (UUIDs, alphanumerics with . _ - :).
 */
export const USER_ID_PATTERN = /^[A-Za-z0-9._:$-]{1,128}$/;

/** Extracts the RevenueCat app user id from "Authorization: Bearer <id>", or null if absent/malformed. */
export function parseBearerUserId(header: string | null): string | null {
  if (!header) return null;
  const m = /^Bearer ([^\s]+)$/.exec(header.trim());
  if (!m) return null;
  const id = m[1];
  return USER_ID_PATTERN.test(id) ? id : null;
}

function entitlementKey(userId: string): string {
  return `entitlement:${userId}`;
}

/**
 * True if the user currently has the "pro" entitlement. Throws UpstreamError when RevenueCat
 * cannot answer (network failure, 5xx, our key rejected, unparseable body).
 */
export async function isEntitled(userId: string, env: Env, deps: Deps): Promise<boolean> {
  const kv = env.PASSLANE_KV;
  const cached = await kv.get(entitlementKey(userId));
  if (cached === "1") return true;
  if (cached === "0") return false;

  if (!env.REVENUECAT_SECRET_KEY) throw new UpstreamError("revenuecat", "REVENUECAT_SECRET_KEY not configured");

  const url = `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REVENUECAT_TIMEOUT_MS);
  let res: Response;
  try {
    res = await deps.fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
  } catch (err) {
    throw new UpstreamError("revenuecat", `fetch failed: ${err instanceof Error ? err.name : "unknown"}`);
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 404) {
    await kv.put(entitlementKey(userId), "0", { expirationTtl: ENTITLEMENT_NEGATIVE_TTL });
    return false;
  }
  if (!res.ok) throw new UpstreamError("revenuecat", `HTTP ${res.status}`);

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new UpstreamError("revenuecat", "invalid JSON");
  }

  const ent = (body as { subscriber?: { entitlements?: Record<string, { expires_date?: string | null }> } })
    ?.subscriber?.entitlements?.[ENTITLEMENT_ID];
  const now = deps.now();
  let entitled = false;
  let ttl = ENTITLEMENT_POSITIVE_TTL;
  if (ent && typeof ent === "object") {
    if (ent.expires_date === null || ent.expires_date === undefined) {
      entitled = true; // lifetime / non-expiring entitlement
    } else {
      const expires = Date.parse(ent.expires_date);
      if (Number.isFinite(expires) && expires > now) {
        entitled = true;
        ttl = Math.min(ENTITLEMENT_POSITIVE_TTL, Math.floor((expires - now) / 1000));
      }
    }
  }

  if (entitled) {
    // Don't cache a positive result that would outlive the entitlement (KV can't go below 60 s).
    if (ttl >= KV_MIN_TTL) await kv.put(entitlementKey(userId), "1", { expirationTtl: ttl });
  } else {
    await kv.put(entitlementKey(userId), "0", { expirationTtl: ENTITLEMENT_NEGATIVE_TTL });
  }
  return entitled;
}
