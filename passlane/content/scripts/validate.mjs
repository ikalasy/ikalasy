#!/usr/bin/env node
// Validates every pack in content/packs against the schema and the cross-pack rules
// in SPEC.md. Exit code 1 if any error is found.
//   node scripts/validate.mjs [packsDir] [--allow-missing]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const FREE_PACK_ID = 'cdl-general-knowledge';
export const REQUIRED_PACKS = [
  'cdl-general-knowledge',
  'cdl-air-brakes',
  'cdl-combination-vehicles',
  'cdl-hazardous-materials',
  'cdl-passenger-transport',
  'cdl-tanker-vehicles',
  'cdl-doubles-triples',
  'cdl-school-bus',
];

const normalise = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * @param {string} packsDir directory holding <packId>.json files and index.json
 * @param {{ schemaPath?: string, requiredPacks?: string[] }} [options]
 * @returns {{ errors: string[], warnings: string[], packs: object[] }}
 */
export function validatePacks(packsDir, options = {}) {
  const schemaPath = options.schemaPath ?? join(root, 'schema', 'pack.schema.json');
  const requiredPacks = options.requiredPacks ?? REQUIRED_PACKS;
  const errors = [];
  const warnings = [];
  const packs = [];

  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(JSON.parse(readFileSync(schemaPath, 'utf8')));

  const files = existsSync(packsDir)
    ? readdirSync(packsDir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()
    : [];
  if (files.length === 0) errors.push(`no pack files found in ${packsDir}`);

  const seenIds = new Map(); // question id -> packId
  const seenPrompts = new Map(); // normalised prompt -> question id

  for (const file of files) {
    let pack;
    try {
      pack = JSON.parse(readFileSync(join(packsDir, file), 'utf8'));
    } catch (e) {
      errors.push(`${file}: not valid JSON (${e.message})`);
      continue;
    }
    if (!validate(pack)) {
      for (const err of validate.errors) {
        errors.push(`${file}: schema: ${err.instancePath || '/'} ${err.message}`);
      }
      continue; // structural checks below assume the schema holds
    }
    packs.push(pack);
    const where = pack.packId;

    if (`${pack.packId}.json` !== file) {
      errors.push(`${file}: packId "${pack.packId}" does not equal the file name`);
    }
    if (pack.free !== (pack.packId === FREE_PACK_ID)) {
      errors.push(`${where}: "free" must be true only for ${FREE_PACK_ID}`);
    }
    if (pack.examQuestionCount > pack.questions.length) {
      errors.push(`${where}: examQuestionCount ${pack.examQuestionCount} exceeds the ${pack.questions.length} questions in the pack`);
    }

    const topicIds = new Set();
    for (const t of pack.topics) {
      if (topicIds.has(t.id)) errors.push(`${where}: duplicate topic id "${t.id}"`);
      topicIds.add(t.id);
    }
    const usedTopics = new Set();
    const positions = [0, 0, 0, 0];

    for (const q of pack.questions) {
      const at = `${where}/${q.id}`;
      if (seenIds.has(q.id)) {
        errors.push(`${at}: duplicate question id (also in ${seenIds.get(q.id)})`);
      } else {
        seenIds.set(q.id, pack.packId);
      }
      if (!topicIds.has(q.topicId)) errors.push(`${at}: topicId "${q.topicId}" is not defined in topics`);
      usedTopics.add(q.topicId);
      if (q.answerIndex >= q.choices.length) {
        errors.push(`${at}: answerIndex ${q.answerIndex} is out of range for ${q.choices.length} choices`);
      } else {
        positions[q.answerIndex]++;
      }
      const choiceKeys = new Set(q.choices.map(normalise));
      if (choiceKeys.size !== q.choices.length) errors.push(`${at}: two choices are the same text`);
      const key = normalise(q.prompt);
      if (seenPrompts.has(key)) {
        errors.push(`${at}: duplicate prompt (same as ${seenPrompts.get(key)})`);
      } else {
        seenPrompts.set(key, q.id);
      }
    }
    for (const t of pack.topics) {
      if (!usedTopics.has(t.id)) errors.push(`${where}: topic "${t.id}" has no questions`);
    }
    const max = Math.max(...positions);
    if (pack.questions.length >= 20 && max / pack.questions.length > 0.45) {
      warnings.push(`${where}: correct answer is in position ${positions.indexOf(max)} for ${max} of ${pack.questions.length} questions`);
    }
  }

  for (const id of requiredPacks) {
    if (!packs.some((p) => p.packId === id)) errors.push(`required v1 pack "${id}" is missing or invalid`);
  }

  // index.json consistency
  const indexPath = join(packsDir, 'index.json');
  if (!existsSync(indexPath)) {
    errors.push('index.json is missing');
  } else {
    let index;
    try {
      index = JSON.parse(readFileSync(indexPath, 'utf8'));
    } catch (e) {
      errors.push(`index.json: not valid JSON (${e.message})`);
    }
    if (index && !Array.isArray(index)) {
      errors.push('index.json: must be an array');
    } else if (index) {
      const seen = new Set();
      for (const entry of index) {
        const keys = Object.keys(entry ?? {}).sort().join(',');
        if (keys !== 'description,free,packId,questionCount,title') {
          errors.push(`index.json: entry ${JSON.stringify(entry?.packId)} must have exactly packId, title, description, free, questionCount`);
          continue;
        }
        if (seen.has(entry.packId)) errors.push(`index.json: "${entry.packId}" listed twice`);
        seen.add(entry.packId);
        const pack = packs.find((p) => p.packId === entry.packId);
        if (!pack) {
          errors.push(`index.json: "${entry.packId}" has no valid pack file`);
          continue;
        }
        for (const field of ['title', 'description', 'free']) {
          if (entry[field] !== pack[field]) errors.push(`index.json: ${entry.packId}.${field} does not match the pack`);
        }
        if (entry.questionCount !== pack.questions.length) {
          errors.push(`index.json: ${entry.packId}.questionCount is ${entry.questionCount} but the pack has ${pack.questions.length}`);
        }
      }
      for (const p of packs) {
        if (!seen.has(p.packId)) errors.push(`index.json: pack "${p.packId}" is not listed`);
      }
    }
  }

  return { errors, warnings, packs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--')) ?? join(root, 'packs');
  const options = args.includes('--allow-missing') ? { requiredPacks: [] } : {};
  const { errors, warnings, packs } = validatePacks(dir, options);
  for (const p of packs) console.log(`${p.packId}: ${p.questions.length} questions, ${p.topics.length} topics`);
  for (const w of warnings) console.warn(`warning: ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`error: ${e}`);
    console.error(`\n${errors.length} error(s)`);
    process.exit(1);
  }
  console.log(`\nOK: ${packs.length} packs, ${packs.reduce((n, p) => n + p.questions.length, 0)} questions, no errors`);
}
