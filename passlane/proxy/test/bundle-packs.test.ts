import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildQuestionMap } from "../scripts/bundle-packs.mjs";

function writeFixturePacks(files: Record<string, unknown>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "passlane-packs-"));
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(path.join(dir, name), JSON.stringify(content));
  return dir;
}

const packA = {
  packId: "pack-a",
  exam: "cdl",
  title: "Pack A",
  version: 3,
  free: true,
  questions: [
    { id: "a-1", topicId: "t", prompt: "Q1?", choices: ["x", "y", "z"], answerIndex: 2, explanation: "Because z.", source: "s" },
    { id: "a-2", topicId: "t", prompt: "Q2?", choices: ["x", "y", "z", "w"], answerIndex: 0, explanation: "Because x.", source: "s" },
  ],
};
const packB = {
  packId: "pack-b",
  title: "Pack B",
  version: 1,
  questions: [{ id: "b-1", prompt: "Q3?", choices: ["p", "q", "r"], answerIndex: 1, explanation: "Because q." }],
};

describe("bundle-packs", () => {
  it("builds a questionId map from a fixture packs directory, skipping listed-but-missing packs", () => {
    const dir = writeFixturePacks({
      "index.json": [
        { packId: "pack-a", title: "Pack A" },
        { packId: "pack-missing", title: "Not written yet" },
      ],
      "pack-a.json": packA,
      "pack-b.json": packB, // present but not in index.json: still included
    });
    const warnings: string[] = [];
    const { questions, packCount } = buildQuestionMap(dir, { warn: (m) => warnings.push(m) });
    expect(packCount).toBe(2);
    expect(Object.keys(questions).sort()).toEqual(["a-1", "a-2", "b-1"]);
    expect(questions["a-1"]).toMatchObject({
      packId: "pack-a",
      packTitle: "Pack A",
      packVersion: 3,
      prompt: "Q1?",
      choices: ["x", "y", "z"],
      answerIndex: 2,
      explanation: "Because z.",
    });
    expect(questions["a-1"].contentHash).toMatch(/^[0-9a-f]{12}$/);
    expect(questions["a-1"]).not.toHaveProperty("source");
    expect(warnings.some((w) => w.includes("pack-missing"))).toBe(true);
    expect(warnings.some((w) => w.includes("pack-b.json"))).toBe(true);
  });

  it("changes the content hash when the explanation changes", () => {
    const d1 = writeFixturePacks({ "pack-b.json": packB });
    const d2 = writeFixturePacks({
      "pack-b.json": { ...packB, questions: [{ ...packB.questions[0], explanation: "Edited." }] },
    });
    const h1 = buildQuestionMap(d1, { warn: () => {} }).questions["b-1"].contentHash;
    const h2 = buildQuestionMap(d2, { warn: () => {} }).questions["b-1"].contentHash;
    expect(h1).not.toBe(h2);
  });

  it("rejects duplicate question ids across packs", () => {
    const dir = writeFixturePacks({
      "pack-a.json": packA,
      "pack-b.json": { ...packB, questions: [{ ...packB.questions[0], id: "a-1" }] },
    });
    expect(() => buildQuestionMap(dir, { warn: () => {} })).toThrow(/duplicate question id a-1/);
  });

  it("rejects an out-of-range answerIndex", () => {
    const dir = writeFixturePacks({ "pack-b.json": { ...packB, questions: [{ ...packB.questions[0], answerIndex: 3 }] } });
    expect(() => buildQuestionMap(dir, { warn: () => {} })).toThrow(/answerIndex/);
  });
});
