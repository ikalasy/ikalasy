# PassLane content

Question packs for the PassLane CDL permit-test prep app, plus the schema, the pack
builder, the validator and their tests. The contract with the app is in
`../SPEC.md` ("Content pack contract").

```
content/
  src/<packId>.txt          authoring source, one file per pack (edit these)
  packs/<packId>.json       GENERATED from src/ (never edit by hand)
  packs/index.json          GENERATED list of all packs
  schema/pack.schema.json   JSON Schema (draft-07) for one pack
  scripts/build-packs.mjs   src/*.txt -> packs/*.json + packs/index.json
  scripts/validate.mjs      schema + cross-pack checks on packs/
  test/                     node:test suites
```

## Commands

Run from this directory (`passlane/content`). Node 20+ and `npm install` (for `ajv`).

| Command | What it does |
| --- | --- |
| `npm run build` | Compiles every `src/*.txt` into `packs/<packId>.json` and rewrites `packs/index.json`. Idempotent. |
| `npm run validate` | Validates `packs/`. Exits 1 on any error. Requires all eight v1 packs. |
| `node scripts/validate.mjs --allow-missing` | Same, but does not require all eight packs (for work in progress). |
| `node scripts/validate.mjs <dir>` | Validates another directory of packs. |
| `npm test` | Runs `test/*.test.mjs` with `node --test`. |

Always run `npm run build && npm run validate && npm test` before handing content over.

## `packs/` is generated

`packs/*.json` and `packs/index.json` are build output. Never edit them by hand: edit
the `.txt` in `src/` and rebuild. A test (`test/real-packs.test.mjs`) fails if a JSON
file no longer matches its source.

## Authoring format

One file per pack, `src/<packId>.txt`. Blank lines are ignored; lines starting with
`//` are comments.

```
@pack cdl-air-brakes            must equal the file name (without .txt)
@prefix ab                      question id prefix, unique per pack
@exam cdl
@title Air Brakes
@description One sentence.
@version 1
@free false                     true only for cdl-general-knowledge
@passMark 0.8
@examQuestionCount 25           length of a simulated test, not above the question count

## topic-id | Topic title       starts a topic; the questions below belong to it

Q Question text on one line
- wrong choice
* correct choice                exactly one line starts with "*"; 3 or 4 choices in total
- wrong choice
- wrong choice
E Explanation, 1-3 sentences on one line, saying why the answer is right.
S 5.1                           model-manual section number only
```

`S 5.1` becomes `"source": "CDL Manual section 5.1"`. The builder stops with a
file:line error if a question has no `*`, two `*`, no `E` or no `S`, or if a metadata
key is missing. The validator then checks the schema (3 or 4 choices, id formats, no
extra fields) and the rules below.

## Question ids are permanent

Ids are assigned by position in the file: the first question is `<prefix>-0001`, the
second `<prefix>-0002`, and so on, across all topics in file order. The app stores
user progress (answers, spaced-repetition state) by question id, and the AI proxy
looks questions up by id.

Before the first public release, anything may change. **After release:**

- Only **append** new questions at the end of the file (a new topic may be added at
  the end too).
- **Edit in place** to fix a question (wording, distractor, explanation, even the key):
  the id stays the same.
- **Never delete, move or reorder** questions, and never insert one in the middle:
  every later id would shift and saved progress would point at the wrong question.
  To retire a question, rewrite it in place into a correct replacement on the same
  topic.
- Never change a pack's `@prefix` or rename a topic id.

## What the validator checks

Errors (exit code 1):

- each pack matches `schema/pack.schema.json`;
- `packId` equals the file name;
- `free` is true for `cdl-general-knowledge` and false for every other pack;
- `examQuestionCount` is not above the number of questions;
- topic ids are unique within a pack and every topic has at least one question;
- every `topicId` exists in the pack's topics;
- question ids are unique across all packs;
- `answerIndex` is within the choices;
- no two choices of a question are the same (ignoring case and punctuation);
- no two prompts are the same within or across packs (ignoring case and punctuation);
- all eight v1 packs are present (unless `--allow-missing`);
- `index.json` exists and lists exactly the valid packs, with matching title,
  description, `free` and `questionCount`.

Warning: the correct answer sits in one position for more than 45% of a pack.

## Accuracy rules

This is exam prep: a wrong answer key harms the user. Accuracy matters far more than
volume.

- Write only from the public AAMVA/FMCSA model Commercial Driver's License Manual (the
  manual every state manual is based on). If you are not sure a fact is exactly what
  the model manual says, do not write the question.
- Every question carries the manual section it was written from. Never guess a
  section number; if you cannot place a fact, drop the question.
- Original wording only. Never copy questions from prep products or the manual's own
  review questions.
- No regulation citations (no CFR numbers) and no state-specific rules (state speed
  limits, stop-arm laws, weight limits). Where the manual says a rule varies by state,
  do not ask it.
- Exactly one choice is defensibly correct; distractors are clearly wrong, not "also
  partly true". No "all of the above" or "none of the above". No negatively phrased
  trick questions. No duplicate prompts.
- Vary the position of the correct answer and do not make it systematically the
  longest choice.
- Plain, adult, direct language in US spelling.
- Product copy rules from SPEC.md apply to descriptions too: no guarantee claims, no
  "official" or government-affiliation claims, no medical or legal claims.

Every question must be checked by a person against the manual section in its `source`
before release.
