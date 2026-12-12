import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

export async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(p)));
    else out.push(p);
  }
  return out.sort();
}

export async function readAll(dir) {
  const files = await listFiles(dir);
  const map = new Map();
  for (const f of files) map.set(relative(dir, f).split('\\').join('/'), await readFile(f, 'utf8'));
  return map;
}

/** Decode the few entities the generator emits, so text assertions match the source content. */
export function decode(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

export function attr(html, re) {
  const m = html.match(re);
  return m ? decode(m[1]) : null;
}

export function jsonLdBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
}

/** Map a root-relative URL path to the file that a static host would serve. */
export function fileForPath(urlPath) {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (clean === '' || clean.endsWith('/')) return `${clean.replace(/^\//, '')}index.html`;
  return clean.replace(/^\//, '');
}

export async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}
