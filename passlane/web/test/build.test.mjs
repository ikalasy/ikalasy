import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readAll, decode, attr, jsonLdBlocks, fileForPath, exists } from './helpers.mjs';
import { pickSample, PLAY_URL } from '../lib/site.mjs';

const run = promisify(execFile);
const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = join(WEB, 'test', 'fixtures', 'packs');
const POLICY = join(WEB, 'test', 'fixtures', 'policy', 'policy.md');
const POLICY_CLEAN = join(WEB, 'test', 'fixtures', 'policy', 'policy-clean.md');
const REAL_PACKS = join(WEB, '..', 'content', 'packs');
const BASE = 'https://example.test';

let out;
let files;
let fixtures;
let buildStderr;

async function loadFixture(id) {
  return JSON.parse(await readFile(join(FIXTURES, `${id}.json`), 'utf8'));
}

before(async () => {
  out = await mkdtemp(join(tmpdir(), 'passlane-web-'));
  ({ stderr: buildStderr } = await run(process.execPath, [join(WEB, 'build.mjs'), '--packs', FIXTURES, '--out', out, '--base-url', `${BASE}/`, '--policy', POLICY]));
  files = await readAll(out);
  fixtures = {
    free: await loadFixture('fx-general'),
    air: await loadFixture('fx-air'),
    tank: await loadFixture('fx-tank'),
  };
});

after(async () => {
  if (out) await rm(out, { recursive: true, force: true });
});

const htmlPages = () => [...files.keys()].filter((f) => f.endsWith('.html'));
const indexedPages = () => htmlPages().filter((f) => f !== '404.html');

test('writes the expected files', () => {
  const expected = [
    'index.html',
    '404.html',
    'robots.txt',
    'sitemap.xml',
    'assets/site.css',
    'assets/practice.js',
    'practice/fx-inspection/index.html',
    'practice/fx-night-driving/index.html',
    'packs/fx-general/index.html',
    'packs/fx-air/index.html',
    'packs/fx-tank/index.html',
    'privacy/index.html',
  ];
  for (const f of expected) assert.ok(files.has(f), `missing ${f}`);
  assert.equal(htmlPages().length, 8, `unexpected page set: ${htmlPages().join(', ')}`);
});

