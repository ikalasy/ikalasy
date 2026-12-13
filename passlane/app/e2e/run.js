#!/usr/bin/env node
/*
 * End-to-end run of the web export with Playwright (Chromium, mobile viewport 412x915).
 *
 *   npm run export:web && npm run e2e
 *   npm run e2e:proxy   (optional second phase: AI explain against a stubbed proxy)
 *
 * Drives the real flow with assertions and exits non-zero on the first failed assertion or on
 * any uncaught page error / console error. Screenshots go to e2e/artifacts/ (git-ignored).
 *
 * Env:
 *   E2E_DIST        web export to serve (default: dist)
 *   E2E_PROXY_DIST  export built with EXPO_PUBLIC_PROXY_URL=https://proxy.e2e.test; when set,
 *                   the proxy phase runs against it (npm run e2e:proxy sets it)
 *   E2E_ONLY_PROXY  "1": skip the main flow and run only the proxy phase
 *   E2E_HEADED      "1": show the browser
 *
 * Playwright is not an app dependency: it is resolved from the app, then from global installs.
 */
/* global __dirname */
'use strict';

const fs = require('fs');
const path = require('path');
const { startServer } = require('./serve');

function loadPlaywright() {
  const paths = [
    __dirname,
    ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
    '/usr/lib/node_modules',
    '/usr/local/lib/node_modules',
    '/opt/node22/lib/node_modules',
  ];
  for (const p of paths) {
    try {
      return require(require.resolve('playwright', { paths: [p] }));
    } catch {
      // try the next location
    }
  }
  throw new Error('playwright not found. Run with NODE_PATH pointing at a global install that has it.');
}

const APP = path.resolve(__dirname, '..');
const ART = path.join(__dirname, 'artifacts');
const PROXY_ORIGIN = 'https://proxy.e2e.test';
const SUPPORT_EMAIL = 'support@getpasslane.app';
const PRIVACY_URL = 'https://getpasslane.app/privacy';
const MOCK_APP_USER_ID = 'mock-user'; // MockBillingService (web)
const PROGRESS_KEY = 'passlane/progress/v1';

// ---------- content (same source as the bundle: src/content/generated.ts) ----------

function loadQuestions() {
  const gen = fs.readFileSync(path.join(APP, 'src/content/generated.ts'), 'utf8');
  const files = [...gen.matchAll(/from '([^']+\.json)'/g)].map((m) => path.resolve(APP, 'src/content', m[1]));
  if (files.length === 0) throw new Error('no packs referenced by src/content/generated.ts');
  const byPrompt = new Map();
  const packs = new Map();
  for (const f of files) {
    const pack = JSON.parse(fs.readFileSync(f, 'utf8'));
    packs.set(pack.packId, pack);
    for (const q of pack.questions) {
      const list = byPrompt.get(q.prompt.trim()) || [];
      list.push({ ...q, packId: pack.packId });
      byPrompt.set(q.prompt.trim(), list);
    }
  }
  const source = /CONTENT_SOURCE[^=]*= '(\w+)'/.exec(gen);
  return { byPrompt, packs, source: source ? source[1] : '?', files: files.map((f) => path.basename(f)) };
}

// ---------- tiny assertion / reporting layer ----------

class AssertionError extends Error {}
function assert(cond, msg) {
  if (!cond) throw new AssertionError(msg);
}
let stepNo = 0;
const passed = [];
function step(name) {
  stepNo += 1;
  console.log(`\n[${stepNo}] ${name}`);
}
function ok(msg) {
  passed.push(msg);
  console.log(`  ok  ${msg}`);
}

// ---------- page helpers ----------

function makeHelpers(page, base, errors, prefix) {
  const vis = (id) => page.locator(`[data-testid="${id}"]:visible`).first();
  const isVisible = (id) => vis(id).isVisible().catch(() => false);
  const text = async (id) => (await vis(id).innerText()).replace(/\s+/g, ' ').trim();
  const waitVisible = (id, timeout = 15000) => vis(id).waitFor({ state: 'visible', timeout });
  const label = (l) => page.locator(`[aria-label="${l}"]:visible`).first();

  function checkErrors(where) {
    assert(errors.length === 0, `page/console errors at ${where}:\n  ${errors.join('\n  ')}`);
  }

  /** Every visible control has an accessible name and a box of at least 44x44 CSS px. */
  async function a11ySweep(where) {
    const problems = await page.evaluate(() => {
      const sel = '[role="button"],[role="radio"],[role="checkbox"],[role="tab"],[role="switch"],[role="link"],button,a[href],input:not([type="hidden"])';
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        const visible = typeof el.checkVisibility === 'function'
          ? el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })
          : el.getClientRects().length > 0;
        if (!visible) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        // Skip controls inside an ancestor that is itself an interactive control of the same kind
        // (react-native-web renders Switch as a div[role=switch]? wrapper + input): check the outer one.
        let labelledBy = '';
        const ids = el.getAttribute('aria-labelledby');
        if (ids) labelledBy = ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
        const name = (el.getAttribute('aria-label') || labelledBy || el.getAttribute('title') || el.textContent || '').trim();
        const id = el.getAttribute('data-testid') || el.getAttribute('role') || el.tagName.toLowerCase();
        if (!name) out.push(`${id}: no accessible name`);
        // A native input inside a larger labelled control (RN-web Switch) uses the control's box.
        let box = r;
        if (el.tagName === 'INPUT' && el.parentElement) {
          const pr = el.parentElement.getBoundingClientRect();
          if (pr.width >= r.width && pr.height >= r.height) box = pr;
        }
        if (box.width < 44 - 0.5 || box.height < 44 - 0.5) {
          out.push(`${id} "${name.slice(0, 40)}": ${Math.round(box.width)}x${Math.round(box.height)} < 44x44`);
        }
      }
      return [...new Set(out)];
    });
    assert(problems.length === 0, `accessibility problems on ${where}:\n  ${problems.join('\n  ')}`);
  }

  let shotNo = 0;
  async function shot(name, opts = {}) {
    await page.waitForTimeout(250);
    shotNo += 1;
    const file = path.join(ART, `${prefix}${String(shotNo).padStart(2, '0')}-${name}.png`);
    await page.screenshot({ path: file, fullPage: opts.fullPage !== false });
    if (opts.a11y !== false) await a11ySweep(name);
    checkErrors(name);
  }

  async function expectPath(re, timeout = 15000) {
    await page.waitForURL((u) => re.test(u.pathname + u.search), { timeout });
    ok(`at ${new URL(page.url()).pathname}${new URL(page.url()).search}`);
  }

  return { vis, isVisible, text, waitVisible, label, a11ySweep, shot, expectPath, checkErrors, base };
}

/** Reads the visible question and finds it in the bundled content. */
async function currentQuestion(page, h, content) {
  const prompt = (await h.vis('question-prompt').innerText()).trim();
  const list = content.byPrompt.get(prompt);
  assert(list && list.length > 0, `question not found in bundled content: "${prompt.slice(0, 80)}"`);
  if (list.length === 1) return list[0];
  const first = (await h.vis('choice-0').innerText()).trim();
  return list.find((q) => first.includes(q.choices[0])) || list[0];
}

/** Picks the right answer (want=true) or a wrong one. Returns the question. */
async function answer(page, h, content, want) {
  const q = await currentQuestion(page, h, content);
  const idx = want ? q.answerIndex : (q.answerIndex + 1) % q.choices.length;
  await h.vis(`choice-${idx}`).click();
  return q;
}

