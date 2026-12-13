/** One question as bundled by scripts/bundle-packs.mjs. */
export interface Question {
  packId: string;
  packTitle: string;
  packVersion: number;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  /** Short hash of prompt, choices, answer and explanation; part of the explanation cache key. */
  contentHash: string;
}

export type QuestionMap = Record<string, Question>;

/** The subset of Workers KV the proxy uses (a real KVNamespace satisfies it). */
export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** Worker environment bindings. Secrets come only from here, never from source. */
export interface Env {
  /** Secret (wrangler secret put ANTHROPIC_API_KEY). */
  ANTHROPIC_API_KEY?: string;
  /** Secret (wrangler secret put REVENUECAT_SECRET_KEY). */
  REVENUECAT_SECRET_KEY?: string;
  /** KV namespace binding for quota counters, entitlement cache and explanation cache. */
  PASSLANE_KV: KVLike;
  /** Requests per user (and per install) per UTC day. Default 20. */
  DAILY_QUOTA?: string;
  /** Claude model id. Default DEFAULT_CLAUDE_MODEL. */
  CLAUDE_MODEL?: string;
  /** Optional CORS origin. Default "*" (no credentials are ever allowed). */
  ALLOWED_ORIGIN?: string;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

/** Injectable dependencies so tests need no network, real clock or live content. */
export interface Deps {
  fetch: typeof fetch;
  /** Milliseconds since the epoch. */
  now: () => number;
  questions: QuestionMap;
}
