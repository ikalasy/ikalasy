// Pack validation per the SPEC.md content pack contract. Never throws.
import type { Pack } from './types';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const FREE_PACK_ID = 'cdl-general-knowledge';

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function nonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/** Returns human-readable problems; empty array = valid per SPEC.md pack contract. */
export function validatePack(raw: unknown): string[] {
  try {
    return validatePackInner(raw);
  } catch (e) {
    return [`pack could not be validated: ${e instanceof Error ? e.message : String(e)}`];
  }
}

function validatePackInner(raw: unknown): string[] {
  const problems: string[] = [];
  if (!isObject(raw)) return ['pack is not an object'];

  if (typeof raw.packId !== 'string' || !KEBAB.test(raw.packId)) {
    problems.push('packId must be a kebab-case string');
  }
  for (const key of ['exam', 'title', 'description'] as const) {
    if (!nonEmptyString(raw[key])) problems.push(`${key} must be a non-empty string`);
  }
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
    problems.push('version must be a positive integer');
  }
  if (typeof raw.free !== 'boolean') problems.push('free must be a boolean');
  if (typeof raw.passMark !== 'number' || !Number.isFinite(raw.passMark) || raw.passMark <= 0 || raw.passMark > 1) {
    problems.push('passMark must be a number in (0, 1]');
  }
  if (
    typeof raw.examQuestionCount !== 'number' ||
    !Number.isInteger(raw.examQuestionCount) ||
    raw.examQuestionCount < 1
  ) {
    problems.push('examQuestionCount must be a positive integer');
  }

  const topicIds = new Set<string>();
  if (!Array.isArray(raw.topics) || raw.topics.length === 0) {
    problems.push('topics must be a non-empty array');
  } else {
    raw.topics.forEach((t: unknown, i: number) => {
      if (!isObject(t)) {
        problems.push(`topics[${i}] is not an object`);
        return;
      }
      if (typeof t.id !== 'string' || !KEBAB.test(t.id)) {
        problems.push(`topics[${i}].id must be a kebab-case string`);
      } else if (topicIds.has(t.id)) {
        problems.push(`topics[${i}].id "${t.id}" is duplicated`);
      } else {
        topicIds.add(t.id);
      }
      if (!nonEmptyString(t.title)) problems.push(`topics[${i}].title must be a non-empty string`);
    });
  }

  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    problems.push('questions must be a non-empty array');
    return problems;
  }
  const questionIds = new Set<string>();
  raw.questions.forEach((q: unknown, i: number) => {
    if (!isObject(q)) {
      problems.push(`questions[${i}] is not an object`);
      return;
    }
    const label = typeof q.id === 'string' && q.id ? `question ${q.id}` : `questions[${i}]`;
    if (!nonEmptyString(q.id)) {
      problems.push(`${label}: id must be a non-empty string`);
    } else if (questionIds.has(q.id)) {
      problems.push(`${label}: duplicate question id`);
    } else {
      questionIds.add(q.id);
    }
    if (typeof q.topicId !== 'string' || !topicIds.has(q.topicId)) {
      problems.push(`${label}: topicId ${JSON.stringify(q.topicId)} is not a declared topic`);
    }
    if (!nonEmptyString(q.prompt)) problems.push(`${label}: prompt must be a non-empty string`);
    let choiceCount = -1;
    if (!Array.isArray(q.choices) || q.choices.length < 3 || q.choices.length > 4) {
      problems.push(`${label}: choices must be an array of 3 or 4 strings`);
    } else if (!q.choices.every((c: unknown) => nonEmptyString(c))) {
      problems.push(`${label}: every choice must be a non-empty string`);
    } else {
      choiceCount = q.choices.length;
      const distinct = new Set((q.choices as string[]).map((c) => c.trim().toLowerCase()));
      if (distinct.size !== choiceCount) problems.push(`${label}: choices must be distinct`);
    }
    if (typeof q.answerIndex !== 'number' || !Number.isInteger(q.answerIndex) || q.answerIndex < 0) {
      problems.push(`${label}: answerIndex must be a non-negative integer`);
    } else if (choiceCount > 0 && q.answerIndex >= choiceCount) {
      problems.push(`${label}: answerIndex ${q.answerIndex} is out of range`);
    }
    if (!nonEmptyString(q.explanation)) problems.push(`${label}: explanation must be a non-empty string`);
    if (!nonEmptyString(q.source)) problems.push(`${label}: source must be a non-empty string`);
  });
  return problems;
}

/** Cross-pack checks: question ids unique across all packs, only cdl-general-knowledge is free. */
export function validatePackSet(packs: Pack[]): string[] {
  const problems: string[] = [];
  const owner = new Map<string, string>();
  const packIds = new Set<string>();
  for (const pack of packs) {
    if (packIds.has(pack.packId)) problems.push(`pack ${pack.packId} appears more than once`);
    packIds.add(pack.packId);
    if (pack.free && pack.packId !== FREE_PACK_ID) {
      problems.push(`pack ${pack.packId} is free, but only ${FREE_PACK_ID} may be free`);
    }
    for (const q of pack.questions ?? []) {
      const prev = owner.get(q.id);
      if (prev !== undefined && prev !== pack.packId) {
        problems.push(`question id ${q.id} is used in both ${prev} and ${pack.packId}`);
      } else if (prev === undefined) {
        owner.set(q.id, pack.packId);
      }
    }
  }
  return problems;
}
