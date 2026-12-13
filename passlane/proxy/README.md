# PassLane explanation proxy

A Cloudflare Worker behind PassLane Pro's "explain this differently" button. The app sends a
question id and the index of the answer the user picked; the Worker checks the user's `pro`
entitlement with RevenueCat (only the PassLane Pro subscription grants it; the one-time Full Unlock
grants `unlock`, which this Worker does not accept, so a Full Unlock customer without Pro gets 401), enforces a daily quota, and returns a short alternative explanation
written by Claude (cached per question and choice). No API key ships in the app.

## Architecture

```
app ──POST /v1/explain──▶ Worker ──GET /v1/subscribers/{id}──▶ RevenueCat   (entitlement, cached in KV)
                            │
                            ├── KV: quota counters, entitlement cache, explanation cache
                            │
                            └──POST /v1/messages──▶ Anthropic Claude API    (only on a cache miss)
```

Request flow (`src/handler.ts`):

1. Routing: only `/v1/explain`. `OPTIONS` → 204 with CORS headers; other methods → 405; other paths → 404.
2. `Authorization: Bearer <RevenueCat app user id>` is parsed; missing or malformed → 401.
3. Body parsed (max 2 KB) and validated: `installId`, `questionId` looked up in the bundled
   question map, `chosenIndex` an integer within that question's choices → otherwise 400.
   Any other field in the body (for example `prompt`) is ignored and never reaches Claude.
4. Entitlement (`pro` only): KV cache, else RevenueCat. Not entitled → 401. RevenueCat failure → 502.
5. Quota: per-user and per-install counters for the current UTC day. Either exhausted → 429.
6. Explanation: KV cache, else Claude. Claude failure → 502 and **no quota is consumed**.
7. Both counters are incremented; `{ explanation, remainingToday }` is returned.

Files:

| Path | Purpose |
|---|---|
| `src/index.ts` | Default Worker export; wires real `fetch`, clock and the bundled questions into the handler |
| `src/handler.ts` | Routing, validation, CORS, the request flow above |
| `src/entitlement.ts` | Bearer parsing, RevenueCat call, entitlement cache |
| `src/quota.ts` | Daily counters |
| `src/claude.ts` | Model, system prompt, user-message builder, Messages API call |
| `scripts/bundle-packs.mjs` | Builds `src/generated/questions.json` from `../content/packs/` |
| `test/` | Vitest tests with mocked upstreams, an in-memory KV and a fixture question map |

### Question bundle

`scripts/bundle-packs.mjs` reads `../content/packs/index.json` and every pack file and writes
`src/generated/questions.json` (`questionId -> { packId, packTitle, packVersion, prompt, choices,
answerIndex, explanation, contentHash }`). It runs automatically before `build`, `test`,
`typecheck`, `dev` and `deploy`; the output is git-ignored. Packs listed in the index but not yet
written are skipped with a warning; pack files not yet in the index are included. Duplicate
question ids or malformed questions fail the build. **Redeploy after content changes** so the proxy
knows about new questions (unknown ids get 400).

## Contract

`POST /v1/explain`

Request body: `{ "questionId": string, "chosenIndex": number, "installId": string }`
Header: `Authorization: Bearer <RevenueCat app user id>`

| Status | Body | When |
|---|---|---|
| 200 | `{ "explanation": string, "remainingToday": number }` | `remainingToday` = per-user requests left today after this one |
| 400 | `{ "error": string }` | invalid JSON, body > 2 KB, unknown `questionId`, `chosenIndex` not an integer within the question's choices, `installId` missing / not a string / not 1-128 printable ASCII without spaces |
| 401 | `{ "error": "not entitled" }` | missing or malformed Authorization, no active `pro` entitlement (an `unlock`-only customer is refused) |
| 429 | `{ "error": "daily limit reached" }` | per-user or per-install counter exhausted for the UTC day |
| 404 / 405 | `{ "error": string }` | other path / other method (405 carries `Allow: POST, OPTIONS`) |
| 502 | `{ "error": string }` | RevenueCat or Claude failed (also a Claude refusal or empty answer) |

App user ids must be 1-128 characters from `A-Z a-z 0-9 . _ : $ -` (this covers RevenueCat
anonymous ids such as `$RCAnonymousID:…`). The id is URL-encoded before use.

