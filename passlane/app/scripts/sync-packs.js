#!/usr/bin/env node
/*
 * Generates src/content/generated.ts, the static list of content packs bundled into the app.
 *
 * If ../content/packs/ (relative to passlane/app) holds pack JSON files (every *.json except
 * index.json), the generated module imports each of them directly and CONTENT_SOURCE is
 * 'bundled'. Otherwise it imports the two fixtures in src/content/fixtures/ and CONTENT_SOURCE
 * is 'fixture'. Files that are not parseable JSON are skipped with a warning so a half-written
 * pack can never break the bundler. Output is deterministic (sorted by file name).
 *
 * Plain Node, no dependencies. Never writes inside ../content.
 */
/* global __dirname */
'use strict';

const fs = require('fs');
const path = require('path');

const FIXTURES = ['cdl-air-brakes.json', 'cdl-general-knowledge.json'];

/** Returns the sorted pack file names found in packsDir that parse as JSON objects. */
function findPackFiles(packsDir, log = console) {
  if (!fs.existsSync(packsDir) || !fs.statSync(packsDir).isDirectory()) return [];
  const names = fs
    .readdirSync(packsDir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();
  const ok = [];
  for (const name of names) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(packsDir, name), 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ok.push(name);
      else log.warn(`[sync-packs] skipping ${name}: not a JSON object`);
    } catch (e) {
      log.warn(`[sync-packs] skipping ${name}: ${e && e.message ? e.message : String(e)}`);
    }
  }
  return ok;
}

/** Builds the generated module source. importPaths are relative to src/content/. */
function renderModule(importPaths, source) {
  const lines = [
    '// generated, do not edit. Run `node scripts/sync-packs.js` (also runs before start/test/web/export).',
    `// Source: ${source === 'bundled' ? '../content/packs (Team B packs)' : 'src/content/fixtures'}`,
  ];
  importPaths.forEach((p, i) => lines.push(`import p${i} from '${p}';`));
  lines.push('');
  lines.push(`export const RAW_PACKS: unknown[] = [${importPaths.map((_, i) => `p${i}`).join(', ')}];`);
  lines.push(`export const CONTENT_SOURCE: 'bundled' | 'fixture' = '${source}';`);
  lines.push('');
  return lines.join('\n');
}

/** Computes the generated source for an app root. Exposed for tests. */
function generate(appRoot, log = console) {
  const packsDir = path.resolve(appRoot, '../content/packs');
  const packFiles = findPackFiles(packsDir, log);
  if (packFiles.length > 0) {
    return {
      source: 'bundled',
      files: packFiles,
      code: renderModule(packFiles.map((f) => `../../../content/packs/${f}`), 'bundled'),
    };
  }
  return {
    source: 'fixture',
    files: FIXTURES,
    code: renderModule(FIXTURES.map((f) => `./fixtures/${f}`), 'fixture'),
  };
}

function main() {
  const appRoot = path.resolve(__dirname, '..');
  const out = path.join(appRoot, 'src/content/generated.ts');
  const result = generate(appRoot);
  if (result.source === 'fixture') {
    for (const f of FIXTURES) {
      if (!fs.existsSync(path.join(appRoot, 'src/content/fixtures', f))) {
        console.warn(`[sync-packs] warning: fixture src/content/fixtures/${f} is missing`);
      }
    }
  }
  const previous = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
  if (previous !== result.code) fs.writeFileSync(out, result.code);
  console.log(`[sync-packs] ${result.source}: ${result.files.join(', ')}`);
}

module.exports = { findPackFiles, renderModule, generate };

if (require.main === module) main();
