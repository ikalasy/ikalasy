#!/usr/bin/env node
// Builds the proxy's own copy of the question bank from ../content/packs.
//
// Output: src/generated/questions.json, a map
//   questionId -> { packId, packTitle, packVersion, prompt, choices, answerIndex, explanation, contentHash }
//
// The generated file is git-ignored and rebuilt before every build, test, typecheck, dev and
// deploy run (see the pre* scripts in package.json), so it always reflects whatever packs exist.
// Packs listed in index.json whose file is missing are skipped with a warning (content is still
// being written); pack files present but not yet listed in index.json are included too.
//
// Usage: node scripts/bundle-packs.mjs [packsDir] [outFile]

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PACKS_DIR = path.resolve(here, "../../content/packs");
const DEFAULT_OUT_FILE = path.resolve(here, "../src/generated/questions.json");

function fail(msg) {
  throw new Error(`bundle-packs: ${msg}`);
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

export function contentHash(q) {
  return createHash("sha256")
    .update(JSON.stringify([q.prompt, q.choices, q.answerIndex, q.explanation]))
    .digest("hex")
    .slice(0, 12);
}

/**
 * Reads every pack under packsDir and returns the question map.
 * @param {string} packsDir
 * @param {{ warn?: (msg: string) => void }} [opts]
 */
export function buildQuestionMap(packsDir, opts = {}) {
  const warn = opts.warn ?? ((m) => console.warn(m));
  if (!existsSync(packsDir)) fail(`packs directory not found: ${packsDir}`);

  const packIds = [];
  const indexPath = path.join(packsDir, "index.json");
  if (existsSync(indexPath)) {
    const index = JSON.parse(readFileSync(indexPath, "utf8"));
    if (!Array.isArray(index)) fail("index.json must be an array");
    for (const entry of index) {
      if (!entry || !isNonEmptyString(entry.packId)) fail("index.json entry without packId");
      packIds.push(entry.packId);
    }
  } else {
    warn(`bundle-packs: no index.json in ${packsDir}; using every *.json file`);
  }
  for (const file of readdirSync(packsDir).sort()) {
    if (!file.endsWith(".json") || file === "index.json") continue;
    const id = file.slice(0, -".json".length);
    if (!packIds.includes(id)) {
      warn(`bundle-packs: ${file} is not listed in index.json; including it anyway`);
      packIds.push(id);
    }
  }

  const questions = {};
  let packCount = 0;
  for (const packId of packIds) {
    const file = path.join(packsDir, `${packId}.json`);
    if (!existsSync(file)) {
      warn(`bundle-packs: ${packId}.json listed in index.json but not present yet; skipping`);
      continue;
    }
    const pack = JSON.parse(readFileSync(file, "utf8"));
    if (pack.packId !== packId) fail(`${file}: packId "${pack.packId}" does not match file name`);
    if (!isNonEmptyString(pack.title)) fail(`${file}: missing title`);
    if (!Array.isArray(pack.questions)) fail(`${file}: questions must be an array`);
    const packVersion = Number.isInteger(pack.version) ? pack.version : 0;
    for (const q of pack.questions) {
      const where = `${file}: question ${q && q.id}`;
      if (!q || !isNonEmptyString(q.id)) fail(`${file}: question without id`);
      if (!isNonEmptyString(q.prompt)) fail(`${where}: missing prompt`);
      if (!Array.isArray(q.choices) || q.choices.length < 2 || !q.choices.every(isNonEmptyString)) {
        fail(`${where}: choices must be an array of non-empty strings`);
      }
      if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= q.choices.length) {
        fail(`${where}: answerIndex out of range`);
      }
      if (!isNonEmptyString(q.explanation)) fail(`${where}: missing explanation`);
      if (Object.prototype.hasOwnProperty.call(questions, q.id)) {
        fail(`duplicate question id ${q.id} (in ${packId} and ${questions[q.id].packId})`);
      }
      const entry = {
        packId,
        packTitle: pack.title,
        packVersion,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
      };
      entry.contentHash = contentHash(entry);
      questions[q.id] = entry;
    }
    packCount++;
  }
  return { questions, packCount };
}

function main() {
  const packsDir = path.resolve(process.argv[2] ?? DEFAULT_PACKS_DIR);
  const outFile = path.resolve(process.argv[3] ?? DEFAULT_OUT_FILE);
  const { questions, packCount } = buildQuestionMap(packsDir);
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(questions) + "\n");
  console.log(
    `bundle-packs: wrote ${Object.keys(questions).length} questions from ${packCount} pack(s) to ${path.relative(process.cwd(), outFile)}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
