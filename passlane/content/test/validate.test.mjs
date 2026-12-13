import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validatePacks, REQUIRED_PACKS } from '../scripts/validate.mjs';
import { buildIndex } from '../scripts/build-packs.mjs';
import { makePack, makePackSet, writePackSet, cleanup, hasMessage } from './fixtures.mjs';

const GK = 'cdl-general-knowledge';
const AB = 'cdl-air-brakes';
const HM = 'cdl-hazardous-materials'; // sorts after GK, so cross-pack errors land on it

/** Writes the set, validates it, removes the temp dir and returns the result. */
function run(packs, writeOptions, validateOptions) {
  const dir = writePackSet(packs, writeOptions);
  try {
    return validatePacks(dir, validateOptions);
  } finally {
    cleanup(dir);
  }
}

function assertError(result, ...fragments) {
  assert.ok(
    hasMessage(result.errors, ...fragments),
    `expected an error containing ${JSON.stringify(fragments)}, got:\n${result.errors.join('\n') || '(no errors)'}`,
  );
}

describe('valid pack sets', () => {
  test('a valid set of all eight v1 packs passes with no errors or warnings', () => {
    const result = run(makePackSet());
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
    assert.equal(result.packs.length, 8);
  });

  test('a pack with 3 choices is valid', () => {
    const packs = makePackSet();
    packs[AB].questions[0].choices = ['One', 'Two', 'Three'];
    packs[AB].questions[0].answerIndex = 2;
    assert.deepEqual(run(packs).errors, []);
  });

  test('a missing required pack is an error, unless requiredPacks is empty', () => {
    const packs = makePackSet();
    delete packs['cdl-school-bus'];
    assertError(run(packs), 'required v1 pack "cdl-school-bus"');
    assert.deepEqual(run(packs, {}, { requiredPacks: [] }).errors, []);
  });

  test('REQUIRED_PACKS lists the eight v1 packs', () => {
    assert.equal(REQUIRED_PACKS.length, 8);
    assert.ok(REQUIRED_PACKS.includes(GK));
  });

  test('an empty directory is an error', () => {
    const result = run({}, { index: false }, { requiredPacks: [] });
    assertError(result, 'no pack files found');
  });
});

describe('schema violations', () => {
  const cases = [
    ['missing question field', (p) => delete p.questions[0].explanation, "must have required property 'explanation'"],
    ['missing pack field', (p) => delete p.passMark, "must have required property 'passMark'"],
    ['2 choices', (p) => { p.questions[0].choices = ['A', 'B']; p.questions[0].answerIndex = 0; }, 'must NOT have fewer than 3 items'],
    ['5 choices', (p) => { p.questions[0].choices = ['A', 'B', 'C', 'D', 'E']; p.questions[0].answerIndex = 0; }, 'must NOT have more than 4 items'],
    ['bad question id', (p) => { p.questions[0].id = 'AB-1'; }, '/questions/0/id must match pattern'],
    ['bad packId', (p) => { p.packId = 'CDL_Air_Brakes'; }, '/packId must match pattern'],
    ['bad topic id', (p) => { p.topics[0].id = 'Topic One'; }, '/topics/0/id must match pattern'],
    ['extra question property', (p) => { p.questions[0].hint = 'x'; }, 'must NOT have additional properties'],
    ['extra pack property', (p) => { p.author = 'x'; }, 'must NOT have additional properties'],
    ['bad source format', (p) => { p.questions[0].source = 'Manual 5.1'; }, '/questions/0/source must match pattern'],
    ['negative answerIndex', (p) => { p.questions[0].answerIndex = -1; }, '/questions/0/answerIndex must be >= 0'],
    ['passMark above 1', (p) => { p.passMark = 80; }, '/passMark must be <= 1'],
    ['free not boolean', (p) => { p.free = 'false'; }, '/free must be boolean'],
    ['empty prompt', (p) => { p.questions[0].prompt = ''; }, '/questions/0/prompt must NOT have fewer than 1 characters'],
    ['identical choices', (p) => { p.questions[0].choices = ['A', 'A', 'B']; p.questions[0].answerIndex = 0; }, 'must NOT have duplicate items'],
  ];
  for (const [name, mutate, fragment] of cases) {
    test(`reports ${name}`, () => {
      const packs = makePackSet();
      mutate(packs[AB]);
      const result = run(packs);
      assertError(result, `${AB}.json: schema:`, fragment);
    });
  }

  test('a file that is not JSON is reported', () => {
    const packs = makePackSet();
    packs[AB] = '{ not json';
    assertError(run(packs, { index: buildIndex(Object.values(makePackSet())) }), `${AB}.json: not valid JSON`);
  });
});