CORS: `Access-Control-Allow-Origin` is `ALLOWED_ORIGIN` or `*`; methods `POST, OPTIONS`; headers
`authorization, content-type`. `Access-Control-Allow-Credentials` is never sent.

## Environment bindings

| Name | Kind | Required | Notes |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | secret | yes | `wrangler secret put ANTHROPIC_API_KEY` |
| `REVENUECAT_SECRET_KEY` | secret | yes | RevenueCat **secret** API key (v1). `wrangler secret put REVENUECAT_SECRET_KEY` |
| `PASSLANE_KV` | KV namespace | yes | id in `wrangler.toml` (placeholder until you create it) |
| `DAILY_QUOTA` | var | no | default `20`; applies to both the per-user and per-install counters |
| `CLAUDE_MODEL` | var | no | default `claude-haiku-5-5` |
| `ALLOWED_ORIGIN` | var | no | CORS origin for the web preview; default `*` |

No secret is in source, `wrangler.toml` or tests (tests use obvious dummies like `test-dummy-anthropic-key`).

## Deploy

```sh
cd passlane/proxy
npm ci
npx wrangler login

# 1. KV namespace: already created ("passlane-proxy-quota") and set in wrangler.toml. For a new
#    environment: npx wrangler kv namespace create PASSLANE_KV, then put the printed id in wrangler.toml.

# 2. Secrets (prompted, never echoed)
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put REVENUECAT_SECRET_KEY

# 3. Deploy (bundles the packs first via predeploy)
npm run deploy

# 4. Smoke test (use a RevenueCat app user id that has the pro entitlement, e.g. a sandbox tester)
URL=https://passlane-proxy.<your-subdomain>.workers.dev
curl -i -X OPTIONS "$URL/v1/explain"                                  # 204 + CORS headers
curl -s -X POST "$URL/v1/explain" -d '{}'                             # 401 {"error":"not entitled"}
curl -s -X POST "$URL/v1/explain" \
  -H "Authorization: Bearer <app-user-id>" -H "content-type: application/json" \
  -d '{"questionId":"gk-0001","chosenIndex":0,"installId":"smoke-test"}'  # 200 {"explanation":…,"remainingToday":19}
```

Then give the Worker URL to the app as `PROXY_URL`.

## Local development

Create `proxy/.dev.vars` (git-ignored):

```
ANTHROPIC_API_KEY=<your key>
REVENUECAT_SECRET_KEY=<your RevenueCat secret key>
```

```sh
npm run dev          # wrangler dev on http://localhost:8787 with a local KV simulation
npm test             # vitest, no network
npm run typecheck    # tsc --noEmit
npm run build        # wrangler deploy --dry-run --outdir dist
```

## Claude call

