import type { Pack } from '../types';
import { validatePack, validatePackSet } from '../validatePack';

function goodPack(): Pack {
  return {
    packId: 'cdl-general-knowledge', exam: 'cdl', title: 'General Knowledge', description: 'd', version: 1,
    free: true, passMark: 0.8, examQuestionCount: 2,
    topics: [{ id: 'topic-a', title: 'A' }, { id: 'topic-b', title: 'B' }],
    questions: [
      { id: 'q-0001', topicId: 'topic-a', prompt: 'p1', choices: ['a', 'b', 'c'], answerIndex: 0, explanation: 'e', source: 'CDL Manual section 2.1' },
      { id: 'q-0002', topicId: 'topic-b', prompt: 'p2', choices: ['a', 'b', 'c', 'd'], answerIndex: 3, explanation: 'e', source: 'CDL Manual section 2.2' },
    ],
  };
}

function withChange(mutate: (p: any) => void): unknown {
  const p: any = JSON.parse(JSON.stringify(goodPack()));
  mutate(p);
  return p;
}

describe('validatePack', () => {
  it('accepts a valid pack', () => {
    expect(validatePack(goodPack())).toEqual([]);
  });

  it.each([null, undefined, 42, 'pack', [], true])('rejects non-object %p without throwing', (raw) => {
    expect(validatePack(raw).length).toBeGreaterThan(0);
  });

  it('does not throw on deeply broken input', () => {
    expect(() => validatePack({ questions: [null, 1, 'x', { choices: 'abc' }], topics: [null] })).not.toThrow();
    expect(validatePack({ questions: [null], topics: [null] }).length).toBeGreaterThan(3);
    const hostile = { get packId(): string { throw new Error('boom'); } };
    expect(() => validatePack(hostile)).not.toThrow();
    expect(validatePack(hostile).length).toBeGreaterThan(0);
  });

  const cases: Array<[string, (p: any) => void, RegExp]> = [
    ['packId not kebab', (p) => { p.packId = 'General_Knowledge'; }, /packId/],
    ['packId with trailing dash', (p) => { p.packId = 'cdl-'; }, /packId/],
    ['missing exam', (p) => { delete p.exam; }, /exam/],
    ['empty title', (p) => { p.title = ' '; }, /title/],
    ['missing description', (p) => { delete p.description; }, /description/],
    ['version 0', (p) => { p.version = 0; }, /version/],
    ['version 1.5', (p) => { p.version = 1.5; }, /version/],
    ['free not boolean', (p) => { p.free = 'yes'; }, /free/],
    ['passMark 0', (p) => { p.passMark = 0; }, /passMark/],
    ['passMark above 1', (p) => { p.passMark = 1.2; }, /passMark/],
    ['passMark string', (p) => { p.passMark = '0.8'; }, /passMark/],
    ['examQuestionCount 0', (p) => { p.examQuestionCount = 0; }, /examQuestionCount/],
    ['examQuestionCount fractional', (p) => { p.examQuestionCount = 2.5; }, /examQuestionCount/],
    ['no topics', (p) => { p.topics = []; }, /topics/],
    ['topic id not kebab', (p) => { p.topics[0].id = 'Topic A'; }, /topics\[0\]\.id/],
    ['duplicate topic id', (p) => { p.topics[1].id = 'topic-a'; p.questions[1].topicId = 'topic-a'; }, /duplicated/],
    ['empty topic title', (p) => { p.topics[0].title = ''; }, /title/],
    ['no questions', (p) => { p.questions = []; }, /questions/],
    ['duplicate question id', (p) => { p.questions[1].id = 'q-0001'; }, /duplicate question id/],
    ['empty question id', (p) => { p.questions[0].id = ''; }, /id must be/],
    ['unknown topicId', (p) => { p.questions[0].topicId = 'nope'; }, /not a declared topic/],
    ['empty prompt', (p) => { p.questions[0].prompt = ''; }, /prompt/],
    ['2 choices', (p) => { p.questions[0].choices = ['a', 'b']; }, /3 or 4/],
    ['5 choices', (p) => { p.questions[0].choices = ['a', 'b', 'c', 'd', 'e']; }, /3 or 4/],
    ['empty choice', (p) => { p.questions[0].choices = ['a', '', 'c']; }, /non-empty/],
    ['non-string choice', (p) => { p.questions[0].choices = ['a', 2, 'c']; }, /non-empty/],
    ['duplicate choices', (p) => { p.questions[0].choices = ['a', 'A', 'c']; }, /distinct/],
    ['answerIndex out of range', (p) => { p.questions[0].answerIndex = 3; }, /out of range/],
    ['answerIndex negative', (p) => { p.questions[0].answerIndex = -1; }, /answerIndex/],
    ['answerIndex fractional', (p) => { p.questions[0].answerIndex = 0.5; }, /answerIndex/],
    ['answerIndex string', (p) => { p.questions[0].answerIndex = '0'; }, /answerIndex/],
    ['empty explanation', (p) => { p.questions[0].explanation = ''; }, /explanation/],
    ['missing source', (p) => { delete p.questions[0].source; }, /source/],
  ];
  it.each(cases)('reports %s', (_name, mutate, pattern) => {
    const problems = validatePack(withChange(mutate));
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join('\n')).toMatch(pattern);
  });
});

describe('validatePackSet', () => {
  it('accepts distinct packs', () => {
    const other = { ...goodPack(), packId: 'cdl-air-brakes', free: false,
      questions: goodPack().questions.map((q) => ({ ...q, id: `ab-${q.id}` })) };
    expect(validatePackSet([goodPack(), other])).toEqual([]);
    expect(validatePackSet([])).toEqual([]);
  });
  it('reports question ids shared between packs', () => {
    const other = { ...goodPack(), packId: 'cdl-air-brakes', free: false };
    const problems = validatePackSet([goodPack(), other]);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/q-0001/);
  });
  it('reports free packs other than general knowledge', () => {
    const other = { ...goodPack(), packId: 'cdl-air-brakes', free: true, questions: [] };
    expect(validatePackSet([goodPack(), other]).join()).toMatch(/cdl-air-brakes is free/);
  });
  it('reports duplicate pack ids', () => {
    const p = goodPack();
    expect(validatePackSet([p, { ...p, questions: [] }]).join()).toMatch(/more than once/);
  });
});