/**
 * Paywall honesty (SPEC.md "Paywall honesty") for the free-tier layout: close visible at once;
 * Full Unlock and Pro side by side with what each includes; Pro annual pre-selected with its
 * per-month equivalent; Pro price after trial, renewal period and "Cancel anytime in Google Play"
 * in body-size text; the one-time price labelled "One-time purchase, not a subscription"; no
 * timers, discounts or weekly plan; no ads. `needs` checks the reason line: 'unlock' says Full
 * Unlock is enough, 'pro' says only Pro helps, null is neutral.
 */
async function assertPaywallHonest(page, h, where, needs = null) {
  await h.waitVisible('paywall-screen');
  // Close button present in the first rendered frame of the paywall (no delay, no timer).
  assert(await h.isVisible('paywall-close'), `${where}: close button not visible immediately`);
  const close = await h.vis('paywall-close').boundingBox();
  assert(close && close.width >= 44 && close.height >= 44, `${where}: close button too small`);
  // Side by side: one comparison with Free, Full Unlock and Pro columns on one row, and both offers on the page.
  const head = await page.locator('[data-testid="paywall-compare"]:visible [aria-label="Comparison of Free, Full Unlock and Pro"]').first().boundingBox();
  assert(head, `${where}: comparison header missing`);
  const cols = await page.evaluate(() => {
    const root = [...document.querySelectorAll('[data-testid="paywall-compare"]')].find((e) => e.offsetParent !== null);
    const header = root && root.querySelector('[aria-label="Comparison of Free, Full Unlock and Pro"]');
    if (!header) return [];
    return [...header.querySelectorAll('div')].filter((d) => ['Free', 'Full Unlock', 'Pro'].includes((d.textContent || '').trim()) && d.children.length === 0)
      .map((d) => ({ t: d.textContent.trim(), y: Math.round(d.getBoundingClientRect().top), x: Math.round(d.getBoundingClientRect().left) }));
  });
  assert(cols.length === 3 && new Set(cols.map((c) => c.y)).size === 1 && cols[0].x < cols[1].x && cols[1].x < cols[2].x,
    `${where}: Free / Full Unlock / Pro should be columns side by side: ${JSON.stringify(cols)}`);
  for (const label of [
    'Practice tests: Free 10 total, Full Unlock Unlimited, Pro Unlimited',
    'Study questions a day: Free 30, Full Unlock 30, Pro No limit',
    'Ads: Free Yes, Full Unlock Yes, Pro No ads',
    'AI explain differently: Free No, Full Unlock No, Pro Yes',
    'Exam simulator: Free No, Full Unlock Yes, Pro Yes',
  ]) assert(await h.label(label).count() === 1, `${where}: comparison row missing: ${label}`);
  assert(await h.isVisible('paywall-unlock') && await h.isVisible('paywall-pro'), `${where}: both the Full Unlock and Pro offers must be shown`);
  await assertPrivacyLink(h, 'paywall-privacy-policy', where);
  const unlockText = await h.text('paywall-unlock');
  assert(/\$4\.99/.test(unlockText) && /One-time purchase, not a subscription\./.test(unlockText), `${where}: unlock card lacks price/one-time label: ${unlockText}`);
  assert(/All eight CDL packs/.test(unlockText) && /Unlimited full-length practice tests/.test(unlockText) && /exam simulator/i.test(unlockText) && /missed/i.test(unlockText),
    `${where}: unlock card should list what it includes: ${unlockText}`);
  assert(/Daily limit of 30 study questions still applies/.test(unlockText) && /Ads are still shown/.test(unlockText), `${where}: unlock card must say the cap and ads remain`);
  const proText = await h.text('paywall-pro');
  assert(/Everything in Full Unlock/.test(proText) && /No daily study limit/.test(proText) && /No ads/.test(proText) && /explain this differently/.test(proText),
    `${where}: Pro card should list what it includes: ${proText}`);
  assert((await h.vis('plan-annual').getAttribute('aria-checked')) === 'true', `${where}: annual plan not pre-selected`);
  assert((await h.vis('plan-monthly').getAttribute('aria-checked')) === 'false', `${where}: monthly should not be selected`);
  const annual = await h.text('plan-annual');
  assert(/\$39\.99/.test(annual) && /\$3\.33\/month/.test(annual) && /7-day free trial/.test(annual), `${where}: annual row lacks price/per-month/trial: ${annual}`);
  const monthly = await h.text('plan-monthly');
  assert(/\$7\.99/.test(monthly) && /No free trial/i.test(monthly), `${where}: monthly row wrong: ${monthly}`);
  const disclosure = await h.text('paywall-disclosure');
  assert(/7 days free, then \$39\.99 per year/.test(disclosure), `${where}: disclosure lacks price after trial: ${disclosure}`);
  assert(/Renews every year/.test(disclosure), `${where}: disclosure lacks renewal period: ${disclosure}`);
  assert(disclosure.includes('Cancel anytime in Google Play'), `${where}: disclosure lacks "Cancel anytime in Google Play"`);
  const ud = await h.text('paywall-unlock-disclosure');
  assert(/\$4\.99 once\. One-time purchase, not a subscription\. It never renews/.test(ud), `${where}: unlock disclosure: ${ud}`);
  const sizes = await page.evaluate(() => {
    const px = (id) => {
      const el = [...document.querySelectorAll(`[data-testid="${id}"]`)].find((e) => e.offsetParent !== null);
      return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
    };
    return { disclosure: px('paywall-disclosure'), label: px('paywall-unlock-label'), unlock: px('paywall-unlock-disclosure'), body: px('paywall-free') };
  });
  assert(sizes.body >= 16, `${where}: body text should be at least 16px (${sizes.body})`);
  for (const k of ['disclosure', 'label', 'unlock']) {
    assert(sizes[k] >= 16 && sizes[k] >= sizes.body, `${where}: ${k} is not body-size text (${sizes[k]}px vs body ${sizes.body}px)`);
  }
  const all = await h.text('paywall-screen');
  assert(!/weekly|per week|\/week|% off|save \d|discount|limited time|guarantee|credited toward/i.test(all), `${where}: paywall contains banned wording`);
  assert(!/\b\d{1,2}:\d{2}\b/.test(all), `${where}: paywall shows something that looks like a countdown`);
  assert(await page.locator('[role="timer"]:visible').count() === 0, `${where}: paywall has a timer element`);
  assert(await page.locator('[data-testid^="ad-banner"]').count() === 0, `${where}: no ads on the paywall`);
  const reason = await h.text('paywall-reason');
  if (needs === 'unlock') assert(/Full Unlock is enough/.test(reason) && await h.isVisible('paywall-unlock') && /Enough for this/i.test(unlockText), `${where}: should say Full Unlock is enough: ${reason}`);
  if (needs === 'pro') assert(/Only (PassLane )?Pro/.test(`${await h.text('paywall-title')} ${reason}`) && /Full Unlock (does not|both)|Free and Full Unlock both/.test(reason) && /Needed for this/i.test(proText), `${where}: should say only Pro helps: ${reason}`);
  if (needs === null) assert(!/Enough for this|Needed for this/i.test(all), `${where}: neutral paywall should not single out a tier`);
  // Selecting monthly switches the disclosure, then back to annual.
  await h.vis('plan-monthly').click();
  const md = await h.text('paywall-disclosure');
  assert(/\$7\.99 per month/.test(md) && /Renews every month/.test(md) && md.includes('Cancel anytime in Google Play'), `${where}: monthly disclosure wrong: ${md}`);
  assert((await h.vis('paywall-cta').innerText()).includes('$7.99'), `${where}: monthly CTA should show the price`);
  await h.vis('plan-annual').click();
  assert((await h.vis('paywall-cta').innerText()).includes('Start 7-day free trial'), `${where}: annual CTA wrong`);
  assert((await h.vis('paywall-buy-unlock').innerText()).includes('Buy Full Unlock for $4.99'), `${where}: unlock CTA wrong`);
  ok(`${where}: paywall honest (close at once; Free/Full Unlock/Pro side by side with what each includes; one-time label; annual pre-selected with $3.33/month; body-size disclosures; no timers/discounts/weekly/ads${needs ? `; says ${needs === 'unlock' ? 'Full Unlock is enough' : 'only Pro helps'}` : ''})`);
}

