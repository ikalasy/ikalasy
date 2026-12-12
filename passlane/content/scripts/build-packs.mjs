#!/usr/bin/env node
// Builds content/packs/*.json and packs/index.json from the plain-text authoring
// files in content/src/*.txt. See content/README.md for the format.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Display order of packs in index.json; anything else is appended alphabetically.
export const PACK_ORDER = [
  'cdl-general-knowledge',
  'cdl-air-brakes',
  'cdl-combination-vehicles',
  'cdl-hazardous-materials',
  'cdl-passenger-transport',
  'cdl-tanker-vehicles',
  'cdl-doubles-triples',
  'cdl-school-bus',
];

export function parsePackSource(text, fileLabel = 'source') {
  const meta = {};
  const topics = [];
  const questions = [];
  let topic = null;
  let q = null;
  const fail = (n, msg) => {
    throw new Error(`${fileLabel}:${n}: ${msg}`);
  };
  const finish = (n) => {
    if (!q) return;
    if (!q.prompt) fail(n, 'question without prompt');
    if (q.answerIndex < 0) fail(q.line, `no correct choice marked with "*": ${q.prompt}`);
    if (!q.explanation) fail(q.line, `missing E line: ${q.prompt}`);
    if (!q.source) fail(q.line, `missing S line: ${q.prompt}`);
    questions.push(q);
    q = null;
  };
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith('//')) return;
    if (line.startsWith('@')) {
      const m = /^@(\w+)\s+(.+)$/.exec(line);
      if (!m) fail(n, 'bad @meta line');
      meta[m[1]] = m[2];
      return;
    }
    if (line.startsWith('## ')) {
      finish(n);
      const [id, title] = line.slice(3).split('|').map((s) => s.trim());
      if (!id || !title) fail(n, 'topic line must be "## id | Title"');
      topic = { id, title };
      topics.push(topic);
      return;
    }
    const tag = line[0];
    const rest = line.slice(1).trim();
    if (line[1] !== ' ') fail(n, `unrecognised line: ${line}`);
    if (tag === 'Q') {
      finish(n);
      if (!topic) fail(n, 'question before any topic');
      q = { line: n, topicId: topic.id, prompt: rest, choices: [], answerIndex: -1 };
    } else if (!q) {
      fail(n, 'line outside a question');
    } else if (tag === '-') {
      q.choices.push(rest);
    } else if (tag === '*') {
      if (q.answerIndex >= 0) fail(n, 'more than one correct choice marked');
      q.answerIndex = q.choices.length;
      q.choices.push(rest);
    } else if (tag === 'E') {
      q.explanation = rest;
    } else if (tag === 'S') {
      q.source = `CDL Manual section ${rest}`;
    } else {
      fail(n, `unrecognised line: ${line}`);
    }
  });
  finish(lines.length);

  for (const key of ['pack', 'prefix', 'exam', 'title', 'description', 'version', 'free', 'passMark', 'examQuestionCount']) {
    if (!(key in meta)) throw new Error(`${fileLabel}: missing @${key}`);
  }
  return {
    packId: meta.pack,
    exam: meta.exam,
    title: meta.title,
    description: meta.description,
    version: Number(meta.version),
    free: meta.free === 'true',
    passMark: Number(meta.passMark),
    examQuestionCount: Number(meta.examQuestionCount),
    topics,
    questions: questions.map((x, i) => ({
      id: `${meta.prefix}-${String(i + 1).padStart(4, '0')}`,
      topicId: x.topicId,
      prompt: x.prompt,
      choices: x.choices,
      answerIndex: x.answerIndex,
      explanation: x.explanation,
      source: x.source,
    })),
  };
}

export function buildIndex(packs) {
  const rank = (id) => {
    const i = PACK_ORDER.indexOf(id);
    return i < 0 ? PACK_ORDER.length : i;
  };
  return [...packs]
    .sort((a, b) => rank(a.packId) - rank(b.packId) || a.packId.localeCompare(b.packId))
    .map((p) => ({
      packId: p.packId,
      title: p.title,
      description: p.description,
      free: p.free,
      questionCount: p.questions.length,
    }));
}

export function buildAll(srcDir = join(root, 'src'), outDir = join(root, 'packs')) {
  mkdirSync(outDir, { recursive: true });
  const packs = [];
  for (const f of readdirSync(srcDir).filter((f) => f.endsWith('.txt')).sort()) {
    const pack = parsePackSource(readFileSync(join(srcDir, f), 'utf8'), f);
    if (`${pack.packId}.txt` !== f) throw new Error(`${f}: @pack must equal the file name`);
    writeFileSync(join(outDir, `${pack.packId}.json`), JSON.stringify(pack, null, 2) + '\n');
    packs.push(pack);
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(buildIndex(packs), null, 2) + '\n');
  return packs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const packs = buildAll();
  for (const p of packs) console.log(`${p.packId}: ${p.questions.length} questions`);
  console.log(`total: ${packs.reduce((n, p) => n + p.questions.length, 0)} questions in ${packs.length} packs`);
}
