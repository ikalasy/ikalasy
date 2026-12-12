import questions from "./generated/questions.json";
import { handleRequest } from "./handler";
import type { Env, ExecutionContextLike, QuestionMap } from "./types";

// src/generated/questions.json is produced by scripts/bundle-packs.mjs before every
// build/test/typecheck/dev/deploy and is git-ignored.
const QUESTIONS = questions as unknown as QuestionMap;

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContextLike): Promise<Response> {
    return handleRequest(request, env, ctx, {
      fetch: (input, init) => fetch(input, init),
      now: () => Date.now(),
      questions: QUESTIONS,
    });
  },
};