describe('cross-field and cross-pack rules', () => {
  test('duplicate question id across two packs', () => {
    const packs = makePackSet();
    packs[HM].questions[0].id = 'gk-0001';
    assertError(run(packs), `${HM}/gk-0001: duplicate question id (also in ${GK})`);
  });

  test('duplicate question id within one pack', () => {
    const packs = makePackSet();
    packs[AB].questions[1].id = packs[AB].questions[0].id;
    assertError(run(packs), `${AB}/ab-0001: duplicate question id`);
  });

  test('answerIndex out of range for the number of choices', () => {
    const packs = makePackSet();
    packs[AB].questions[0].choices = ['A', 'B', 'C'];
    packs[AB].questions[0].answerIndex = 3;
    assertError(run(packs), `${AB}/ab-0001: answerIndex 3 is out of range for 3 choices`);
  });

  test('unknown topicId', () => {
    const packs = makePackSet();
    packs[AB].questions[0].topicId = 'no-such-topic';
    assertError(run(packs), `${AB}/ab-0001: topicId "no-such-topic" is not defined`);
  });

  test('duplicate topic id', () => {
    const packs = makePackSet();
    packs[AB].topics.push({ id: 'topic-one', title: 'Again' });
    assertError(run(packs), `${AB}: duplicate topic id "topic-one"`);
  });

  test('topic with no questions', () => {
    const packs = makePackSet();
    packs[AB].topics.push({ id: 'empty-topic', title: 'Empty' });
    assertError(run(packs), `${AB}: topic "empty-topic" has no questions`);
  });

  test('duplicate prompt within a pack, ignoring case and punctuation', () => {
    const packs = makePackSet();
    packs[AB].questions[1].prompt = packs[AB].questions[0].prompt.toUpperCase().replace('?', '!!').replace(/ /g, '  ');
    assertError(run(packs), `${AB}/ab-0002: duplicate prompt (same as ab-0001)`);
  });

  test('duplicate prompt across packs, ignoring case and punctuation', () => {
    const packs = makePackSet();
    packs[GK].questions[0].prompt = 'What is the safe following distance?';
    packs[HM].questions[0].prompt = 'what is the SAFE following-distance';
    assertError(run(packs), `${HM}/hm-0001: duplicate prompt (same as gk-0001)`);
  });

  test('two choices that differ only in case or punctuation', () => {
    const packs = makePackSet();
    packs[AB].questions[0].choices = ['Ten feet', 'ten feet.', 'Twenty feet'];
    packs[AB].questions[0].answerIndex = 0;
    assertError(run(packs), `${AB}/ab-0001: two choices are the same text`);
  });

  test('packId that does not match the file name', () => {
    const packs = makePackSet();
    const result = run(packs, { files: { [AB]: 'cdl-air-brake.json' } });
    assertError(result, `cdl-air-brake.json: packId "${AB}" does not equal the file name`);
  });

  test('free set on a pack other than General Knowledge', () => {
    const packs = makePackSet();
    packs[AB].free = true;
    assertError(run(packs), `${AB}: "free" must be true only for ${GK}`);
  });

  test('General Knowledge not marked free', () => {
    const packs = makePackSet();
    packs[GK].free = false;
    assertError(run(packs), `${GK}: "free" must be true only for ${GK}`);
  });

  test('examQuestionCount above the number of questions', () => {
    const packs = makePackSet();
    packs[AB].examQuestionCount = 5;
    assertError(run(packs), `${AB}: examQuestionCount 5 exceeds the 4 questions`);
  });

  test('warns when one answer position holds more than 45% of a pack', () => {
    const packs = makePackSet();
    packs[AB] = makePack(AB, { count: 20 });
    for (const q of packs[AB].questions) q.answerIndex = 1;
    const result = run(packs);
    assert.deepEqual(result.errors, []);
    assert.ok(hasMessage(result.warnings, `${AB}: correct answer is in position 1 for 20 of 20`), result.warnings.join('\n'));
  });
});

describe('index.json', () => {
  test('missing index.json', () => {
    assertError(run(makePackSet(), { index: false }), 'index.json is missing');
  });

  test('index.json that is not an array', () => {
    assertError(run(makePackSet(), { index: { packs: [] } }), 'index.json: must be an array');
  });

  test('wrong questionCount', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    index.find((e) => e.packId === AB).questionCount = 99;
    assertError(run(packs, { index }), `index.json: ${AB}.questionCount is 99 but the pack has 4`);
  });

  test('a pack missing from the index', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs)).filter((e) => e.packId !== AB);
    assertError(run(packs, { index }), `index.json: pack "${AB}" is not listed`);
  });

  test('an extra entry with no pack file', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    index.push({ packId: 'cdl-extra', title: 'Extra', description: 'x', free: false, questionCount: 1 });
    assertError(run(packs, { index }), 'index.json: "cdl-extra" has no valid pack file');
  });

  test('a mismatched title', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    index.find((e) => e.packId === AB).title = 'Brakes';
    assertError(run(packs, { index }), `index.json: ${AB}.title does not match the pack`);
  });

  test('a mismatched free flag', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    index.find((e) => e.packId === AB).free = true;
    assertError(run(packs, { index }), `index.json: ${AB}.free does not match the pack`);
  });

  test('an entry listed twice', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    index.push({ ...index[1] });
    assertError(run(packs, { index }), `index.json: "${index[1].packId}" listed twice`);
  });

  test('an entry with missing or extra keys', () => {
    const packs = makePackSet();
    const index = buildIndex(Object.values(packs));
    delete index[0].description;
    index[1].extra = true;
    const result = run(packs, { index });
    assertError(result, `index.json: entry "${index[0].packId}" must have exactly`);
    assertError(result, `index.json: entry "${index[1].packId}" must have exactly`);
  });
});
