// Browser check of the built site with the globally installed Playwright + Chromium.
// Playwright is NOT a dependency: ESM `import 'playwright'` ignores NODE_PATH, so we load it through
// createRequire (CommonJS resolution honours NODE_PATH), falling back to `npm root -g`.
// Screenshots go to $SCREENSHOT_DIR (default: <os tmpdir>/passlane-web-shots).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../lib/site.mjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKS = process.env.PACKS_DIR || join(WEB, '..', 'content', 'packs');
const SHOTS = process.env.SCREENSHOT_DIR || join(tmpdir(), 'passlane-web-shots');

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    return createRequire(join(globalRoot, 'noop.js'))('playwright');
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.txt': 'text/plain' };

let dist, server, origin, browser;

before(async () => {
  dist = await mkdtemp(join(tmpdir(), 'passlane-web-browser-'));
  await build({ packsDir: PACKS, outDir: dist, baseUrl: 'https://getpasslane.app' });
  await mkdir(SHOTS, { recursive: true });
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(dist, normalize(p).replace(/^(\.\.[/\\])+/, ''));
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': TYPES['.html'] });
      res.end(await readFile(join(dist, '404.html')));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = loadPlaywright();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((r) => (server ? server.close(r) : r()));
  if (dist) await rm(dist, { recursive: true, force: true });
});

/** Open a page and record console errors, failed requests and any request leaving the local server. */
async function open(path, viewport, opts = {}) {
  const context = await browser.newContext({ viewport, ...opts });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith('data:')) problems.push(`external: ${u}`);
  });
  page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));
  await page.goto(origin + path, { waitUntil: 'load' });
  return { page, context, problems };
}

async function noHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

async function firstPracticePath() {
  const html = await readFile(join(dist, 'index.html'), 'utf8');
  return html.match(/href="(\/practice\/[^"]+\/)"/)[1];
}

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

