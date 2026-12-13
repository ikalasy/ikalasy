// Shared helpers for the content tests: builds small, valid pack sets in a temp
// directory so each test can break exactly one rule. Not a test file itself.
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REQUIRED_PACKS } from '../scripts/validate.mjs';
import { buildIndex } from '../scripts/build-packs.mjs';

export const PREFIXES = {
  'cdl-general-knowledge': 'gk',
  'cdl-air-brakes': 'ab',
  'cdl-combination-vehicles': 'cv',
  'cdl-hazardous-materials': 'hm',
  'cdl-passenger-transport': 'pt',
  'cdl-tanker-vehicles': 'tv',
  'cdl-doubles-triples': 'dt',
  'cdl-school-bus': 'sb',
};

/** A small schema-valid pack with `count` questions in two topics. */
export function makePack(packId, { count = 4, prefix = PREFIXES[packId] ?? 'xx' } = {}) {
  const topics = [
    { id: 'topic-one', title: 'Topic one' },
    { id: 'topic-two', title: 'Topic two' },
  ];
  const questions = [];
  for (let i = 1; i <= count; i++) {
    questions.push({
      id: `${prefix}-${String(i).padStart(4, '0')}`,
      topicId: i % 2 ? 'topic-one' : 'topic-two',
      prompt: `${packId} sample question number ${i}?`,
      choices: ['First choice', 'Second choice', 'Third choice', 'Fourth choice'],
      answerIndex: i % 4,
      explanation: 'Because the manual says so.',
      source: 'CDL Manual section 2.1',
    });
  }
  return {
    packId,
    exam: 'cdl',
    title: `Title of ${packId}`,
    description: 'One sentence.',
    version: 1,
    free: packId === 'cdl-general-knowledge',
    passMark: 0.8,
    examQuestionCount: Math.min(2, count),
    topics,
    questions,
  };
}

/** All eight v1 packs, keyed by packId. */
export function makePackSet() {
  return Object.fromEntries(REQUIRED_PACKS.map((id) => [id, makePack(id)]));
}

/**
 * Writes the packs (and, unless index === false, an index.json) to a new temp
 * directory. `index` may be an explicit array to write instead of the built one.
 * `files` lets a test write a pack under a different file name.
 */
export function writePackSet(packs, { index, files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'passlane-packs-'));
  for (const [id, pack] of Object.entries(packs)) {
    const name = files[id] ?? `${id}.json`;
    writeFileSync(join(dir, name), typeof pack === 'string' ? pack : JSON.stringify(pack, null, 2));
  }
  if (index !== false) {
    const list = index ?? buildIndex(Object.values(packs).filter((p) => typeof p === 'object'));
    writeFileSync(join(dir, 'index.json'), JSON.stringify(list, null, 2));
  }
  return dir;
}

export function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

/** True if any message in the list contains every given fragment. */
export function hasMessage(list, ...fragments) {
  return list.some((m) => fragments.every((f) => m.includes(f)));
}
