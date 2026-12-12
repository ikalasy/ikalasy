#!/usr/bin/env node
// Usage: node build.mjs [--packs <dir>] [--out <dir>] [--base-url <url>]
// Relative paths resolve against this directory (web/). SITE_URL env sets the base URL too.
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build, DEFAULT_BASE_URL } from './lib/site.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    packs: { type: 'string', default: '../content/packs' },
    out: { type: 'string', default: 'dist' },
    'base-url': { type: 'string' },
  },
});

const baseUrl = values['base-url'] || process.env.SITE_URL || DEFAULT_BASE_URL;
const packsDir = resolve(HERE, values.packs);
const outDir = resolve(HERE, values.out);

try {
  const result = await build({ packsDir, outDir, baseUrl });
  console.log(`Built ${result.pages.length} pages from ${result.packs} packs into ${outDir} (base URL ${baseUrl})`);
} catch (err) {
  console.error(`Build failed: ${err.message}`);
  process.exit(1);
}