/** The "Privacy policy" link is present, a named link with a 44x44 px box. */
async function assertPrivacyLink(h, id, where) {
  assert(await h.isVisible(id), `${where}: "Privacy policy" link missing (${id})`);
  const el = h.vis(id);
  const name = ((await el.getAttribute('aria-label')) || (await el.innerText())).trim();
  assert(name === 'Privacy policy', `${where}: privacy link accessible name is "${name}"`);
  assert((await el.getAttribute('role')) === 'link' || (await el.evaluate((n) => n.tagName)) === 'A', `${where}: privacy policy control should be a link`);
  const box = await el.boundingBox();
  assert(box && box.width >= 44 && box.height >= 44, `${where}: privacy link smaller than 44x44 (${box && `${Math.round(box.width)}x${Math.round(box.height)}`})`);
}

/** Pressing the privacy link opens the policy URL in a new tab (stubbed, no network) and leaves the app as it was. */
async function assertPrivacyLinkOpens(context, page, h, id, screenId, where) {
  const opened = context.waitForEvent('page', { timeout: 10000 });
  await h.vis(id).click();
  const tab = await opened;
  await tab.waitForLoadState('domcontentloaded').catch(() => undefined);
  const url = tab.url();
  await tab.close();
  assert(url === PRIVACY_URL, `${where}: privacy link opened ${url}, expected ${PRIVACY_URL}`);
  await page.bringToFront();
  assert(await h.isVisible(screenId), `${where}: ${screenId} should still be shown after opening the privacy policy`);
}

/** Settings shows the Support ID (the RevenueCat app user id; mock-user on web) with a working copy button. */
async function assertSupportId(page, h, where) {
  assert(await h.isVisible('settings-support-id'), `${where}: Support ID row missing`);
  const row = await h.text('settings-support-id');
  assert(/support id/i.test(row) && row.includes(MOCK_APP_USER_ID), `${where}: Support ID row should show ${MOCK_APP_USER_ID}: ${row}`);
  assert(/quote this ID when you ask about a purchase or request deletion of your data/i.test(await h.text('support-card')), `${where}: Support ID help line missing`);
  assert(await h.isVisible('settings-support-id-copy'), `${where}: copy button missing`);
  const box = await h.vis('settings-support-id-copy').boundingBox();
  assert(box && box.width >= 44 && box.height >= 44, `${where}: copy button smaller than 44x44`);
  await h.vis('settings-support-id-copy').click();
  await h.waitVisible('support-id-note', 5000);
  const note = await h.text('support-id-note');
  assert(note === 'Support ID copied.', `${where}: copy note: ${note}`);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => `error: ${e}`);
  assert(clip === MOCK_APP_USER_ID, `${where}: clipboard holds "${clip}", expected ${MOCK_APP_USER_ID}`);
}

/** Edits the persisted progress blob in place ('__TODAY__' becomes the browser's local day key), then reloads the app at /. */
async function patchProgressAndReload(page, h, patch) {
  // let the app's debounced write (250 ms) land first, so it cannot overwrite the patch
  await page.waitForTimeout(800);
  await page.evaluate(([key, p]) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const state = JSON.parse(localStorage.getItem(key));
    const json = JSON.stringify(p).split('__TODAY__').join(today);
    Object.assign(state, JSON.parse(json));
    localStorage.setItem(key, JSON.stringify(state));
  }, [PROGRESS_KEY, patch]);
  // a full page load: the mock billing service starts again on the free tier
  await page.goto(h.base + '/');
  await h.waitVisible('today-screen', 30000);
}

async function assertNoAds(page, where) {
  assert(await page.locator('[data-testid^="ad-banner"]').count() === 0, `${where}: no ad may render on web`);
}

/** Runs a reveal-as-you-go session (daily/practice/topic/review). wrongAt(i) decides the wrong answers. */
async function runInstantSession(page, h, content, opts) {
  await h.waitVisible('session-screen');
  await h.waitVisible('question-prompt');
  const counter = await page.locator('[aria-label^="Question 1 of "]:visible').first().getAttribute('aria-label');
  const total = Number(/of (\d+)/.exec(counter)[1]);
  if (opts.expectTotal !== undefined) assert(total === opts.expectTotal, `${opts.name}: expected ${opts.expectTotal} questions, got ${total}`);
  const results = [];
  for (let i = 0; i < total; i++) {
    await h.waitVisible('question-prompt');
    const label = await page.locator(`[aria-label="Question ${i + 1} of ${total}"]:visible`).count();
    assert(label === 1, `${opts.name}: counter should read question ${i + 1} of ${total}`);
    assert(await h.vis('session-next').isDisabled(), `${opts.name}: Next must be disabled before answering`);
    const want = !opts.wrongAt(i);
    const q = await answer(page, h, content, want);
    if (opts.onEach) await opts.onEach(q, i);
    await h.waitVisible('explanation', 5000);
    const ex = await h.text('explanation');
    assert(new RegExp(want ? '^correct' : '^not quite', 'i').test(ex), `${opts.name} q${i + 1}: feedback should start with ${want ? 'Correct' : 'Not quite'}: ${ex.slice(0, 60)}`);
    assert(ex.includes(q.explanation.trim().slice(0, 40)), `${opts.name} q${i + 1}: explanation text missing`);
    assert(ex.includes(`Source: ${q.source}`), `${opts.name} q${i + 1}: source missing`);
    if (opts.afterReveal) await opts.afterReveal(q, i);
    results.push({ id: q.id, correct: want, prompt: q.prompt });
    const btn = await h.vis('session-next').innerText();
    assert(i === total - 1 ? /See results/.test(btn) : /Next question/.test(btn), `${opts.name}: next button label "${btn}"`);
    await h.vis('session-next').click();
  }
  await h.expectPath(/^\/result/);
  await h.waitVisible('result-screen');
  return { total, results };
}

// ---------- main flow ----------

