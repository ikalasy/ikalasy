import { toDayKey } from '../dates';
import {
  countsTowardStudyCap, DAILY_STUDY_CAP, durationWords, freePracticeTestsLeft, recordStudyAnswer,
  studyAnsweredToday, studyCapCopy, studyCapLeft, tierHasStudyCap,
} from '../limits';
import type { SessionMode, StudyCount } from '../types';
import * as ts from 'typescript';

// Node built-ins, typed locally (the app does not depend on @types/node).
declare const __dirname: string;
/* eslint-disable @typescript-eslint/no-require-imports */
const { execFileSync } = require('child_process') as {
  execFileSync(cmd: string, args: string[], opts: { env: Record<string, string | undefined>; encoding: 'utf8' }): string;
};
const fs = require('fs') as {
  mkdtempSync(prefix: string): string; readFileSync(p: string, enc: 'utf8'): string; writeFileSync(p: string, data: string): void;
  rmSync(p: string, opts: { recursive: boolean; force: boolean }): void;
};
const os = require('os') as { tmpdir(): string };
const path = require('path') as { join(...parts: string[]): string };
/* eslint-enable @typescript-eslint/no-require-imports */
declare const process: { env: Record<string, string | undefined>; execPath: string };

const D = '2026-12-13';

describe('which modes count', () => {
  it.each<[SessionMode, boolean]>([
    ['daily', true], ['topic', true], ['review', true], ['practice', false], ['exam', false], ['demo', false],
  ])('%s -> %p', (mode, counts) => {
    expect(countsTowardStudyCap(mode)).toBe(counts);
  });
  it('only free and unlock are capped', () => {
    expect(tierHasStudyCap('free')).toBe(true);
    expect(tierHasStudyCap('unlock')).toBe(true);
    expect(tierHasStudyCap('pro')).toBe(false);
  });
});

describe('study count', () => {
  it('starts at 0 and counts within a day', () => {
    expect(studyAnsweredToday(null, D)).toBe(0);
    expect(studyAnsweredToday(undefined, D)).toBe(0);
    let c: StudyCount | null = null;
    for (let i = 0; i < 5; i++) c = recordStudyAnswer(c, D);
    expect(c).toEqual({ day: D, answered: 5 });
    expect(studyAnsweredToday(c, D)).toBe(5);
  });
  it('rolls over on a new local day', () => {
    const c = { day: D, answered: 30 };
    expect(studyAnsweredToday(c, '2026-12-14')).toBe(0);
    expect(recordStudyAnswer(c, '2026-12-14')).toEqual({ day: '2026-12-14', answered: 1 });
    // across a month and year boundary too
    expect(studyAnsweredToday({ day: '2026-12-31', answered: 30 }, '2027-01-01')).toBe(0);
  });
  it('a clock moved backwards never hands out a fresh allowance', () => {
    const c = { day: D, answered: 30 };
    expect(studyAnsweredToday(c, '2026-12-12')).toBe(30);
    expect(studyCapLeft({ tier: 'free', count: c, today: '2026-12-12' })).toBe(0);
    // answering on the earlier day keeps counting on the later stored day
    expect(recordStudyAnswer({ day: D, answered: 10 }, '2026-12-12')).toEqual({ day: D, answered: 11 });
    // once the real day passes the stored day, the count resets as usual
    expect(studyAnsweredToday(c, '2026-12-14')).toBe(0);
  });
  it('cap left: null for Pro, clamped for free and unlock', () => {
    expect(studyCapLeft({ tier: 'pro', count: { day: D, answered: 500 }, today: D })).toBeNull();
    expect(studyCapLeft({ tier: 'free', count: null, today: D })).toBe(DAILY_STUDY_CAP);
    expect(studyCapLeft({ tier: 'unlock', count: { day: D, answered: 29 }, today: D })).toBe(1);
    expect(studyCapLeft({ tier: 'unlock', count: { day: D, answered: 31 }, today: D })).toBe(0);
  });
  it('free practice tests left', () => {
    expect(freePracticeTestsLeft(0)).toBe(10);
    expect(freePracticeTestsLeft(1)).toBe(9);
    expect(freePracticeTestsLeft(10)).toBe(0);
    expect(freePracticeTestsLeft(15)).toBe(0);
    expect(freePracticeTestsLeft(-3)).toBe(10);
  });
});

