// @types/node is not installed, so the few Node APIs used here are typed by hand.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs') as {
  mkdtempSync(prefix: string): string;
  mkdirSync(p: string, opts?: { recursive?: boolean }): void;
  writeFileSync(p: string, data: string): void;
};
const os = require('os') as { tmpdir(): string };
const path = require('path') as { join(...parts: string[]): string };
const { generate } = require('../sync-packs.js') as {
  generate(appRoot: string, log?: { warn(m: string): void }): { source: string; files: string[]; code: string };
};
/* eslint-enable @typescript-eslint/no-require-imports */

function tmpProject(): { root: string; app: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'passlane-sync-'));
  const app = path.join(root, 'app');
  fs.mkdirSync(app);
  return { root, app };
}

describe('sync-packs generate()', () => {
  it('falls back to fixtures when ../content/packs is missing', () => {
    const { app } = tmpProject();
    const r = generate(app);
    expect(r.source).toBe('fixture');
    expect(r.code).toContain("import p0 from './fixtures/cdl-air-brakes.json';");
    expect(r.code).toContain("import p1 from './fixtures/cdl-general-knowledge.json';");
    expect(r.code).toContain("export const CONTENT_SOURCE: 'bundled' | 'fixture' = 'fixture';");
    expect(r.code.startsWith('// generated, do not edit')).toBe(true);
  });

  it('imports real packs sorted, skipping index.json and unparseable files', () => {
    const { root, app } = tmpProject();
    const packs = path.join(root, 'content/packs');
    fs.mkdirSync(packs, { recursive: true });
    fs.writeFileSync(path.join(packs, 'index.json'), '[]');
    fs.writeFileSync(path.join(packs, 'cdl-tanker.json'), '{"packId":"cdl-tanker"}');
    fs.writeFileSync(path.join(packs, 'cdl-air-brakes.json'), '{"packId":"cdl-air-brakes"}');
    fs.writeFileSync(path.join(packs, 'half-written.json'), '{"packId":');
    const warn = jest.fn();
    const r = generate(app, { warn });
    expect(r.source).toBe('bundled');
    expect(r.files).toEqual(['cdl-air-brakes.json', 'cdl-tanker.json']);
    expect(r.code).toContain("import p0 from '../../../content/packs/cdl-air-brakes.json';");
    expect(r.code).toContain("import p1 from '../../../content/packs/cdl-tanker.json';");
    expect(r.code).toContain('export const RAW_PACKS: unknown[] = [p0, p1];');
    expect(r.code).not.toContain('index.json');
    expect(warn).toHaveBeenCalledTimes(1);
    // deterministic
    expect(generate(app, { warn: jest.fn() }).code).toBe(r.code);
  });

  it('uses fixtures when the packs folder holds only index.json', () => {
    const { root, app } = tmpProject();
    const packs = path.join(root, 'content/packs');
    fs.mkdirSync(packs, { recursive: true });
    fs.writeFileSync(path.join(packs, 'index.json'), '[]');
    expect(generate(app).source).toBe('fixture');
  });
});

describe('sync-packs against this repository', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const realFs = require('fs') as { readFileSync(p: string, enc: string): string };
  const realPath = require('path') as { resolve(...parts: string[]): string };
  /* eslint-enable @typescript-eslint/no-require-imports */
  // Jest runs from the app root (package.json), so cwd is passlane/app.
  const appRoot = realPath.resolve((globalThis as unknown as { process: { cwd(): string } }).process.cwd());

  it('src/content/generated.ts is up to date with ../content/packs (or the fixtures)', () => {
    const onDisk = realFs.readFileSync(realPath.resolve(appRoot, 'src/content/generated.ts'), 'utf8');
    expect(onDisk).toBe(generate(appRoot, { warn: jest.fn() }).code);
  });
});