test('every page has title, meta description, canonical, one h1, lang and social tags', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const f of htmlPages()) {
    const html = files.get(f);
    const title = attr(html, /<title>([^<]+)<\/title>/);
    const desc = attr(html, /<meta name="description" content="([^"]+)">/);
    assert.ok(title, `${f}: title`);
    assert.ok(title.length <= 60, `${f}: title too long (${title.length}): ${title}`);
    assert.ok(desc, `${f}: description`);
    assert.ok(desc.length <= 155, `${f}: description too long (${desc.length})`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${f}: exactly one h1`);
    assert.match(html, /<html lang="en">/, `${f}: lang`);
    assert.match(html, /<main id="main"/, `${f}: main landmark`);
    assert.match(html, /<header class="site-header">/, `${f}: header`);
    assert.match(html, /<footer class="site-footer">/, `${f}: footer`);
    assert.match(html, /<meta property="og:title"/, `${f}: og:title`);
    assert.match(html, /<meta name="twitter:card"/, `${f}: twitter card`);
    if (f !== '404.html') {
      const canonical = attr(html, /<link rel="canonical" href="([^"]+)">/);
      assert.ok(canonical && canonical.startsWith(`${BASE}/`), `${f}: canonical ${canonical}`);
      assert.ok(!titles.has(title), `${f}: duplicate title`);
      assert.ok(!descriptions.has(desc), `${f}: duplicate description`);
      titles.add(title);
      descriptions.add(desc);
    } else {
      assert.match(html, /<meta name="robots" content="noindex">/);
    }
  }
});

test('practice pages contain every question of their topic with choices, answer, explanation and source', () => {
  for (const topic of fixtures.free.topics) {
    const html = files.get(`practice/${topic.id}/index.html`);
    const text = decode(html);
    const qs = fixtures.free.questions.filter((q) => q.topicId === topic.id);
    assert.ok(qs.length > 0);
    assert.equal((html.match(/<li class="q" /g) || []).length, qs.length, `${topic.id}: question count`);
    for (const q of qs) {
      assert.ok(text.includes(q.prompt), `${topic.id}: prompt ${q.id}`);
      for (const c of q.choices) assert.ok(text.includes(c), `${topic.id}: choice "${c}"`);
      assert.ok(text.includes(q.explanation), `${topic.id}: explanation ${q.id}`);
      assert.ok(text.includes(`Source: ${q.source}`), `${topic.id}: source ${q.id}`);
      assert.ok(html.includes(`data-answer="${q.answerIndex}"`));
    }
    // progressive enhancement: answers are in the served HTML inside <details>, live region present
    assert.match(html, /<details class="answer">/);
    assert.match(html, /aria-live="polite"/);
    assert.match(html, /<script src="\/assets\/practice.js" defer><\/script>/);
  }
});

test('HTML special characters in content are escaped', () => {
  const html = files.get('practice/fx-inspection/index.html');
  assert.ok(!html.includes('<b>escaped</b>'), 'raw markup from content must not be emitted');
  assert.ok(html.includes('&lt;b&gt;escaped&lt;/b&gt;'));
});

test('paid packs publish only the deterministic sample (max 3), nothing else anywhere in dist', () => {
  for (const pack of [fixtures.air, fixtures.tank]) {
    const sample = pickSample(pack);
    assert.ok(sample.length <= 3);
    const sampleIds = new Set(sample.map((q) => q.id));
    const page = decode(files.get(`packs/${pack.packId}/index.html`));
    for (const q of sample) assert.ok(page.includes(q.prompt), `${pack.packId}: sample ${q.id} shown`);
    const hidden = pack.questions.filter((q) => !sampleIds.has(q.id));
    assert.ok(hidden.length >= 2, 'fixture must have questions outside the sample');
    for (const q of hidden) {
      const needles = [q.prompt, q.explanation, ...q.choices];
      for (const [name, body] of files) {
        const plain = decode(body);
        for (const n of needles) assert.ok(!plain.includes(n), `${name} leaks paid content "${n}" from ${q.id}`);
      }
    }
  }
  // Every PAIDSECRET marker in the fixtures is outside the sample; grep all output for it.
  for (const [name, body] of files) assert.ok(!body.includes('PAIDSECRET'), `${name} contains a non-sample paid question`);
});

test('sample selection is deterministic: first question of the first three topics, topped up in file order', () => {
  assert.deepEqual(pickSample(fixtures.air).map((q) => q.id), ['fx-a-1', 'fx-a-3', 'fx-a-4']);
  assert.deepEqual(pickSample(fixtures.tank).map((q) => q.id), ['fx-t-1', 'fx-t-3', 'fx-t-4']);
});

test('sitemap lists every indexable page with absolute URLs; robots.txt references it', () => {
  const sitemap = files.get('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, indexedPages().length);
  for (const loc of locs) {
    assert.ok(loc.startsWith(`${BASE}/`), loc);
    assert.ok(files.has(fileForPath(loc.slice(BASE.length))), `sitemap entry has no file: ${loc}`);
  }
  for (const f of indexedPages()) {
    const canonical = attr(files.get(f), /<link rel="canonical" href="([^"]+)">/);
    assert.ok(locs.includes(canonical), `${f} missing from sitemap`);
  }
  const robots = files.get('robots.txt');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.ok(robots.includes(`Sitemap: ${BASE}/sitemap.xml`));
});

test('every internal link and asset resolves to a built file; fragment targets exist', async () => {
  for (const f of htmlPages()) {
    const html = files.get(f);
    const refs = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => decode(m[1]));
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      const target = fileForPath(ref);
      assert.ok(await exists(join(out, target)), `${f}: broken link ${ref}`);
      const frag = ref.split('#')[1];
      if (frag) assert.ok(files.get(target).includes(`id="${frag}"`), `${f}: missing anchor ${ref}`);
    }
  }
});

test('no external requests: no remote stylesheets, scripts, images or fonts', () => {
  for (const f of htmlPages()) {
    const html = files.get(f);
    assert.ok(!/<(script|img|iframe)[^>]+src="https?:/i.test(html), `${f}: external src`);
    assert.ok(!/<link[^>]+rel="(stylesheet|preload|preconnect|dns-prefetch)"[^>]+href="https?:/i.test(html), `${f}: external link`);
    assert.ok(Buffer.byteLength(html) < 100_000, `${f}: over 100 KB`);
  }
  assert.ok(!/url\(\s*['"]?https?:/i.test(files.get('assets/site.css')));
  assert.ok(!/@import/.test(files.get('assets/site.css')));
  assert.ok(!/fetch\(|XMLHttpRequest/.test(files.get('assets/practice.js')));
});

test('every page links to the Play listing with campaign parameters', () => {
  for (const f of htmlPages()) {
    const html = decode(files.get(f));
    assert.ok(html.includes(PLAY_URL), `${f}: Play URL`);
    assert.match(html, /details\?id=com\.passlane\.app&referrer=utm_source%3Dweb%26utm_medium%3D[a-z]+/, `${f}: campaign params`);
    assert.ok(html.includes('Get PassLane on Google Play'), `${f}: CTA text`);
  }
});

test('copy rules: no guarantee or "official" claims, no ratings; disclaimer on every page', () => {
  for (const [name, body] of files) {
    assert.ok(!/guarantee/i.test(body), `${name}: "guarantee"`);
    assert.ok(!/\bofficial\b/i.test(body), `${name}: "official"`);
    assert.ok(!/aggregateRating|reviewCount/i.test(body), `${name}: ratings markup`);
  }
  for (const f of htmlPages()) {
    const html = decode(files.get(f));
    assert.ok(html.includes('not affiliated with'), `${f}: disclaimer`);
    assert.ok(/DMV/.test(html) && /FMCSA/.test(html) && /AAMVA/.test(html), `${f}: disclaimer names`);
    assert.ok(html.includes('not the actual exam questions'), `${f}: exam disclaimer`);
  }
});

test('landing page: links to every practice test and pack, honest pricing, structured data', () => {
  const html = decode(files.get('index.html'));
  for (const t of fixtures.free.topics) assert.ok(html.includes(`href="/practice/${t.id}/"`), `landing links ${t.id}`);
  for (const p of ['fx-general', 'fx-air', 'fx-tank']) assert.ok(html.includes(`href="/packs/${p}/"`), `landing links ${p}`);
  for (const s of [
    '$39.99', '$7.99', '7-day free trial', 'cancel anytime in Google Play', 'spaced repetition', 'readiness score', 'Exam simulator', 'explain this differently',
    // three tiers (SPEC.md "Monetisation")
    'Full Unlock', 'PassLane Pro', '$4.99 one-time purchase', 'not a subscription', '30 study questions a day', '10 practice tests in total',
    'with ads in the app', 'study limit and ads still apply', 'No daily study limit', 'No ads',
  ]) {
    assert.ok(html.toLowerCase().includes(s.toLowerCase()), `landing mentions ${s}`);
  }
  const types = jsonLdBlocks(files.get('index.html')).map((b) => JSON.parse(b)['@type']);
  assert.deepEqual(types.sort(), ['SoftwareApplication', 'WebSite']);
  const app = jsonLdBlocks(files.get('index.html')).map((b) => JSON.parse(b)).find((d) => d['@type'] === 'SoftwareApplication');
  assert.equal(app.operatingSystem, 'Android');
  assert.deepEqual(app.offers.map((o) => o.price).sort(), ['0', '39.99', '4.99', '7.99']);
  assert.match(app.offers.find((o) => o.price === '4.99').description, /one-time purchase, not a subscription/i);
});

test('no page uses the retired "PassLane Plus" tier name', () => {
  for (const f of htmlPages()) assert.ok(!/PassLane Plus|tab-plus|plan-plus/.test(decode(files.get(f))), `${f}: old tier name`);
});

test('pack pages describe the tiers truthfully', () => {
  const free = decode(files.get('packs/fx-general/index.html'));
  assert.ok(free.includes('free in the app, with ads') && free.includes('30 study questions a day') && free.includes('10 practice tests in total'));
  const air = decode(files.get('packs/fx-air/index.html'));
  for (const s of ['Full Unlock', 'one-time purchase, not a subscription', 'daily study limit and ads still apply', 'PassLane Pro adds no ads']) {
    assert.ok(air.includes(s), `paid pack page mentions ${s}`);
  }
});

test('JSON-LD blocks parse; inner pages carry BreadcrumbList; practice pages a truthful Quiz', () => {
  for (const f of htmlPages()) {
    const blocks = jsonLdBlocks(files.get(f));
    const parsed = blocks.map((b) => JSON.parse(b));
    for (const d of parsed) assert.equal(d['@context'], 'https://schema.org');
    if (f.startsWith('practice/') || f.startsWith('packs/')) {
      const crumbs = parsed.find((d) => d['@type'] === 'BreadcrumbList');
      assert.ok(crumbs, `${f}: BreadcrumbList`);
      for (const item of crumbs.itemListElement) assert.ok(item.item.startsWith(`${BASE}/`));
    }
    if (f.startsWith('practice/')) {
      const quiz = parsed.find((d) => d['@type'] === 'Quiz');
      const topicId = f.split('/')[1];
      const qs = fixtures.free.questions.filter((q) => q.topicId === topicId);
      assert.equal(quiz.hasPart.length, qs.length);
      quiz.hasPart.forEach((part, i) => {
        assert.equal(part.text, qs[i].prompt);
        assert.equal(part.acceptedAnswer.text, qs[i].choices[qs[i].answerIndex]);
      });
    } else {
      assert.ok(!parsed.some((d) => d['@type'] === 'Quiz'), `${f}: Quiz only on practice pages`);
    }
  }
});

test('pack pages show topics, question counts, exam length and pass mark', () => {
  const free = decode(files.get('packs/fx-general/index.html'));
  for (const t of fixtures.free.topics) assert.ok(free.includes(`href="/practice/${t.id}/"`));
  const air = decode(files.get('packs/fx-air/index.html'));
  for (const t of fixtures.air.topics) assert.ok(air.includes(t.title));
  assert.ok(air.includes('25 questions'), 'exam length');
  assert.ok(air.includes('80%'), 'pass mark');
  assert.ok(air.includes('<dd>6</dd>'), 'question count');
});

test('builds the real content packs', async () => {
  const realOut = await mkdtemp(join(tmpdir(), 'passlane-web-real-'));
  try {
    const { stdout } = await run(process.execPath, [join(WEB, 'build.mjs'), '--packs', REAL_PACKS, '--out', realOut]);
    assert.match(stdout, /Built \d+ pages/);
    const index = JSON.parse(await readFile(join(REAL_PACKS, 'index.json'), 'utf8'));
    const real = await readAll(realOut);
    for (const p of index) assert.ok(real.has(`packs/${p.packId}/index.html`), `real pack page ${p.packId}`);
    assert.ok(real.has('index.html') && real.has('sitemap.xml'));
    for (const [name, body] of real) {
      if (!name.endsWith('.html')) continue;
      for (const b of jsonLdBlocks(body)) JSON.parse(b);
      assert.ok(Buffer.byteLength(body) < 100_000, `${name}: over 100 KB`);
      assert.ok(!/guarantee|\bofficial\b/i.test(body), `${name}: banned phrase`);
    }
    // No paid question outside the sample in the real output either.
    for (const entry of index.filter((p) => !p.free)) {
      const pack = JSON.parse(await readFile(join(REAL_PACKS, `${entry.packId}.json`), 'utf8'));
      const sampleIds = new Set(pickSample(pack).map((q) => q.id));
      for (const q of pack.questions.filter((x) => !sampleIds.has(x.id))) {
        for (const [name, body] of real) assert.ok(!decode(body).includes(q.prompt), `${name} leaks ${q.id}`);
      }
    }
  } finally {
    await rm(realOut, { recursive: true, force: true });
  }
});

// ---------- privacy policy page (/privacy/, generated from a Markdown policy) ----------

const policyHtml = () => files.get('privacy/index.html');
const policyBody = () => policyHtml().match(/<article class="policy">([\s\S]*?)<\/article>/)[1];

test('privacy page renders the Markdown policy: headings, paragraphs, bold, lists, tables, links', () => {
  const html = policyHtml();
  const body = policyBody();
  assert.match(body, /<h1>Fixture Privacy Policy<\/h1>/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(body, /<h2 id="1-lists">1\. Lists<\/h2>/);
  assert.match(body, /<strong>Effective date:<\/strong>/);
  assert.match(body, /<code>code<\/code>/);
  assert.match(body, /<a href="https:\/\/example\.test\/docs\?a=1&amp;b=2">safe link<\/a>/);
  assert.match(body, /<a href="https:\/\/example\.test\/policy">https:\/\/example\.test\/policy<\/a>\./, 'bare URL linked, trailing full stop kept outside');
  assert.match(body, /<a href="mailto:privacy@example\.test">privacy@example\.test<\/a>/);
  assert.match(body, /<ul>\n<li><strong>First:<\/strong> item one, wrapped onto a continuation line\.<\/li>/);
  assert.match(body, /<ol>\n<li>Ordered one\.<\/li>\n<li>Ordered two\.<\/li>\n<\/ol>/);
  assert.match(body, /<div class="table-scroll" role="region" tabindex="0" aria-label="Table: Information, Where, Kept"><table>/);
  assert.equal((body.match(/<th scope="col">/g) || []).length, 3);
  assert.equal((body.match(/<tr>/g) || []).length, 3);
  assert.match(body, /<td>under the provider&#39;s terms<\/td>/);
  assert.match(body, /<br><strong>Who we are:<\/strong>/, 'trailing backslash is a hard line break');
  assert.match(html, /<title>Privacy Policy \| PassLane<\/title>/);
});

test('privacy page escapes all HTML from the policy and links only safe URLs', () => {
  const body = policyBody();
  assert.ok(!/<(script|b|img)[\s>]/i.test(body), 'no raw markup from the Markdown source');
  assert.ok(body.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'));
  assert.ok(body.includes('&lt;b&gt;bold tag&lt;/b&gt; &amp; ampersand'));
  assert.ok(body.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!/href="javascript:/i.test(body), 'javascript: link not emitted');
  assert.ok(body.includes('[bad link](javascript:alert(1))'), 'unsafe link shown as text');
});

test('privacy page: annotation notes are stripped, missing content shows a visible marker', () => {
  const body = policyBody();
  const text = decode(body);
  for (const leak of ['PLACEHOLDER', 'TO CONFIRM', 'confirm this mailbox', 'does this note span lines', 'postal address']) {
    assert.ok(!text.includes(leak), `note text leaked: ${leak}`);
  }
  for (const [name, page] of files) assert.ok(!/PLACEHOLDER|TO CONFIRM/.test(page), `${name} contains an editorial note`);
  // Annotations after real text publish as the text alone.
  assert.match(body, /<strong>Contact:<\/strong> <a href="mailto:privacy@example\.test">privacy@example\.test<\/a><\/p>/);
  assert.ok(text.includes('https://example.test/x</a></li>'), 'note after a URL removed with its space');
  assert.ok(text.includes('under the provider\'s terms</td>'));
  assert.ok(text.includes('a continuation line.</li>'));
  assert.ok(text.includes('https://example.test/policy</a>.</p>'), 'multi-line TO CONFIRM note removed');
  // Stand-ins for required content become markers.
  const marker = '<mark class="tbd">To be added before launch</mark>';
  assert.equal(body.split(marker).length - 1, 3);
  assert.ok(body.includes(`<strong>Effective date:</strong> ${marker}`));
  assert.ok(body.includes(`Fixture Corp, ${marker} (&quot;we&quot;)`));
  assert.ok(body.includes(`Fixture Corp ${marker}</p>`));
});

test('build warns with every unresolved note, line by line', () => {
  assert.match(buildStderr, /Warning: 10 unresolved editorial note\(s\)/);
  for (const line of [3, 4, 5, 9, 15, 16, 19, 26, 30, 31]) assert.match(buildStderr, new RegExp(`line ${line} \\[`), `line ${line} listed`);
  assert.equal((buildStderr.match(/\[shown as "to be added"\]/g) || []).length, 3);
  assert.match(buildStderr, /line 3 \[shown as "to be added"\] PLACEHOLDER: effective date/);
  assert.match(buildStderr, /line 5 \[hidden\] PLACEHOLDER: confirm this mailbox exists before publishing/);
});

test('--strict and STRICT=1 fail the build while notes remain, and pass for a clean policy', async () => {
  const strictOut = await mkdtemp(join(tmpdir(), 'passlane-web-strict-'));
  try {
    const args = [join(WEB, 'build.mjs'), '--packs', FIXTURES, '--out', strictOut, '--policy', POLICY];
    for (const [extra, env] of [[['--strict'], {}], [[], { STRICT: '1' }]]) {
      await assert.rejects(run(process.execPath, [...args, ...extra], { env: { ...process.env, ...env } }), (err) => {
        assert.equal(err.code, 1);
        assert.match(err.stderr, /Build failed: --strict: 10 unresolved editorial note\(s\)/);
        assert.match(err.stderr, /line 31 \[shown as "to be added"\] PLACEHOLDER: postal address/);
        return true;
      });
    }
    assert.ok(!(await exists(join(strictOut, 'index.html'))), 'a failed strict build writes nothing');
    const { stdout, stderr } = await run(process.execPath, [...args.slice(0, -1), POLICY_CLEAN, '--strict']);
    assert.match(stdout, /Built \d+ pages/);
    assert.equal(stderr, '');
    const page = await readFile(join(strictOut, 'privacy', 'index.html'), 'utf8');
    assert.match(page, /<h1>Clean Fixture Policy<\/h1>/);
    assert.ok(!page.includes('class="tbd"'));
  } finally {
    await rm(strictOut, { recursive: true, force: true });
  }
});

test('privacy page is in the sitemap and linked from the footer of every page', () => {
  assert.ok(files.get('sitemap.xml').includes(`<loc>${BASE}/privacy/</loc>`));
  assert.equal(attr(policyHtml(), /<link rel="canonical" href="([^"]+)">/), `${BASE}/privacy/`);
  for (const f of htmlPages()) {
    const footer = files.get(f).match(/<footer class="site-footer">[\s\S]*<\/footer>/)[0];
    assert.ok(footer.includes('<a href="/privacy/">Privacy policy</a>'), `${f}: footer privacy link`);
  }
});

test('the real store policy builds without leaking notes', async () => {
  const realOut = await mkdtemp(join(tmpdir(), 'passlane-web-policy-'));
  try {
    const { stderr } = await run(process.execPath, [join(WEB, 'build.mjs'), '--packs', FIXTURES, '--out', realOut]);
    const page = await readFile(join(realOut, 'privacy', 'index.html'), 'utf8');
    assert.match(page, /<h1>PassLane Privacy Policy<\/h1>/);
    assert.ok(!/PLACEHOLDER|TO CONFIRM/.test(page));
    assert.ok(!/guarantee|\bofficial\b/i.test(page));
    const notes = (stderr.match(/^ {2}line \d+ /gm) || []).length;
    const markers = (page.match(/class="tbd"/g) || []).length;
    assert.equal((stderr.match(/\[shown as "to be added"\]/g) || []).length, markers, 'every marker is listed in the warning');
    if (notes) assert.match(stderr, new RegExp(`Warning: ${notes} unresolved editorial note`));
  } finally {
    await rm(realOut, { recursive: true, force: true });
  }
});
