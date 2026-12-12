export interface BundledQuestion {
  packId: string;
  packTitle: string;
  packVersion: number;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  contentHash: string;
}

export function contentHash(q: Pick<BundledQuestion, "prompt" | "choices" | "answerIndex" | "explanation">): string;

export function buildQuestionMap(
  packsDir: string,
  opts?: { warn?: (msg: string) => void },
): { questions: Record<string, BundledQuestion>; packCount: number };
