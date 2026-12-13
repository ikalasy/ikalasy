#!/usr/bin/env node
// Usage: node build.mjs [--packs <dir>] [--out <dir>] [--base-url <url>] [--policy <file>] [--strict]
// Relative paths resolve against this directory (web/). SITE_URL env sets the base URL too.
// --strict (or STRICT=1) fails the build while the privacy policy still has editorial notes
// ([PLACEHOLDER...] / [TO CONFIRM...]); use it for the launch build.
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build, DEFAULT_BASE_URL, formatNotes } from './lib/site.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    packs: { type: 'string', default: '../content/packs' },
    out: { type: 'string', default: 'dist' },
    'base-url': { type: 'string' },
    policy: { type: 'string', default: '../store/privacy-policy.md' },
    strict: { type: 'boolean', default: false },
  },
});

const baseUrl = values['base-url'] || process.env.SITE_URL || DEFAULT_BASE_URL;
const packsDir = resolve(HERE, values.packs);
const outDir = resolve(HERE, values.out);
const policyPath = resolve(HERE, values.policy);
const strict = values.strict || ['1', 'true', 'yes'].includes(String(process.env.STRICT || '').toLowerCase());

try {
  const result = await build({ packsDir, outDir, baseUrl, policyPath, strict });
  console.log(`Built ${result.pages.length} pages from ${result.packs} packs into ${outDir} (base URL ${baseUrl})`);
  if (result.policyNotes.length) {
    console.warn(
      `Warning: ${result.policyNotes.length} unresolved editorial note(s) in ${relative(process.cwd(), policyPath) || policyPath}. ` +
        `They are not published (notes on real text are hidden; missing content shows "To be added before launch"). ` +
        `Resolve them before launch; --strict or STRICT=1 fails the build while any remain:\n${formatNotes(result.policyNotes)}`,
    );
  }
} catch (err) {
  console.error(`Build failed: ${err.message}`);
  process.exit(1);
}
