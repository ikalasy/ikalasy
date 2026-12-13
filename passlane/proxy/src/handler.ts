import { explainWithClaude, PROMPT_VERSION } from "./claude";
import { isEntitled, parseBearerUserId } from "./entitlement";
import { HttpError, UpstreamError } from "./errors";
import { consumeQuota, dailyLimit, readQuota } from "./quota";
import type { Deps, Env, ExecutionContextLike, Question } from "./types";

export const EXPLAIN_PATH = "/v1/explain";
export const EXPLANATION_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_BODY_BYTES = 2048;
const INSTALL_ID_PATTERN = /^[\x21-\x7e]{1,128}$/; // 1-128 printable ASCII, no spaces

function corsHeaders(env: Env): Record<string, string> {
  const origin = env.ALLOWED_ORIGIN || "*";
  const h: Record<string, string> = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Max-Age": "86400",
  };
  // Never send Access-Control-Allow-Credentials; the bearer id travels in a header, not a cookie.
  if (origin !== "*") h["Vary"] = "Origin";
  return h;
}

function json(status: number, body: unknown, env: Env, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(env), ...extra },
  });
}

function errorResponse(status: number, message: string, env: Env, extra: Record<string, string> = {}): Response {
  return json(status, { error: message }, env, extra);
}

export function explanationCacheKey(questionId: string, q: Question, chosenIndex: number): string {
  return `explain:v${PROMPT_VERSION}-${q.contentHash}:${questionId}:${chosenIndex}`;
}

interface ValidRequest {
  questionId: string;
  question: Question;
  chosenIndex: number;
  installId: string;
}

async function parseBody(request: Request, deps: Deps): Promise<ValidRequest> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new HttpError(400, "request body too large");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "invalid JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "invalid request");
  // Only these three fields are read; anything else in the body (e.g. "prompt") is ignored.
  const { questionId, chosenIndex, installId } = body as Record<string, unknown>;

  if (typeof installId !== "string" || !INSTALL_ID_PATTERN.test(installId)) {
    throw new HttpError(400, "invalid installId");
  }
  if (typeof questionId !== "string" || questionId.length === 0 || questionId.length > 64) {
    throw new HttpError(400, "unknown question");
  }
  const question = Object.prototype.hasOwnProperty.call(deps.questions, questionId)
    ? deps.questions[questionId]
    : undefined;
  if (!question) throw new HttpError(400, "unknown question");
  if (
    typeof chosenIndex !== "number" ||
    !Number.isInteger(chosenIndex) ||
    chosenIndex < 0 ||
    chosenIndex >= question.choices.length
  ) {
    throw new HttpError(400, "invalid chosenIndex");
  }
  return { questionId, question, chosenIndex, installId };
}

async function handleExplain(request: Request, env: Env, deps: Deps): Promise<Response> {
  const userId = parseBearerUserId(request.headers.get("Authorization"));
  if (!userId) return errorResponse(401, "not entitled", env);

  const req = await parseBody(request, deps);
  const kv = env.PASSLANE_KV;

  if (!(await isEntitled(userId, env, deps))) return errorResponse(401, "not entitled", env);

  const limit = dailyLimit(env.DAILY_QUOTA);
  const now = deps.now();
  const quota = await readQuota(kv, userId, req.installId, now);
  if (quota.userUsed >= limit || quota.installUsed >= limit) {
    return errorResponse(429, "daily limit reached", env);
  }

  const cacheKey = explanationCacheKey(req.questionId, req.question, req.chosenIndex);
  let explanation = await kv.get(cacheKey);
  if (!explanation) {
    explanation = await explainWithClaude(req.question, req.chosenIndex, env, deps); // throws -> 502, no quota used
    await kv.put(cacheKey, explanation, { expirationTtl: EXPLANATION_TTL_SECONDS });
  }

  // Cache hits count against the quota too (simple and predictable; see README).
  await consumeQuota(kv, quota);
  const remainingToday = Math.max(0, limit - (quota.userUsed + 1));
  return json(200, { explanation, remainingToday }, env);
}

/** The Worker's request handler, with injectable dependencies for tests. */
export async function handleRequest(
  request: Request,
  env: Env,
  _ctx: ExecutionContextLike | undefined,
  deps: Deps,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== EXPLAIN_PATH) return errorResponse(404, "not found", env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(env) });
  if (request.method !== "POST") return errorResponse(405, "method not allowed", env, { Allow: "POST, OPTIONS" });

  try {
    return await handleExplain(request, env, deps);
  } catch (err) {
    if (err instanceof UpstreamError) {
      // Log only the upstream name and a short detail; never user ids, install ids or keys.
      console.error(`upstream failure: ${err.upstream}: ${err.detail}`);
      return errorResponse(502, err.message, env);
    }
    if (err instanceof HttpError) return errorResponse(err.status, err.message, env);
    console.error(`unexpected error: ${err instanceof Error ? err.name : "unknown"}`);
    return errorResponse(500, "internal error", env);
  }
}
