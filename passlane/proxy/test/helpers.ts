import { vi } from "vitest";
import type { Deps, Env, KVLike, QuestionMap } from "../src/types";

/** Small fixture question map, independent of the live content packs. */
export const FIXTURE_QUESTIONS: QuestionMap = {
  "fx-0001": {
    packId: "fixture-pack",
    packTitle: "Fixture Pack",
    packVersion: 1,
    prompt: "What should you do before driving a commercial vehicle each day?",
    choices: ["Skip the inspection", "Do a pre-trip inspection", "Only check the radio", "Wash the truck"],
    answerIndex: 1,
    explanation: "A pre-trip inspection finds problems before they cause a breakdown or crash.",
    contentHash: "aaaaaaaaaaaa",
  },
  "fx-0002": {
    packId: "fixture-pack",
    packTitle: "Fixture Pack",
    packVersion: 1,
    prompt: "Three-choice fixture question?",
    choices: ["One", "Two", "Three"],
    answerIndex: 0,
    explanation: "One is the fixture answer.",
    contentHash: "bbbbbbbbbbbb",
  },
};

export const DUMMY_ANTHROPIC_KEY = "test-dummy-anthropic-key";
export const DUMMY_REVENUECAT_KEY = "test-dummy-revenuecat-key";
export const USER_ID = "$RCAnonymousID:0123456789abcdef";
export const INSTALL_ID = "install-1234";

export class MemoryKV implements KVLike {
  store = new Map<string, { value: string; ttl?: number }>();
  async get(key: string): Promise<string | null> {
    return this.store.get(key)?.value ?? null;
  }
  async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
    this.store.set(key, { value, ttl: options?.expirationTtl });
  }
}

export function makeEnv(overrides: Partial<Env> = {}): Env & { PASSLANE_KV: MemoryKV } {
  return {
    ANTHROPIC_API_KEY: DUMMY_ANTHROPIC_KEY,
    REVENUECAT_SECRET_KEY: DUMMY_REVENUECAT_KEY,
    PASSLANE_KV: new MemoryKV(),
    DAILY_QUOTA: "20",
    CLAUDE_MODEL: "claude-haiku-5-5",
    ...overrides,
  } as Env & { PASSLANE_KV: MemoryKV };
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function claudeMessage(text: string, stopReason = "end_turn"): unknown {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: text ? [{ type: "text", text }] : [],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 50 },
  };
}

export function entitledSubscriber(expires: string | null = "2099-01-01T00:00:00Z"): unknown {
  return {
    subscriber: {
      entitlements: { pro: { expires_date: expires, product_identifier: "passlane_pro_annual" } },
    },
  };
}

/** A customer who bought only the one-time Full Unlock: `unlock` entitlement, no `pro`. */
export function unlockOnlySubscriber(): unknown {
  return {
    subscriber: {
      entitlements: { unlock: { expires_date: null, product_identifier: "passlane_full_unlock" } },
      non_subscriptions: { passlane_full_unlock: [{ id: "np_1", purchase_date: "2026-12-01T00:00:00Z", store: "play_store" }] },
    },
  };
}

export interface UpstreamConfig {
  revenuecat?: () => Response | Promise<Response>;
  claude?: () => Response | Promise<Response>;
}

export interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | null;
}

/** A fetch mock that routes RevenueCat and Anthropic URLs and records every call. */
export function makeFetch(cfg: UpstreamConfig = {}) {
  const calls: RecordedCall[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req = new Request(input, init);
    const body = req.method === "GET" ? null : await req.text();
    calls.push({ url: req.url, headers: req.headers, body });
    if (req.url.startsWith("https://api.revenuecat.com/")) {
      return cfg.revenuecat ? cfg.revenuecat() : jsonResponse(200, entitledSubscriber());
    }
    if (req.url.startsWith("https://api.anthropic.com/")) {
      return cfg.claude ? cfg.claude() : jsonResponse(200, claudeMessage("A fresh explanation."));
    }
    throw new Error(`unexpected fetch to ${req.url}`);
  });
  const claudeCalls = () => calls.filter((c) => c.url.startsWith("https://api.anthropic.com/"));
  const rcCalls = () => calls.filter((c) => c.url.startsWith("https://api.revenuecat.com/"));
  return { fetch: fn as unknown as typeof fetch, calls, claudeCalls, rcCalls };
}

export function makeDeps(fetchFn: typeof fetch, nowIso = "2026-12-12T10:00:00Z"): Deps & { setNow(iso: string): void } {
  let now = Date.parse(nowIso);
  return {
    fetch: fetchFn,
    now: () => now,
    questions: FIXTURE_QUESTIONS,
    setNow(iso: string) {
      now = Date.parse(iso);
    },
  };
}

export function explainRequest(
  body: unknown,
  opts: { auth?: string | null; method?: string; path?: string; rawBody?: string } = {},
): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const auth = opts.auth === undefined ? `Bearer ${USER_ID}` : opts.auth;
  if (auth !== null) headers["authorization"] = auth;
  const method = opts.method ?? "POST";
  return new Request(`https://proxy.example.test${opts.path ?? "/v1/explain"}`, {
    method,
    headers,
    body: method === "GET" || method === "HEAD" || method === "OPTIONS" ? undefined : (opts.rawBody ?? JSON.stringify(body)),
  });
}

export const VALID_BODY = { questionId: "fx-0001", chosenIndex: 0, installId: INSTALL_ID };
