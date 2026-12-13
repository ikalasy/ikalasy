import Anthropic from "@anthropic-ai/sdk";
import { UpstreamError } from "./errors";
import type { Deps, Env, Question } from "./types";

/**
 * Smallest, cheapest current model (Haiku class), per the claude-api skill's model table
 * ("Claude Haiku 5.5 | claude-haiku-5-5"). Override with the CLAUDE_MODEL var.
 */
export const DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";
export const MAX_TOKENS = 300;
export const CLAUDE_TIMEOUT_MS = 15000;
/** Bump when SYSTEM_PROMPT or buildUserMessage changes, so cached explanations are invalidated. */
export const PROMPT_VERSION = 1;

export const SYSTEM_PROMPT = [
  "You are a patient instructor helping an adult study for a US commercial driver's licence (CDL) knowledge test.",
  "You will be given one multiple-choice practice question, its answer choices, the correct answer, the stored explanation, and the choice the learner picked.",
  "Explain the answer again in 2 to 4 short sentences, using different words from the stored explanation.",
  "Say why the correct answer is right. If the learner picked a wrong answer, also say briefly why that choice is wrong.",
  "Use plain, friendly language a new driver understands.",
  "Do not add regulation numbers, state-specific rules, or any facts that go beyond the stored explanation and the question itself.",
  "Do not give medical or legal advice, and make no promises about passing the test.",
  "Write plain text only: no markdown, no headings, no bullet points, no preamble.",
].join(" ");

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Builds the user turn purely from looked-up content plus the validated choice index. */
export function buildUserMessage(q: Question, chosenIndex: number): string {
  const choices = q.choices.map((c, i) => `${LETTERS[i] ?? String(i + 1)}. ${c}`).join("\n");
  const letter = (i: number) => LETTERS[i] ?? String(i + 1);
  const picked =
    chosenIndex === q.answerIndex
      ? `The learner picked ${letter(chosenIndex)}, which is correct.`
      : `The learner picked ${letter(chosenIndex)} ("${q.choices[chosenIndex]}"), which is wrong.`;
  return [
    `Topic: ${q.packTitle}`,
    "",
    `Question: ${q.prompt}`,
    "",
    "Choices:",
    choices,
    "",
    `Correct answer: ${letter(q.answerIndex)}. ${q.choices[q.answerIndex]}`,
    `Stored explanation: ${q.explanation}`,
    "",
    picked,
    "Explain it differently.",
  ].join("\n");
}

/** Cuts text truncated by max_tokens back to its last complete sentence, if there is one. */
export function trimToLastSentence(text: string): string {
  const m = /^[\s\S]*[.!?](?=\s|$)/.exec(text);
  return m ? m[0].trim() : "";
}

/** Calls the Messages API and returns plain explanation text, or throws UpstreamError. */
export async function explainWithClaude(q: Question, chosenIndex: number, env: Env, deps: Deps): Promise<string> {
  if (!env.ANTHROPIC_API_KEY) throw new UpstreamError("claude", "ANTHROPIC_API_KEY not configured");

  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    fetch: deps.fetch,
    maxRetries: 1,
    timeout: CLAUDE_TIMEOUT_MS,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLAUDE_TIMEOUT_MS);
  let response: Anthropic.Message;
  try {
    response = await client.messages.create(
      {
        model: env.CLAUDE_MODEL || DEFAULT_CLAUDE_MODEL,
        max_tokens: MAX_TOKENS,
        // Short, low-stakes rewrite: thinking off so the whole 300-token cap goes to the answer
        // (accepted on Claude Haiku 5.5 at effort low/medium/high, per the claude-api skill).
        thinking: { type: "disabled" },
        output_config: { effort: "low" },
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildUserMessage(q, chosenIndex) }],
      },
      { signal: controller.signal },
    );
  } catch (err) {
    let detail = "request failed";
    if (err instanceof Anthropic.APIConnectionTimeoutError) detail = "timeout";
    else if (err instanceof Anthropic.RateLimitError) detail = "rate limited (429)";
    else if (err instanceof Anthropic.APIConnectionError) detail = "connection error";
    else if (err instanceof Anthropic.APIError) detail = `HTTP ${err.status ?? "?"}`;
    else if (err instanceof Error && err.name === "AbortError") detail = "aborted (timeout)";
    throw new UpstreamError("claude", detail);
  } finally {
    clearTimeout(timer);
  }

  if (response.stop_reason === "refusal") throw new UpstreamError("claude", "refusal");

  let text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  if (response.stop_reason === "max_tokens") text = trimToLastSentence(text);
  if (!text) throw new UpstreamError("claude", `empty response (stop_reason ${response.stop_reason})`);
  return text;
}