async function mainFlow(browser, base, content) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  const h = makeHelpers(page, base, errors, 'main-');
  // The privacy policy link opens a new tab; answer it locally so the run needs no network.
  await context.route('https://getpasslane.app/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Privacy policy</title><h1>Privacy policy</h1>' }));
  const wrongIds = new Set();
  let answered = 0;
  let correct = 0;
  const tally = (results) => {
    for (const r of results) {
      answered += 1;
      if (r.correct) correct += 1; else wrongIds.add(r.id);
    }
  };

  step('Fresh profile opens onboarding');
  await page.goto(base + '/');
  await h.expectPath(/^\/onboarding/, 30000);
  await h.waitVisible('onboarding-screen');
  assert(await h.vis('onboarding-next').isDisabled(), 'Continue must be disabled until a class is picked');
  await h.shot('onboarding-class');
  await h.vis('class-A').click();
  assert((await h.vis('class-A').getAttribute('aria-checked')) === 'true', 'class A should be selected');
  await h.vis('onboarding-next').click();
  await h.waitVisible('endorsement-H');
  await h.vis('endorsement-H').click();
  assert((await h.vis('endorsement-H').getAttribute('aria-checked')) === 'true', 'H should be checked');
  await h.shot('onboarding-endorsements');
  await h.vis('onboarding-next').click();
  await h.waitVisible('date-1m');
  await h.vis('date-1m').click();
  await h.shot('onboarding-date');
  await h.vis('onboarding-next').click();
  await h.waitVisible('goal-10');
  await h.vis('goal-10').click();
  await h.shot('onboarding-goal');
  assert(/See my plan/.test(await h.vis('onboarding-next').innerText()), 'last onboarding step should say See my plan');
  await h.vis('onboarding-next').click();
  ok('onboarding quiz: class A, endorsement H, test in about 1 month, 10 a day');

  step('Demo: 3 questions with explanations');
  await h.expectPath(/^\/demo/);
  for (let i = 0; i < 3; i++) {
    await h.waitVisible('question-prompt');
    assert(await h.vis('demo-next').isDisabled(), 'demo Next disabled before answering');
    const want = i !== 1;
    await answer(page, h, content, want);
    await h.waitVisible('explanation');
    const ex = await h.text('explanation');
    assert(new RegExp(want ? '^correct' : '^not quite', 'i').test(ex), `demo q${i + 1} feedback: ${ex.slice(0, 40)}`);
    await h.shot(`demo-q${i + 1}`);
    await h.vis('demo-next').click();
  }
  await h.waitVisible('demo-continue');
  const plan = await h.text('demo-screen');
  assert(plan.includes('You got 2 of 3 warm-up questions right'), 'demo summary should count 2 of 3');
  assert(/General Knowledge \(free\)/.test(plan) && /Air Brakes \(Full Unlock or Pro\)/.test(plan) && /Combination Vehicles \(Full Unlock or Pro\)/.test(plan) && /Hazardous Materials \(Full Unlock or Pro\)/.test(plan),
    'plan should list GK (free) and Air Brakes, Combination, Hazmat (Full Unlock or Pro) for class A + H');
  assert(!/Plus/.test(plan), 'no Plus wording left');
  await assertNoAds(page, 'demo');
  await h.shot('demo-plan');
  await h.vis('demo-continue').click();
  ok('demo answered (2 right, 1 wrong), explanations shown, plan summary correct');

  step('Paywall after onboarding');
  await h.expectPath(/^\/paywall\?from=onboarding/);
  await assertPaywallHonest(page, h, 'onboarding paywall', null);
  await h.shot('paywall-onboarding');
  await assertPrivacyLinkOpens(context, page, h, 'paywall-privacy-policy', 'paywall-screen', 'onboarding paywall');
  ok(`paywall "Privacy policy" link opens ${PRIVACY_URL} in a new tab; the paywall stays`);
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  ok('closed paywall -> Today');
  assert((await h.text('study-cap-note')).includes('30 of 30 study questions left today'), 'Today shows the daily study allowance');
  await assertNoAds(page, 'Today (web)');
  assert((await h.text('streak-badge')).includes('0'), 'streak starts at 0');
  await h.shot('today-fresh');

  step('Free daily session: 10 questions, 3 wrong, explanation after each answer');
  await h.vis('start-daily').click();
  await h.expectPath(/^\/session\?mode=daily/);
  const daily = await runInstantSession(page, h, content, {
    name: 'daily', expectTotal: 10, wrongAt: (i) => i === 1 || i === 4 || i === 7,
    afterReveal: async (q, i) => {
      if (i !== 0) return;
      // Free user: AI explain is a Pro feature that opens the paywall; closing returns to the same question.
      await assertNoAds(page, 'during a question');
      await h.shot('session-daily-revealed');
      await h.vis('ai-explain').click();
      await h.expectPath(/^\/paywall\?from=aiExplain/);
      await assertPaywallHonest(page, h, 'AI explain paywall', 'pro');
      await h.vis('paywall-close').click();
      await h.waitVisible('explanation');
      assert((await h.vis('question-prompt').innerText()).trim() === q.prompt.trim(), 'returning from the paywall should keep the session question');
      ok('free AI explain -> paywall (only Pro) -> back to the same revealed question');
    },
  });
  tally(daily.results);
  for (const r of daily.results) assert(content.packs.get('cdl-general-knowledge').questions.some((q) => q.id === r.id), 'free daily session must only use General Knowledge');
  assert((await h.text('result-headline')) === '7 of 10 correct', `result headline: ${await h.text('result-headline')}`);
  ok('daily session scored 7 of 10; all questions from the free General Knowledge pack');
  await h.shot('result-daily');
  for (let i = 0; i < 3; i++) await h.waitVisible(`wrong-${i}`);
  assert(!(await h.isVisible('wrong-3')), 'exactly 3 missed questions listed');

  step('Share result');
  await h.vis('share-result').click();
  await h.waitVisible('share-note', 5000);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  const note = await h.text('share-note');
  assert(clip.includes('PassLane') && clip.includes('7/10') && clip.includes('play.google.com'), `share message should carry score, app name and link: "${clip}" (${note})`);
  ok(`share works on web: "${note}" / clipboard "${clip}"`);
  await h.shot('result-shared');
  await h.vis('result-done').click();

  step('Today after the session: streak 1, today progress 10');
  await h.waitVisible('today-screen');
  const badge = await h.text('streak-badge');
  assert(/\b1\b/.test(badge), `streak badge should show 1: "${badge}"`);
  let todayText = await h.text('today-screen');
  assert(/10 of 10 questions answered/.test(todayText), `today goal should show 10 of 10: ${todayText.slice(0, 300)}`);
  assert(todayText.includes('3 missed questions waiting'), 'Today should show 3 missed questions');
  assert((await h.text('study-cap-note')).includes('20 of 30 study questions left today'), 'daily session answers count toward the cap');
  await h.shot('today-after-daily');
  ok('streak 1, 10 of 10 answered today, 3 missed waiting');

  step('Reload: progress persisted');
  await page.reload();
  await h.waitVisible('today-screen', 30000);
  assert(!/onboarding/.test(page.url()), 'reload must not return to onboarding');
  assert(/\b1\b/.test(await h.text('streak-badge')), 'streak still 1 after reload');
  todayText = await h.text('today-screen');
  assert(/10 of 10 questions answered/.test(todayText), 'today progress persisted');
  ok('after reload: still onboarded, streak 1, 10 answered');

  step('Gating for a free user');
  await h.vis('start-review').click();
  await h.expectPath(/^\/paywall\?from=missedReview/);
  await assertPaywallHonest(page, h, 'missed-review paywall', 'unlock');
  await h.shot('paywall-missed-review', { fullPage: false });
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  ok('missed-question review -> paywall saying Full Unlock is enough');

  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  assert((await h.text('free-test-note')).includes('10 of 10 free practice tests left'), 'free test note should say 10 of 10 left');
  await assertNoAds(page, 'Practice (web)');
  await h.shot('practice-free');
  const gated = [
    ['exam-cdl-general-knowledge', /from=examSimulator/, 'exam simulator'],
    ['practice-cdl-air-brakes', /from=lockedPack/, 'practice test on a non-free pack (Air Brakes)'],
    ['exam-cdl-hazardous-materials', /from=lockedPack/, 'exam on a non-free pack (Hazmat)'],
    ['topic-cdl-combination-vehicles-coupling', /from=lockedPack/, 'topic in a non-free pack (Combination)'],
  ];
  for (const [id, re, what] of gated) {
    await h.vis(id).scrollIntoViewIfNeeded();
    await h.vis(id).click();
    await h.expectPath(new RegExp(`^/paywall\\?${re.source}`));
    await h.waitVisible('paywall-close');
    assert(/Full Unlock is enough/.test(await h.text('paywall-reason')), `${what}: paywall should say Full Unlock is enough`);
    await h.vis('paywall-close').click();
    await h.waitVisible('practice-screen');
    ok(`${what} -> paywall ("Full Unlock is enough")`);
  }
  // Topic sessions on the free pack are study mode, free within the daily cap.
  await h.vis('topic-cdl-general-knowledge-vehicle-inspection').scrollIntoViewIfNeeded();
  await h.vis('topic-cdl-general-knowledge-vehicle-inspection').click();
  await h.expectPath(/^\/session\?mode=topic&packId=cdl-general-knowledge/);
  await h.waitVisible('question-prompt');
  await h.vis('session-quit').click();
  await h.vis('quit-confirm-confirm').click();
  await h.waitVisible('practice-screen');
  ok('a General Knowledge topic session opens for a free user (quit before answering)');
  // Defence in depth: a deep link straight into a gated session redirects too.
  await page.goto(base + '/session?mode=exam&packId=cdl-general-knowledge');
  await h.expectPath(/^\/paywall\?from=examSimulator/, 30000);
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  await page.goto(base + '/session?mode=topic&packId=cdl-air-brakes&topicId=parts');
  await h.expectPath(/^\/paywall\?from=lockedPack/, 30000);
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  await page.goto(base + '/session?mode=review');
  await h.expectPath(/^\/paywall\?from=missedReview/, 30000);
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  ok('deep links into gated sessions redirect to the paywall');

  step('A free practice test: 50 General Knowledge questions, not counted toward the study cap');
  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  await h.vis('practice-cdl-general-knowledge').click();
  await h.expectPath(/^\/session\?mode=practice&packId=cdl-general-knowledge/);
  const gkPack = content.packs.get('cdl-general-knowledge');
  const practice = await runInstantSession(page, h, content, {
    name: 'practice', expectTotal: Math.min(gkPack.examQuestionCount, gkPack.questions.length), wrongAt: (i) => i % 10 === 3,
  });
  tally(practice.results);
  const pTotal = practice.total;
  const pCorrect = practice.results.filter((r) => r.correct).length;
  const pNeed = Math.ceil(gkPack.passMark * pTotal - 1e-9);
  assert((await h.text('result-headline')) === `${pCorrect} of ${pTotal} correct`, 'practice result headline');
  const pVerdict = await h.text('result-verdict');
  assert(pVerdict.toLowerCase().includes(pCorrect >= pNeed ? 'pass mark met' : 'below pass mark'), `practice verdict: ${pVerdict}`);
  assert((await h.text('result-detail')).includes(`You needed ${pNeed} of ${pTotal}`), `practice result should show the pass mark (${pNeed} of ${pTotal})`);
  await assertNoAds(page, 'result (web)');
  await h.shot('result-practice');
  ok(`practice test ${pCorrect}/${pTotal}, pass mark ${pNeed} of ${pTotal} shown, verdict "${pCorrect >= pNeed ? 'Pass mark met' : 'Below pass mark'}"`);
  await h.vis('result-done').click();
  await h.waitVisible('today-screen');
  assert((await h.text('study-cap-note')).includes('20 of 30 study questions left today'), 'a practice test does not count toward the study cap');
  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  assert((await h.text('free-test-note')).includes('9 of 10 free practice tests left'), 'one free test used');
  ok('practice answers did not touch the study cap; 9 of 10 free tests left');

  step('The 11th practice test is gated (state seeded with 10 tests used)');
  await patchProgressAndReload(page, h, { freePracticeTestsUsed: 10 });
  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  assert((await h.text('free-test-note')).includes('Free practice tests used (10 of 10)'), 'free test note should say all 10 used');
  await h.vis('practice-cdl-general-knowledge').click();
  await h.expectPath(/^\/paywall\?from=practiceTest/);
  await assertPaywallHonest(page, h, '11th-practice-test paywall', 'unlock');
  await h.shot('paywall-eleventh-practice');
  await h.vis('paywall-close').click();
  // let the close (router.back) finish first, so it cannot race the deep-link navigation below
  await h.waitVisible('practice-screen');
  await page.goto(base + '/session?mode=practice&packId=cdl-general-knowledge');
  await h.expectPath(/^\/paywall\?from=practiceTest/, 30000);
  await h.vis('paywall-close').click();
  await h.waitVisible('today-screen');
  ok('after 10 free tests, the tab and a deep link both open the paywall ("Full Unlock is enough")');

  step('Daily study cap reached mid-session (state seeded with 28 study answers today)');
  await patchProgressAndReload(page, h, { studyCount: { day: '__TODAY__', answered: 28 } });
  assert((await h.text('study-cap-note')).includes('2 of 30 study questions left today'), `Today shows 2 left: ${await h.text('study-cap-note')}`);
  await h.vis('start-daily').click();
  await h.expectPath(/^\/session\?mode=daily/);
  await h.waitVisible('question-prompt');
  const capRun = [];
  for (let i = 0; i < 2; i++) {
    await h.waitVisible('question-prompt');
    const q = await answer(page, h, content, true);
    await h.waitVisible('explanation');
    capRun.push({ id: q.id, correct: true });
    if (i === 0) {
      assert(/Next question/.test(await h.vis('session-next').innerText()), 'session continues while study questions are left');
      await h.vis('session-next').click();
    }
  }
  await h.waitVisible('cap-reached-note');
  assert(/daily limit/.test(await h.text('cap-reached-note')), 'in-session note explains the limit');
  assert(/See results/.test(await h.vis('session-next').innerText()), 'the session ends cleanly at the cap: "See results"');
  await h.shot('session-cap-reached');
  await h.vis('session-next').click();
  await h.expectPath(/^\/result/);
  await h.waitVisible('result-screen');
  tally(capRun);
  assert((await h.text('result-headline')) === '2 of 2 correct', `capped session result covers what was answered: ${await h.text('result-headline')}`);
  const capNotice = await h.text('cap-notice');
  assert(/Daily study limit reached/.test(capNotice) && /stopped after 2 questions/.test(capNotice), `cap notice: ${capNotice}`);
  assert(/reset at midnight, your local time \(in about/.test(await h.text('cap-reset')), 'cap notice says when it resets');
  assert(/PassLane Pro removes the daily limit/.test(await h.text('cap-remove')) && /Full Unlock does not remove it/.test(await h.text('cap-remove')), 'cap notice says what removes it');
  await h.shot('result-cap');
  ok(`cap hit mid-session: ended after 2 answers with a 2/2 result and an honest limit notice ("${await h.text('cap-reset')}")`);
  await h.vis('result-done').click();
  await h.waitVisible('today-screen');
  assert(/Daily limit reached: 30 of 30/.test(await h.text('study-cap-note')), 'Today shows the limit reached');
  await h.vis('start-daily').click();
  await h.expectPath(/^\/limit/);
  await h.waitVisible('limit-panel');
  const limitText = await h.text('limit-screen');
  assert(/You have answered 30 study questions today/.test(limitText), 'limit screen states the limit');
  assert(/Practice tests do not count toward this limit \(0 of 10 free tests left\)/.test(limitText), 'limit screen is honest about practice tests');
  assert(/reset at midnight, your local time/.test(await h.text('limit-reset')), 'limit screen states when it resets');
  assert(/PassLane Pro removes the daily limit/.test(await h.text('limit-remove')), 'limit screen states what removes it');
  assert(/stay reviewable/.test(await h.text('limit-keep')), 'limit screen says answers stay reviewable');
  assert(!/watch an ad|refill|buy more questions/i.test(limitText), 'no refills sold');
  await assertNoAds(page, 'limit screen');
  await h.shot('limit');
  ok('limit screen: what the limit is, when it resets, what removes it, progress kept');
  // deep links cannot bypass the cap
  await page.goto(base + '/session?mode=daily');
  await h.expectPath(/^\/limit/, 30000);
  await page.goto(base + '/session?mode=topic&packId=cdl-general-knowledge&topicId=vehicle-inspection');
  await h.expectPath(/^\/limit/, 30000);
  await h.waitVisible('limit-panel');
  ok('deep links to daily and topic sessions at the cap -> limit screen');

  step('Mock Full Unlock purchase: packs open, the cap stays');
  await h.vis('limit-pro').click();
  await h.expectPath(/^\/paywall\?from=dailyCap/);
  await assertPaywallHonest(page, h, 'daily-cap paywall', 'pro');
  await h.shot('paywall-daily-cap');
  await h.vis('paywall-buy-unlock').scrollIntoViewIfNeeded();
  await h.vis('paywall-buy-unlock').click();
  await h.expectPath(/^\/limit/);
  await h.waitVisible('limit-panel');
  assert(/Full Unlock, which you already have, keeps it/.test(await h.text('limit-remove')), 'after Full Unlock the limit screen still applies and says so');
  ok('Full Unlock bought (mock): the daily limit still applies');
  await h.vis('limit-back').click();
  await h.waitVisible('today-screen');
  assert(/Daily limit reached/.test(await h.text('study-cap-note')), 'Today still capped with Full Unlock');
  await h.vis('start-review').click();
  await h.expectPath(/^\/limit/);
  ok('missed review is study mode: capped for Full Unlock too');
  await h.vis('limit-back').click();
  await h.waitVisible('today-screen');
  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  assert(!(await h.isVisible('free-test-note')), 'Full Unlock user should not see the free test note');
  assert(!/Locked\. Included with Full Unlock/.test(await h.text('practice-screen')), 'no pack should be locked for Full Unlock');
  await h.shot('practice-unlock');
  ok('Full Unlock: every pack open, unlimited practice tests');

  step('Full Unlock: exam simulator (Air Brakes) with timer and no feedback until the end; not blocked by the cap');
  const abPack = content.packs.get('cdl-air-brakes');
  await h.vis('exam-cdl-air-brakes').click();
  await h.expectPath(/^\/session\?mode=exam&packId=cdl-air-brakes/);
  await h.waitVisible('exam-timer');
  const eTotal = Math.min(abPack.examQuestionCount, abPack.questions.length);
  const t0 = await h.text('exam-timer');
  assert(/^\d+:\d\d$/.test(t0), `timer format ${t0}`);
  const toSec = (t) => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
  assert(toSec(t0) <= eTotal * 72 && toSec(t0) >= eTotal * 72 - 5, `timer should start near ${eTotal * 72}s: ${t0}`);
  await page.waitForTimeout(2200);
  const t1 = await h.text('exam-timer');
  assert(toSec(t1) < toSec(t0), `timer should count down (${t0} -> ${t1})`);
  ok(`timer counts down (${t0} -> ${t1})`);
  const examResults = [];
  for (let i = 0; i < eTotal; i++) {
    await h.waitVisible('question-prompt');
    assert(await page.locator(`[aria-label="Question ${i + 1} of ${eTotal}"]:visible`).count() === 1, `exam counter q${i + 1}`);
    const want = i % 3 !== 0;
    const q = await answer(page, h, content, want);
    await page.waitForTimeout(30);
    assert(!(await h.isVisible('explanation')), `exam q${i + 1}: no explanation before the end`);
    const body = await h.text('session-screen');
    assert(!/Your answer · correct|Correct answer|Not quite/.test(body), `exam q${i + 1}: no right/wrong feedback before the end`);
    if (i === 0) await h.shot('session-exam');
    examResults.push({ id: q.id, correct: want, prompt: q.prompt });
    const btn = await h.vis('session-next').innerText();
    assert(i === eTotal - 1 ? /Finish exam/.test(btn) : /Next question/.test(btn), `exam next label "${btn}"`);
    await h.vis('session-next').click();
  }
  await h.expectPath(/^\/result/);
  await h.waitVisible('result-screen');
  tally(examResults);
  const eCorrect = examResults.filter((r) => r.correct).length;
  const eNeed = Math.ceil(abPack.passMark * eTotal - 1e-9);
  assert((await h.text('result-headline')) === `${eCorrect} of ${eTotal} correct`, 'exam headline');
  const eVerdict = await h.text('result-verdict');
  assert(eVerdict.toLowerCase().includes(eCorrect >= eNeed ? 'pass mark met' : 'below pass mark'), `exam verdict: ${eVerdict}`);
  assert((await h.text('result-detail')).includes(`You needed ${eNeed} of ${eTotal}`), 'exam result should show the pass mark');
  assert(!(await h.isVisible('cap-notice')), 'an exam result carries no cap notice');
  await assertNoAds(page, 'exam result (web)');
  await h.shot('result-exam');
  ok(`exam ${eCorrect}/${eTotal} -> "${eCorrect >= eNeed ? 'Pass mark met' : 'Below pass mark'}" against ${eNeed} of ${eTotal}`);
  await h.vis('result-done').click();
  await h.waitVisible('today-screen');

  step('Full Unlock: AI explain is still Pro-only; settings offer the upgrade to Pro');
  await h.vis('tab-settings').click();
  await h.waitVisible('settings-screen');
  assert((await h.text('plan-name')) === 'Full Unlock', `settings plan name: ${await h.text('plan-name')}`);
  assert(/Upgrade to PassLane Pro/.test(await h.vis('settings-upgrade').innerText()), 'unlock -> Pro upgrade path in Settings');
  assert(/not credited toward it/.test(await h.text('plan-detail')), 'settings is honest that the unlock price is not credited toward Pro');
  assert(await h.isVisible('privacy-choices'), 'Settings has a "Privacy choices" entry for a tier with ads');
  assert(/not shown in this build/.test(await h.text('privacy-card')), 'privacy card explains there are no ads on web');
  await assertPrivacyLink(h, 'settings-privacy-policy', 'Settings (Full Unlock)');
  await assertSupportId(page, h, 'Settings (Full Unlock)');
  await h.shot('settings-unlock');
  await h.vis('settings-upgrade').click();
  await h.expectPath(/^\/paywall\?from=settings/);
  await h.waitVisible('paywall-unlock-owned');
  assert(/Upgrade to PassLane Pro/.test(await h.text('paywall-title')), 'paywall title for an unlock user');
  assert(!(await h.isVisible('paywall-buy-unlock')), 'Full Unlock cannot be bought twice');
  assert(/not credited toward it/.test(await h.text('paywall-unlock-owned')), 'paywall is honest about no credit toward Pro');
  await h.shot('paywall-unlock-owner');
  await h.vis('paywall-close').click();
  await h.waitVisible('settings-screen');
  ok('Settings: tier "Full Unlock", upgrade path to Pro, privacy choices entry, no credit implied, privacy policy link, Support ID mock-user copied');

  step('Mock Pro purchase removes the daily cap');
  await h.vis('tab-today').click();
  await h.waitVisible('today-screen');
  await h.vis('start-daily').click();
  await h.expectPath(/^\/limit/);
  await h.vis('limit-pro').click();
  await h.expectPath(/^\/paywall\?from=dailyCap/);
  await h.waitVisible('paywall-cta');
  await h.vis('paywall-cta').click();
  await h.expectPath(/^\/limit/);
  await h.waitVisible('limit-open');
  assert(/no daily study limit/.test(await h.text('limit-open')), 'limit screen after Pro says there is no limit');
  await h.vis('limit-back').click();
  await h.waitVisible('today-screen');
  assert(!(await h.isVisible('study-cap-note')), 'Pro sees no cap note');
  assert(/Start today's session/.test(await h.vis('start-daily').innerText()), 'daily session open again for Pro');
  await h.shot('today-pro');
  ok('Pro bought (mock): no cap, the daily session opens again');

  step('Pro: missed-question review shows the questions answered wrong earlier');
  const expectedMissed = wrongIds.size;
  todayText = await h.text('today-screen');
  assert(todayText.includes(`${expectedMissed} missed questions waiting`), `Today should show ${expectedMissed} missed questions`);
  await h.vis('start-review').click();
  await h.expectPath(/^\/session\?mode=review/);
  const reviewSeen = [];
  const review = await runInstantSession(page, h, content, {
    name: 'review', expectTotal: Math.min(20, expectedMissed), wrongAt: () => false,
    onEach: async (q) => { reviewSeen.push(q.id); },
    afterReveal: async (q, i) => {
      assert(wrongIds.has(q.id), `review question ${q.id} was not answered wrong earlier`);
      if (i !== 0) return;
      await h.waitVisible('ai-explain');
      assert(await h.vis('ai-explain').isDisabled(), 'AI explain should be disabled without a proxy');
      const msg = await h.text('ai-explain-message');
      assert(/not available in this build/.test(msg), `AI explain unavailable copy: ${msg}`);
      await h.shot('session-review-ai-unavailable');
      ok(`"Explain this differently" without a proxy: "${msg}"`);
    },
  });
  tally(review.results);
  assert(new Set(reviewSeen).size === review.total, 'review questions are distinct');
  assert(!(await h.isVisible('cap-notice')), 'Pro never sees the cap notice');
  ok(`review had ${review.total} questions, all from the ${expectedMissed} answered wrong before; past 30 study answers with no cap`);
  await h.shot('result-review');
  await h.vis('result-done').click();
  await h.waitVisible('today-screen');

  step('Progress tab numbers match what was answered');
  await h.vis('tab-progress').click();
  await h.waitVisible('progress-screen');
  const expectStat = async (name, value) => {
    const n = await h.label(`${name}: ${value}`).count();
    const all = await page.locator('[aria-label*=": "]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    assert(n === 1, `Progress "${name}" should be ${value}; labels: ${all.join(' | ')}`);
  };
  await expectStat('Answered', answered);
  await expectStat('Accuracy', `${Math.round((correct / answered) * 100)}%`);
  await expectStat('Sessions', 5);
  await expectStat('Active days', 1);
  await expectStat('Tests passed', `${(pCorrect >= pNeed ? 1 : 0) + (eCorrect >= eNeed ? 1 : 0)}/2`);
  await h.shot('progress');
  ok(`progress: ${answered} answered, ${Math.round((correct / answered) * 100)}% accuracy, 5 sessions, 1 active day, tests passed shown`);

  step('Settings: Pro plan shown; reminder off by default; web reports unsupported in words');
  await h.vis('tab-settings').click();
  await h.waitVisible('settings-screen');
  assert((await h.text('plan-name')) === 'PassLane Pro', 'settings shows the Pro tier');
  assert(!(await h.isVisible('settings-upgrade')) && !(await h.isVisible('privacy-card')), 'no upgrade or ad privacy card for Pro on web');
  await assertPrivacyLink(h, 'settings-privacy-policy', 'Settings (Pro)');
  assert((await h.text('settings-support-id')).includes(MOCK_APP_USER_ID), 'Settings (Pro) shows the Support ID');
  await assertPrivacyLinkOpens(context, page, h, 'settings-privacy-policy', 'settings-screen', 'Settings (Pro)');
  ok(`Settings "Privacy policy" link opens ${PRIVACY_URL}; Support ID shown for Pro`);
  const toggle = page.locator('[data-testid="reminder-toggle"]:visible [role="switch"], [data-testid="reminder-toggle"]:visible input, [data-testid="reminder-toggle"][role="switch"]:visible').first();
  const checkedBefore = await toggle.evaluate((el) => (el.checked !== undefined ? el.checked : el.getAttribute('aria-checked') === 'true'));
  assert(checkedBefore === false, 'reminder must be off by default');
  await h.shot('settings');
  await h.vis('reminder-toggle').click();
  await h.waitVisible('reminder-note', 5000);
  const rn = await h.text('reminder-note');
  assert(/not supported/.test(rn), `reminder note should say unsupported: ${rn}`);
  const checkedAfter = await toggle.evaluate((el) => (el.checked !== undefined ? el.checked : el.getAttribute('aria-checked') === 'true'));
  assert(checkedAfter === false, 'reminder must stay off when unsupported');
  const st = await h.text('settings-screen');
  assert(!/guarantee(?!s? that)/i.test(st.replace('does not guarantee', '')), 'settings must not make guarantee claims');
  assert(!/\bPlus\b/.test(st), 'no Plus wording left in Settings');
  await h.shot('settings-reminder-unsupported');
  ok(`reminder toggle on web: "${rn}"`);

  step('Tabs all render without errors');
  await h.vis('tab-today').click();
  await h.waitVisible('today-screen');
  await h.shot('today-pro-end');
  h.checkErrors('end of main flow');
  await context.close();
  return { answered, correct, missed: wrongIds.size };
}

// ---------- free practice test cannot be retaken by quitting or reloading ----------

async function quitFlow(browser, base, content) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  const h = makeHelpers(page, base, errors, 'main-quit-');
  const seed = {
    schemaVersion: 1, installId: 'install-e2e-quit', onboarded: true, paywallSeen: true,
    profile: { licenceClass: 'C', endorsements: [], testDate: null, dailyGoal: 5 },
    cards: {}, streak: { current: 0, longest: 0, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [] },
    dayLog: {}, tests: [], freePracticeTestsUsed: 9, reminder: { enabled: false, hour: 19, minute: 0 },
  };
  await context.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, [PROGRESS_KEY, JSON.stringify(seed)]);

  step('The 10th free practice test is spent on its first answer (quit and deep link cannot retake it)');
  await page.goto(base + '/session?mode=practice&packId=cdl-general-knowledge');
  await h.waitVisible('question-prompt', 30000);
  await answer(page, h, content, true);
  await h.vis('session-quit').click();
  await h.waitVisible('quit-confirm');
  assert(/counts as one of your 10 free practice tests/.test(await h.text('quit-confirm')), 'quit panel should say the free test is spent');
  await h.shot('quit-free-practice');
  await h.vis('quit-confirm-confirm').click();
  await h.waitVisible('today-screen');
  ok('quit after one answer: panel explains the free test is used');
  await page.goto(base + '/session?mode=practice&packId=cdl-general-knowledge');
  await h.expectPath(/^\/paywall\?from=practiceTest/);
  ok('deep link to an 11th practice test after quitting the 10th -> paywall');
  await h.vis('paywall-close').click();
  await h.vis('tab-practice').click();
  await h.waitVisible('practice-screen');
  assert((await h.text('free-test-note')).includes('Free practice tests used (10 of 10)'), 'free test note should say used after quitting');
  ok('Practice tab shows the free test as used');
  h.checkErrors('end of quit flow');
  await context.close();
}

