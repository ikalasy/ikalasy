import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePackSource, buildIndex, buildAll, PACK_ORDER } from '../scripts/build-packs.mjs';
import { validatePacks } from '../scripts/validate.mjs';
import { cleanup } from './fixtures.mjs';

const HEADER = `@pack cdl-air-brakes
@prefix ab
@exam cdl
@title Air Brakes
@description One sentence.
@version 2
@free false
@passMark 0.8
@examQuestionCount 2
`;

const SAMPLE = `${HEADER}
// a comment line is ignored
## parts | Parts of the system

Q First question?
- wrong one
* right one
- wrong two
- wrong three
E Because.
S 5.1

Q Second question?
* right first
- wrong
- wrong again
E Also because.
S 5.2

## using | Using air brakes

Q Third question?
- a
- b
* c
E Reason.
S 5.4
`;

describe('parsePackSource', () => {
  const pack = parsePackSource(SAMPLE, 'sample.txt');

  test('reads the metadata with the right types', () => {
    assert.equal(pack.packId, 'cdl-air-brakes');
    assert.equal(pack.exam, 'cdl');
    assert.equal(pack.title, 'Air Brakes');
    assert.equal(pack.description, 'One sentence.');
    assert.equal(pack.version, 2);
    assert.equal(pack.free, false);
    assert.equal(pack.passMark, 0.8);
    assert.equal(pack.examQuestionCount, 2);
  });

  test('reads topics in order', () => {
    assert.deepEqual(pack.topics, [
      { id: 'parts', title: 'Parts of the system' },
      { id: 'using', title: 'Using air brakes' },
    ]);
  });

  test('assigns ids in file order with the prefix and four digits', () => {
    assert.deepEqual(pack.questions.map((q) => q.id), ['ab-0001', 'ab-0002', 'ab-0003']);
  });

  test('sets answerIndex to the position of the * line', () => {
    assert.deepEqual(pack.questions.map((q) => q.answerIndex), [1, 0, 2]);
    assert.deepEqual(pack.questions[0].choices, ['wrong one', 'right one', 'wrong two', 'wrong three']);
  });

  test('attaches each question to the topic above it', () => {
    assert.deepEqual(pack.questions.map((q) => q.topicId), ['parts', 'parts', 'using']);
  });

  test('formats the source and keeps prompt and explanation', () => {
    assert.equal(pack.questions[0].source, 'CDL Manual section 5.1');
    assert.equal(pack.questions[2].source, 'CDL Manual section 5.4');
    assert.equal(pack.questions[1].prompt, 'Second question?');
    assert.equal(pack.questions[1].explanation, 'Also because.');
  });

  test('produces exactly the contract fields on each question', () => {
    assert.deepEqual(Object.keys(pack.questions[0]).sort(), ['answerIndex', 'choices', 'explanation', 'id', 'prompt', 'source', 'topicId']);
  });

  test('@free true becomes a boolean', () => {
    const gk = parsePackSource(SAMPLE.replace('@free false', '@free true'), 'x');
    assert.equal(gk.free, true);
  });

  test('accepts Windows line endings', () => {
    const crlf = parsePackSource(SAMPLE.replace(/\n/g, '\r\n'), 'crlf.txt');
    assert.deepEqual(crlf, pack);
  });

  const broken = [
    ['no correct choice marked', SAMPLE.replace('* right one', '- right one'), /sample\.txt:14: no correct choice marked/],
    ['two correct choices marked', SAMPLE.replace('- wrong two', '* wrong two'), /sample\.txt:17: more than one correct choice marked/],
    ['a missing E line', SAMPLE.replace('E Because.\n', ''), /sample\.txt:14: missing E line/],
    ['a missing S line', SAMPLE.replace('S 5.1\n', ''), /sample\.txt:14: missing S line/],
    ['a missing E line on the last question', SAMPLE.replace('E Reason.\n', ''), /missing E line: Third question\?/],
    ['a missing @meta key', SAMPLE.replace('@prefix ab\n', ''), /sample\.txt: missing @prefix/],
    ['a question before any topic', `${HEADER}\nQ Orphan?\n* a\n- b\n- c\nE x\nS 1\n`, /question before any topic/],
    ['a choice outside a question', `${HEADER}\n## t | T\n- stray\n`, /line outside a question/],
    ['an unrecognised line', SAMPLE.replace('E Because.', 'X Because.'), /unrecognised line: X Because\./],
    ['a topic line without a title', SAMPLE.replace('## using | Using air brakes', '## using'), /topic line must be "## id \| Title"/],
  ];
  for (const [name, text, pattern] of broken) {
    test(`throws on ${name}`, () => {
      assert.throws(() => parsePackSource(text, 'sample.txt'), pattern);
    });
  }
});