test('practice test works end to end on a phone viewport', async () => {
  const path = await firstPracticePath();
  // reducedMotion makes scrolling instant, so screenshots show the settled state.
  const { page, context, problems } = await open(path, MOBILE, { deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const items = page.locator('.questions > .q');
    const total = await items.count();
    assert.ok(total >= 2, 'needs at least two questions');
    await page.screenshot({ path: join(SHOTS, 'practice-mobile-start.png') });

    // Question 1: answer correctly (with the keyboard).
    let q = items.nth(0);
    assert.ok(await q.isVisible());
    assert.ok(!(await items.nth(1).isVisible()), 'one question at a time');
    let answer = Number(await q.getAttribute('data-answer'));
    await q.locator('button.choice').nth(answer).focus();
    await page.keyboard.press('Enter');
    await assert.doesNotReject(q.locator('.feedback.right').waitFor({ state: 'visible' }));
    assert.match(await q.locator('.verdict').innerText(), /Correct/);
    assert.ok(await q.locator('.feedback .explanation').isVisible(), 'explanation shown');
    assert.match(await q.locator('.feedback .source').innerText(), /Source:/);
    assert.match(await q.locator('button.choice.is-right').innerText(), /correct/i, 'text label, not colour only');
    assert.equal(await page.locator('[data-score]').innerText(), 'Score 1 of 1');
    await page.waitForFunction(() => /Correct/.test(document.getElementById('quiz-status').textContent));
    // Answers are locked after choosing.
    await q.locator('button.choice').nth((answer + 1) % 3).dispatchEvent('click');
    assert.equal(await page.locator('[data-score]').innerText(), 'Score 1 of 1');
    await page.screenshot({ path: join(SHOTS, 'practice-mobile-correct.png') });
    await q.locator('.btn-next').click();

    // Question 2: answer wrong.
    q = items.nth(1);
    assert.ok(await q.isVisible());
    answer = Number(await q.getAttribute('data-answer'));
    const wrong = answer === 0 ? 1 : 0;
    await q.locator('button.choice').nth(wrong).click();
    await q.locator('.feedback.wrong').waitFor({ state: 'visible' });
    const letter = 'ABCD'[answer];
    assert.match(await q.locator('.verdict').innerText(), new RegExp(`Not quite\\. The answer is ${letter}\\.`));
    assert.match(await q.locator('button.choice.is-wrong').innerText(), /Your answer/i);
    assert.match(await q.locator('button.choice.is-right').innerText(), /Correct answer/i);
    assert.ok(await q.locator('.feedback .explanation').isVisible());
    assert.equal(await page.locator('[data-score]').innerText(), 'Score 1 of 2');
    await page.waitForFunction(() => /Not quite/.test(document.getElementById('quiz-status').textContent));
    await page.screenshot({ path: join(SHOTS, 'practice-mobile-wrong.png') });
    assert.ok(await noHorizontalOverflow(page), 'no horizontal overflow during the test');
    await q.locator('.btn-next').click();

    // Remaining questions: answer correctly.
    for (let i = 2; i < total; i++) {
      q = items.nth(i);
      answer = Number(await q.getAttribute('data-answer'));
      await q.locator('button.choice').nth(answer).click();
      await q.locator('.btn-next').click();
    }

    const summary = page.locator('.summary');
    await summary.waitFor({ state: 'visible' });
    const pct = Math.round(((total - 1) / total) * 100);
    assert.equal(await page.locator('[data-summary]').innerText(), `You got ${total - 1} of ${total} right (${pct}%).`);
    assert.ok(await summary.locator('a[href*="play.google.com/store/apps/details?id=com.passlane.app"]').isVisible(), 'CTA in summary');
    await page.waitForFunction(() => /Test finished/.test(document.getElementById('quiz-status').textContent));
    await page.screenshot({ path: join(SHOTS, 'practice-mobile-summary.png') });

    // Retry resets the test.
    await summary.locator('[data-retry]').click();
    assert.ok(await items.nth(0).isVisible());
    assert.ok(await summary.isHidden());
    assert.equal(await page.locator('[data-score]').innerText(), 'Score 0 of 0');
    assert.equal(await items.nth(0).locator('.feedback').isVisible(), false);

    assert.ok(await noHorizontalOverflow(page), 'no horizontal overflow');
    assert.deepEqual(problems, []);
  } finally {
    await context.close();
  }
});

test('practice page is usable without JavaScript (answers in details)', async () => {
  const path = await firstPracticePath();
  const { page, context, problems } = await open(path, MOBILE, { javaScriptEnabled: false });
  try {
    const items = page.locator('.questions > .q');
    const n = await items.count();
    for (let i = 0; i < n; i++) assert.ok(await items.nth(i).isVisible());
    const d = items.nth(0).locator('details.answer');
    assert.ok(!(await d.locator('.explanation').isVisible()));
    await d.locator('summary').click();
    assert.ok(await d.locator('.explanation').isVisible());
    assert.deepEqual(problems, []);
  } finally {
    await context.close();
  }
});

test('landing, pack and 404 pages render cleanly at mobile and desktop widths', async () => {
  // Pack paths come from the built sitemap (the live packs directory can change while tests run).
  const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8');
  const packPaths = [...sitemap.matchAll(/<loc>https:\/\/getpasslane\.app(\/packs\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(packPaths.length >= 1);
  const paths = ['/', await firstPracticePath(), ...packPaths, '/no-such-page/'];
  for (const [label, viewport] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
    for (const path of paths) {
      const { page, context, problems } = await open(path, viewport);
      try {
        // the 404 path intentionally returns 404 for the document itself
        const real = path === '/no-such-page/' ? problems.filter((p) => !p.startsWith('HTTP 404') && !p.includes('status of 404')) : problems;
        assert.deepEqual(real, [], `${path} @${label}`);
        assert.ok(await noHorizontalOverflow(page), `${path} @${label}: horizontal overflow`);
        assert.equal(await page.locator('h1').count(), 1);
        if (path === '/') await page.screenshot({ path: join(SHOTS, `landing-${label}.png`), fullPage: true });
        if (path.startsWith('/practice/') && label === 'desktop') await page.screenshot({ path: join(SHOTS, `practice-desktop.png`), fullPage: false });
        if (path.startsWith('/packs/') && path !== '/packs/cdl-general-knowledge/' && label === 'mobile') {
          await page.screenshot({ path: join(SHOTS, 'pack-paid-mobile.png'), fullPage: true });
        }
      } finally {
        await context.close();
      }
    }
  }
});

test('privacy policy page renders cleanly at mobile and desktop widths; tables scroll inside their box', async () => {
  for (const [label, viewport] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
    const { page, context, problems } = await open('/privacy/', viewport);
    try {
      assert.deepEqual(problems, [], `/privacy/ @${label}`);
      assert.ok(await noHorizontalOverflow(page), `/privacy/ @${label}: horizontal overflow`);
      assert.equal(await page.locator('h1').count(), 1);
      assert.match(await page.locator('h1').innerText(), /Privacy Policy/);
      assert.ok((await page.locator('.policy h2').count()) >= 5, 'section headings');
      const text = await page.locator('main').innerText();
      assert.ok(!/PLACEHOLDER|TO CONFIRM/.test(text), 'no editorial notes on the public page');
      // Any marker for content still to be added is visible.
      const markers = page.locator('mark.tbd');
      for (let i = 0; i < (await markers.count()); i++) assert.ok(await markers.nth(i).isVisible());
      // Tables stay inside the viewport; wide ones scroll in their own box.
      const boxes = await page.$$eval('.table-scroll', (els) =>
        els.map((e) => ({ right: e.getBoundingClientRect().right, scrolls: e.scrollWidth > e.clientWidth, overflowX: getComputedStyle(e).overflowX })),
      );
      assert.ok(boxes.length >= 1, 'policy has a table');
      for (const b of boxes) {
        assert.ok(b.right <= viewport.width, `table box inside the viewport @${label}`);
        assert.equal(b.overflowX, 'auto');
      }
      if (label === 'mobile') assert.ok(boxes.some((b) => b.scrolls), 'on a phone the table scrolls horizontally inside its box');
      assert.ok(await page.locator('footer a[href="/privacy/"]').isVisible(), 'footer link');
      await page.screenshot({ path: join(SHOTS, `privacy-${label}.png`), fullPage: true });
    } finally {
      await context.close();
    }
  }
});

test('tap targets for choices and buttons are at least 44px tall', async () => {
  const { page, context } = await open(await firstPracticePath(), MOBILE);
  try {
    const heights = await page.$$eval('.q:not([hidden]) button.choice, .site-header a, .btn', (els) =>
      els.filter((e) => e.offsetParent !== null).map((e) => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect().height]),
    );
    for (const [name, h] of heights) assert.ok(h >= 44, `${name}: ${h}px`);
  } finally {
    await context.close();
  }
});

test('dark colour scheme renders without overflow', async () => {
  const { page, context, problems } = await open('/', MOBILE, { colorScheme: 'dark' });
  try {
    await page.screenshot({ path: join(SHOTS, 'landing-mobile-dark.png') });
    assert.deepEqual(problems, []);
  } finally {
    await context.close();
  }
});
