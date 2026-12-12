// Checks the real content in content/src and content/packs. The first test requires
// all eight v1 packs, so it fails until every pack has been written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePacks, REQUIRED_PACKS } from '../scripts/validate.mjs';
import { parsePackSource, buildIndex } from '../scripts/build-packs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packsDir = join(root, 'packs');
const srcDir = join(root, 'src');
const sources = readdirSync(srcDir).filter((f) => f.endsWith('.txt')).sort();

test('content/packs validates with all eight v1 packs present', () => {
  const { errors } = validatePacks(packsDir, { requiredPacks: REQUIRED_PACKS });
  assert.deepEqual(errors, []);
});

test('every generated pack matches its source (packs/*.json are not hand-edited)', () => {
  for (const f of sources) {
    const fromSource = parsePackSource(readFileSync(join(srcDir, f), 'utf8'), f);
    const onDisk = JSON.parse(readFileSync(join(packsDir, f.replace(/\.txt$/, '.json')), 'utf8'));
    assert.deepEqual(onDisk, fromSource, `${f}: packs/ is out of date, run npm run build`);
  }
  const packs = sources.map((f) => parsePackSource(readFileSync(join(srcDir, f), 'utf8'), f));
  const index = JSON.parse(readFileSync(join(packsDir, 'index.json'), 'utf8'));
  assert.deepEqual(index, buildIndex(packs), 'index.json is out of date, run npm run build');
});

test('General Knowledge: free, about 120 questions, every topic has at least 8', () => {
  const gk = JSON.parse(readFileSync(join(packsDir, 'cdl-general-knowledge.json'), 'utf8'));
  assert.equal(gk.free, true);
  assert.ok(gk.questions.length >= 110, `only ${gk.questions.length} questions`);
  for (const t of gk.topics) {
    const n = gk.questions.filter((q) => q.topicId === t.id).length;
    assert.ok(n >= 8, `topic ${t.id} has only ${n} questions`);
  }
});

test('General Knowledge: no answer position holds more than 45% of questions', () => {
  const gk = JSON.parse(readFileSync(join(packsDir, 'cdl-general-knowledge.json'), 'utf8'));
  const positions = [0, 0, 0, 0];
  for (const q of gk.questions) positions[q.answerIndex]++;
  assert.ok(Math.max(...positions) / gk.questions.length <= 0.45, `positions ${positions}`);
});