describe('buildIndex', () => {
  test('orders packs by PACK_ORDER, then alphabetically, with the contract fields', () => {
    const mk = (packId) => ({ packId, title: packId, description: 'd', free: false, questions: [1, 2, 3] });
    const index = buildIndex([mk('zz-extra'), mk('cdl-school-bus'), mk('aa-extra'), mk('cdl-general-knowledge')]);
    assert.deepEqual(index.map((e) => e.packId), ['cdl-general-knowledge', 'cdl-school-bus', 'aa-extra', 'zz-extra']);
    assert.deepEqual(index[0], { packId: 'cdl-general-knowledge', title: 'cdl-general-knowledge', description: 'd', free: false, questionCount: 3 });
  });

  test('PACK_ORDER starts with the free pack and lists eight packs', () => {
    assert.equal(PACK_ORDER[0], 'cdl-general-knowledge');
    assert.equal(PACK_ORDER.length, 8);
  });
});

describe('buildAll', () => {
  test('writes one JSON per source plus index.json, and the output validates', () => {
    const dir = mkdtempSync(join(tmpdir(), 'passlane-build-'));
    try {
      const src = join(dir, 'src');
      const out = join(dir, 'packs');
      mkdirSync(src);
      writeFileSync(join(src, 'cdl-air-brakes.txt'), SAMPLE);
      writeFileSync(join(src, 'notes.md'), 'ignored, not a .txt file');
      const packs = buildAll(src, out);
      assert.equal(packs.length, 1);
      const written = JSON.parse(readFileSync(join(out, 'cdl-air-brakes.json'), 'utf8'));
      assert.deepEqual(written, parsePackSource(SAMPLE, 'x'));
      const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'));
      assert.deepEqual(index, [{ packId: 'cdl-air-brakes', title: 'Air Brakes', description: 'One sentence.', free: false, questionCount: 3 }]);
      const result = validatePacks(out, { requiredPacks: [] });
      assert.deepEqual(result.errors, []);
    } finally {
      cleanup(dir);
    }
  });

  test('is idempotent: building twice gives identical files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'passlane-build-'));
    try {
      const src = join(dir, 'src');
      const out = join(dir, 'packs');
      mkdirSync(src);
      writeFileSync(join(src, 'cdl-air-brakes.txt'), SAMPLE);
      buildAll(src, out);
      const first = readFileSync(join(out, 'cdl-air-brakes.json'), 'utf8') + readFileSync(join(out, 'index.json'), 'utf8');
      buildAll(src, out);
      const second = readFileSync(join(out, 'cdl-air-brakes.json'), 'utf8') + readFileSync(join(out, 'index.json'), 'utf8');
      assert.equal(second, first);
    } finally {
      cleanup(dir);
    }
  });

  test('rejects a source whose @pack does not equal the file name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'passlane-build-'));
    try {
      const src = join(dir, 'src');
      mkdirSync(src);
      writeFileSync(join(src, 'cdl-brakes.txt'), SAMPLE);
      assert.throws(() => buildAll(src, join(dir, 'packs')), /cdl-brakes\.txt: @pack must equal the file name/);
      assert.equal(existsSync(join(dir, 'packs', 'cdl-air-brakes.json')), false);
    } finally {
      cleanup(dir);
    }
  });
});