- Model: `claude-haiku-5-5` (the current Haiku-class model in the `claude-api` skill's model table),
  overridable with `CLAUDE_MODEL`.
- Called through the official `@anthropic-ai/sdk` (the skill's default for TypeScript projects)
  with the Worker's `fetch` injected, `maxRetries: 1`, a 15 s timeout plus an `AbortController`.
- `max_tokens: 300`, `thinking: {type: "disabled"}` with `output_config.effort: "low"` so the whole
  cap goes to the visible answer (the skill notes disabled thinking is accepted on Haiku 5.5 at
  effort low/medium/high). If you switch `CLAUDE_MODEL` to a model that rejects disabled thinking
  (for example Opus 5.5 or Sonnet 5.5), remove that line in `src/claude.ts`.
- Fixed system prompt: patient CDL instructor, 2-4 short sentences, different words from the stored
  explanation, why the right answer is right and (if wrong) why the pick is wrong, no regulation
  numbers / state rules / new facts, no medical or legal advice, no promises about passing, plain text.
- The user turn is built only from the bundled question (topic, prompt, choices, correct answer,
  stored explanation) plus the validated chosen index. No client text, user id or install id is sent.
- `stop_reason: "refusal"` or an empty answer → 502. `max_tokens` → trimmed to the last complete
  sentence, or 502 if none.

## Cost controls

1. Smallest current model (Haiku class).
2. Output capped at 300 tokens; input is a fixed system prompt plus one question (a few hundred tokens).
3. Explanation cache: `explain:v<PROMPT_VERSION>-<contentHash>:<questionId>:<chosenIndex>`, 30-day TTL.
   At most (questions × choices) distinct Claude calls per 30 days per prompt version, whatever the
   number of users. Changing the prompt (bump `PROMPT_VERSION` in `src/claude.ts`) or a question's
   text/choices/answer/explanation (changes its `contentHash`) invalidates only the affected entries.
   The model id is not in the key; bump `PROMPT_VERSION` if you change models and want fresh text.
4. Quota: `DAILY_QUOTA` (default 20) per user and per install per UTC day.

Cost formula per uncached call:

```
cost ≈ input_tokens × input_price_per_token + output_tokens × output_price_per_token
worst case per day ≤ DAILY_QUOTA × active_pro_users × cost(input ≈ 350, output = 300)
hard ceiling on unique generations ≤ total_questions × choices_per_question per 30 days (cache)
```

For reference, the `claude-api` skill's cached price table (dated 2026-11-03) lists Claude Haiku 5.5
at $0.10 per million input tokens and $0.50 per million output tokens for prompts up to 100K tokens.
With those figures a worst-case uncached call (≈350 in, 300 out) is about $0.000035 + $0.00015 ≈
$0.0002. The 350-token input is an estimate; check `usage` in real responses, and check current
prices on Anthropic's pricing page before budgeting.

## Privacy

- **Sent to Anthropic:** the question's topic title, question text, answer choices, correct answer,
  stored explanation, and which choice the user picked. Nothing typed by the user, no user id, no
  install id, no IP address forwarded by the Worker.
- **Sent to RevenueCat:** the app user id (in the URL) with the Worker's secret key, to read entitlements.
- **Stored in KV:**
  - `quota:<userId>:<YYYY-MM-DD>` and `quota-install:<installId>:<YYYY-MM-DD>`: integer counters, expire after 48 h.
  - `entitlement:<userId>`: `"1"` for up to 10 minutes (never past the entitlement's expiry), `"0"` for 60 s.
  - `explain:…:<questionId>:<chosenIndex>`: explanation text, no user data, expires after 30 days.
- **Logs:** only the upstream name and a short failure detail (status code, "timeout"). User ids,
  install ids and keys are never logged. Cloudflare's own request logs/analytics may record IPs
  according to the account's settings.

## Known limitations and abuse limits (honest version)

- **The bearer id is a weak credential.** A RevenueCat app user id is an identifier, not a secret.
  Anyone who learns a paying user's id could call the proxy as that user, up to their daily quota.
  This is why the quota, the per-install counter and the explanation cache exist: the most an
  attacker gets is `DAILY_QUOTA` explanations per day per stolen id, mostly served from cache, and
  the cost per call is tiny. A stronger design would have the app exchange a signed token (for
  example a short-lived JWT issued after RevenueCat verification, or Play Integrity) for each request.
- **RevenueCat creates subscribers.** `GET /v1/subscribers/{id}` creates a subscriber record when the
  id is unknown, so random ids sent to the proxy create empty RevenueCat customers (they are not
  entitled, so they get 401, and the negative result is cached for 60 s per id). Rate limiting at the
  Cloudflare level (WAF rate-limit rule on `/v1/explain`) is the recommended mitigation if this is abused.
- **The per-install counter is advisory.** `installId` is chosen by the client, so a determined
  caller can rotate it; the per-user counter is the real limit.
- **The quota is approximate.** Workers KV is eventually consistent (writes can take up to about a
  minute to be visible in other locations) and has no atomic increment. Concurrent requests can read
  the same count and both succeed, so a user can briefly exceed the quota. The upgrade path is a
  Durable Object per user (or per user-day) that serialises increments, giving exact counts.
- **Cache hits count against the quota.** Chosen for simplicity and predictability: the user sees
  the same `remainingToday` behaviour whether or not an answer was cached, and the counter cannot be
  used to probe what is cached.
- **The quota is charged only after success.** A Claude failure does not consume quota, so a user
  is never charged for a 502; the trade-off is that the counter is written after the Claude call.
- **Content updates need a redeploy.** The proxy only knows questions present at its last deploy.
- **`wrangler deploy --dry-run` and `wrangler dev` were verified locally; a real deploy and live calls
  to RevenueCat and Anthropic have not been tested** (no network access to those services from the
  build environment).