describe('durationWords', () => {
  it('rounds up to whole minutes', () => {
    expect(durationWords(0)).toBe('less than a minute');
    expect(durationWords(1)).toBe('1 minute');
    expect(durationWords(59 * 60_000)).toBe('59 minutes');
    expect(durationWords(60 * 60_000)).toBe('1 hour');
    expect(durationWords(200 * 60_000)).toBe('3 hours 20 minutes');
    expect(durationWords(-5)).toBe('less than a minute');
  });
});

/*
 * Time zones: Jest sandboxes process.env, so TZ cannot be switched inside a test. Each zone check
 * runs in a child Node process with TZ set, against dates.ts and limits.ts transpiled to CommonJS.
 */

let modDir = '';
beforeAll(() => {
  modDir = fs.mkdtempSync(path.join(os.tmpdir(), 'passlane-limits-'));
  for (const f of ['dates', 'limits']) {
    const src = fs.readFileSync(path.join(__dirname, '..', `${f}.ts`), 'utf8');
    const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
    fs.writeFileSync(path.join(modDir, `${f}.js`), out.outputText);
  }
});
afterAll(() => { if (modDir) fs.rmSync(modDir, { recursive: true, force: true }); });

/** Evaluates `body` (which must `return` a JSON-able value) with `d` = dates and `l` = limits, in zone `tz`. */
function inZone(tz: string, body: string): any {
  const script = `const d = require(${JSON.stringify(path.join(modDir, 'dates.js'))}); const l = require(${JSON.stringify(path.join(modDir, 'limits.js'))});
    process.stdout.write(JSON.stringify((() => { ${body} })()));`;
  const out = execFileSync(process.execPath, ['-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
  return JSON.parse(out);
}

describe('reset at local midnight in different time zones', () => {
  it('the child process really runs in the requested zone', () => {
    expect(inZone('Pacific/Kiritimati', 'return new Date().getTimezoneOffset();')).toBe(-840);
    expect(inZone('Pacific/Pago_Pago', 'return new Date().getTimezoneOffset();')).toBe(660);
  });

  const zones = ['UTC', 'America/Los_Angeles', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];
  it.each(zones)('%s: the day key and the reset follow the local calendar', (tz) => {
    const r = inZone(tz, `
      const before = new Date(2026, 11, 13, 23, 59, 30);
      const after = new Date(2026, 11, 14, 0, 0, 30);
      const count = { day: d.toDayKey(before), answered: 30 };
      const reset = l.studyCapResetsAt(count, before);
      return {
        before: d.toDayKey(before), after: d.toDayKey(after),
        leftBefore: l.studyCapLeft({ tier: 'free', count, today: d.toDayKey(before) }),
        leftAfter: l.studyCapLeft({ tier: 'free', count, today: d.toDayKey(after) }),
        resetDay: d.toDayKey(reset), resetH: reset.getHours(), resetM: reset.getMinutes(), gapMs: reset.getTime() - before.getTime(),
      };`);
    expect(r).toEqual({ before: '2026-12-13', after: '2026-12-14', leftBefore: 0, leftAfter: 30, resetDay: '2026-12-14', resetH: 0, resetM: 0, gapMs: 30_000 });
  });

  it('the same instant is a different local day in different zones', () => {
    const body = 'return d.toDayKey(new Date(Date.UTC(2026, 11, 13, 10, 30)));'; // 10:30 UTC
    expect(inZone('Pacific/Kiritimati', body)).toBe('2026-12-14'); // UTC+14
    expect(inZone('Pacific/Pago_Pago', body)).toBe('2026-12-12'); // UTC-11
    expect(inZone('UTC', body)).toBe('2026-12-13');
  });

  it('a user capped in Auckland is still capped in Los Angeles on the "same" instant, then reset after local midnight', () => {
    // 30 answers at 2026-12-14 08:00 in Auckland = 2026-12-13 11:00 in Los Angeles
    const instant = Date.UTC(2026, 11, 13, 19, 0);
    const count = inZone('Pacific/Auckland', `return { day: d.toDayKey(new Date(${instant})), answered: 30 };`);
    expect(count).toEqual({ day: '2026-12-14', answered: 30 });
    const la = inZone('America/Los_Angeles', `
      const now = new Date(${instant});
      const count = ${JSON.stringify(count)};
      const reset = l.studyCapResetsAt(count, now);
      return { today: d.toDayKey(now), left: l.studyCapLeft({ tier: 'free', count, today: d.toDayKey(now) }), resetDay: d.toDayKey(reset), resetH: reset.getHours(),
        leftOn15th: l.studyCapLeft({ tier: 'free', count, today: '2026-12-15' }) };`);
    // the local day went back (flying west): no fresh allowance until the stored day has passed
    expect(la).toEqual({ today: '2026-12-13', left: 0, resetDay: '2026-12-15', resetH: 0, leftOn15th: 30 });
  });

  it('a clock moved back one day keeps the count and the later reset', () => {
    const r = inZone('Europe/Berlin', `
      const count = { day: '2026-12-13', answered: 30 };
      const now = new Date(2026, 11, 12, 15, 0);
      const reset = l.studyCapResetsAt(count, now);
      return { left: l.studyCapLeft({ tier: 'unlock', count, today: d.toDayKey(now) }), resetDay: d.toDayKey(reset), resetH: reset.getHours() };`);
    expect(r).toEqual({ left: 0, resetDay: '2026-12-14', resetH: 0 });
  });

  it('DST days do not move the reset away from midnight', () => {
    const r = inZone('America/New_York', `
      const r1 = l.studyCapResetsAt({ day: '2026-03-08', answered: 30 }, new Date(2026, 2, 8, 12, 0));
      const r2 = l.studyCapResetsAt({ day: '2026-11-01', answered: 30 }, new Date(2026, 10, 1, 12, 0));
      return [d.toDayKey(r1), r1.getHours(), d.toDayKey(r2), r2.getHours()];`);
    expect(r).toEqual(['2026-03-09', 0, '2026-11-02', 0]);
  });

  it('a zone whose DST starts at midnight still resets at the first instant of the day', () => {
    // America/Santiago: clocks jump from 00:00 to 01:00 on 2026-09-06
    const r = inZone('America/Santiago', `
      const s = l.localMidnight('2026-09-06');
      return { day: d.toDayKey(s), hour: s.getHours(), prev: d.toDayKey(new Date(s.getTime() - 1)) };`);
    expect(r.day).toBe('2026-09-06');
    expect(r.hour).toBeLessThanOrEqual(1);
    expect(r.prev).toBe('2026-09-05');
  });
});

describe('limit copy', () => {
  const now = new Date(2026, 11, 13, 21, 0);
  const count = { day: toDayKey(now), answered: 30 };
  it('free: says what the limit is, when it resets and what removes it', () => {
    const c = studyCapCopy({ tier: 'free', count, now, freeTestsLeft: 7 });
    expect(c.limit).toMatch(/30 study questions today/);
    expect(c.limit).toMatch(/7 of 10 free tests left/);
    expect(c.reset).toBe('Study questions reset at midnight, your local time (in about 3 hours).');
    expect(c.remove).toMatch(/PassLane Pro removes the daily limit/);
    expect(c.remove).toMatch(/Full Unlock does not remove it/);
    expect(c.keep).toMatch(/stay reviewable/);
  });
  it('unlock: does not pretend Full Unlock removes it', () => {
    const c = studyCapCopy({ tier: 'unlock', count, now });
    expect(c.limit).toMatch(/Full Unlock plan/);
    expect(c.remove).toMatch(/Full Unlock, which you already have, keeps it/);
    expect(c.limit).toMatch(/exam simulator do not count/);
  });
  it('never sells a refill or uses guarantee language', () => {
    const all = Object.values(studyCapCopy({ tier: 'free', count, now })).join(' ');
    expect(all).not.toMatch(/guarantee|refill|buy more|watch an ad/i);
  });
});