// ---------- optional: AI explain against a stubbed proxy ----------

async function proxyFlow(browser, base, content) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // The browser logs every non-2xx response; the stubbed 429 below is deliberate.
    const from = (m.location() && m.location().url) || '';
    if (/^Failed to load resource/.test(m.text()) && from.startsWith(PROXY_ORIGIN)) return;
    errors.push(`console.error: ${m.text()}`);
  });
  const h = makeHelpers(page, base, errors, 'proxy-');

  const seed = {
    schemaVersion: 1, installId: 'install-e2e', onboarded: true, paywallSeen: true,
    profile: { licenceClass: 'C', endorsements: [], testDate: null, dailyGoal: 5 },
    cards: {}, streak: { current: 0, longest: 0, lastActiveDay: null, lastFreezeWeek: null, frozenDays: [] },
    dayLog: {}, tests: [], freePracticeTestsUsed: 0, reminder: { enabled: false, hour: 19, minute: 0 },
  };
  await context.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    window.__opened = [];
    window.open = (url) => { window.__opened.push(String(url)); return null; };
  }, [PROGRESS_KEY, JSON.stringify(seed)]);

  const calls = [];
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  await context.route(`${PROXY_ORIGIN}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(req.postData() || '{}');
    calls.push({ url: req.url(), auth: req.headers().authorization, body });
    if (calls.length === 1) {
      return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ explanation: `Stub AI explanation for ${body.questionId}.`, remainingToday: 4 }) });
    }
    return route.fulfill({ status: 429, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ error: 'quota' }) });
  });

  step('Proxy build: buy Full Unlock from Settings; AI explain stays Pro-only; buy Pro from its paywall');
  await page.goto(base + '/');
  await h.waitVisible('today-screen', 30000);
  await h.vis('tab-settings').click();
  await h.waitVisible('settings-upgrade');
  await h.vis('settings-upgrade').click();
  await h.expectPath(/^\/paywall\?from=settings/);
  await h.vis('paywall-buy-unlock').click();
  await h.waitVisible('settings-screen');
  await h.vis('tab-today').click();
  await h.vis('start-daily').click();
  await h.waitVisible('question-prompt');
  await answer(page, h, content, true);
  await h.waitVisible('ai-explain');
  assert(/Pro feature/.test(await h.vis('ai-explain').getAttribute('aria-label')), 'AI explain is a Pro feature for a Full Unlock user');
  await h.vis('ai-explain').click();
  await h.expectPath(/^\/paywall\?from=aiExplain/);
  assert(calls.length === 0, 'a Full Unlock user never calls the proxy');
  await h.vis('paywall-cta').click();
  await h.waitVisible('ai-explain');
  ok('Full Unlock: AI explain opens the paywall, no proxy call; Pro bought from that paywall (mock)');
  await h.vis('session-quit').click();
  await h.vis('quit-confirm-confirm').click();
  await h.waitVisible('today-screen');

  step('Proxy build: "Explain this differently" shows the AI text, labelled, with a report link');
  await h.vis('tab-today').click();
  await h.waitVisible('start-daily');
  await h.vis('start-daily').click();
  await h.waitVisible('question-prompt');
  const q = await answer(page, h, content, false);
  await h.waitVisible('ai-explain');
  await h.vis('ai-explain').click();
  await h.waitVisible('ai-explain-result', 10000);
  const res = await h.text('ai-explain-result');
  assert(res.includes(`Stub AI explanation for ${q.id}.`) && /ai-generated/i.test(res) && res.includes('4 left today'), `AI result: ${res}`);
  assert(calls.length === 1 && calls[0].url === `${PROXY_ORIGIN}/v1/explain`, 'one POST to /v1/explain');
  assert(calls[0].auth === 'Bearer mock-user', `Authorization header: ${calls[0].auth}`);
  assert(calls[0].body.questionId === q.id && calls[0].body.chosenIndex === (q.answerIndex + 1) % q.choices.length && calls[0].body.installId === 'install-e2e',
    `request body per SPEC: ${JSON.stringify(calls[0].body)}`);
  assert(Object.keys(calls[0].body).sort().join(',') === 'chosenIndex,installId,questionId', 'client sends no free-form prompt text');
  await h.shot('session-ai-explain-result');
  await h.vis('ai-explain-report').click();
  const opened = await page.evaluate(() => window.__opened);
  assert(opened.length === 1 && opened[0].startsWith(`mailto:${SUPPORT_EMAIL}?`), `report should open a mailto to support: ${opened}`);
  const decoded = decodeURIComponent(opened[0]);
  assert(decoded.includes(`Question: ${q.id}`) && decoded.includes(`Stub AI explanation for ${q.id}.`), 'report mail is prefilled with question and AI text');
  ok(`AI explanation shown with "AI-generated" label; "Report this explanation" opens ${opened[0].slice(0, 60)}...`);

  step('Proxy build: quota reached shows calm copy');
  await h.vis('session-next').click();
  await answer(page, h, content, true);
  await h.vis('ai-explain').click();
  await h.waitVisible('ai-explain-message', 10000);
  const qm = await h.text('ai-explain-message');
  assert(/reset tomorrow/.test(qm), `quota copy: ${qm}`);
  assert(!(await h.isVisible('ai-explain-report')), 'no report link when there is no AI text');
  await h.shot('session-ai-explain-quota');
  ok(`429 -> "${qm}"`);
  h.checkErrors('end of proxy flow');
  await context.close();
}

(async () => {
  const content = loadQuestions();
  fs.mkdirSync(ART, { recursive: true });
  const prefixes = [process.env.E2E_ONLY_PROXY === '1' ? null : 'main-', process.env.E2E_PROXY_DIST ? 'proxy-' : null].filter(Boolean);
  for (const f of fs.readdirSync(ART)) if (f.endsWith('.png') && prefixes.some((p) => f.startsWith(p))) fs.unlinkSync(path.join(ART, f));
  console.log(`[e2e] content: ${content.source} (${content.files.join(', ')})`);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: process.env.E2E_HEADED !== '1' });
  const servers = [];
  let exitCode = 0;
  try {
    if (process.env.E2E_ONLY_PROXY !== '1') {
      const main = await startServer(process.env.E2E_DIST || path.join(APP, 'dist'));
      servers.push(main.server);
      console.log(`[e2e] serving ${process.env.E2E_DIST || 'dist'} at ${main.url}`);
      const r = await mainFlow(browser, main.url, content);
      console.log(`[e2e] main flow totals: ${r.answered} answered, ${r.correct} correct, ${r.missed} distinct missed`);
      await quitFlow(browser, main.url, content);
    }
    if (process.env.E2E_PROXY_DIST) {
      const px = await startServer(process.env.E2E_PROXY_DIST);
      servers.push(px.server);
      console.log(`[e2e] serving ${process.env.E2E_PROXY_DIST} at ${px.url}`);
      await proxyFlow(browser, px.url, content);
    }
    console.log(`\n[e2e] PASS: ${passed.length} checks passed. Screenshots in ${path.relative(APP, ART)}/`);
  } catch (e) {
    exitCode = 1;
    console.error(`\n[e2e] FAIL at step ${stepNo}: ${e instanceof AssertionError ? e.message : (e && e.stack) || e}`);
  } finally {
    await browser.close().catch(() => undefined);
    for (const s of servers) s.close();
  }
  process.exit(exitCode);
})();
