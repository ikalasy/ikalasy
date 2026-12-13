// PassLane static site generator. No dependencies: Node 22 built-ins only.
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPolicy } from './policy.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = join(HERE, '..', 'assets');
/** The privacy policy published at /privacy/ (store/privacy-policy.md is the single source). */
export const DEFAULT_POLICY_PATH = join(HERE, '..', '..', 'store', 'privacy-policy.md');

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.passlane.app';
export const DEFAULT_BASE_URL = 'https://getpasslane.app';
export const SAMPLE_SIZE = 3;

const PRICE = { unlock: '4.99', annual: '39.99', monthly: '7.99', annualPerMonth: (39.99 / 12).toFixed(2), trialDays: 7 };
// Free-tier limits in the app (SPEC.md "Monetisation").
const FREE_LIMITS = { dailyQuestions: 30, practiceTests: 10 };
/** Badge for a pack: the free pack, or the paid packs that come with Full Unlock (and Pro). */
const packTab = (p) => `<span class="tab ${p.free ? 'tab-free' : 'tab-paid'}">${p.free ? 'Free' : 'Unlock'}</span>`;

// ---------- small helpers ----------

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** JSON for a <script type="application/ld+json"> block; '<' escaped so content can never close the tag. */
function jsonLd(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/** Trim text to max characters at a word boundary, adding an ellipsis when cut. */
export function clip(text, max) {
  const t = String(text).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.–-]+$/, '')}…`;
}

/** First candidate that fits, else the last one clipped. */
function fit(candidates, max) {
  for (const c of candidates) if (c.length <= max) return c;
  return clip(candidates[candidates.length - 1], max);
}

function lowerFirst(s) {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}

export function playLink(pageType, campaign) {
  const ref = `utm_source=web&utm_medium=${pageType}${campaign ? `&utm_campaign=${campaign}` : ''}`;
  return `${PLAY_URL}&referrer=${encodeURIComponent(ref)}`;
}

const LETTERS = 'ABCDEFGH';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const percent = (x) => `${Math.round(x * 100)}%`;

// ---------- content loading ----------

export async function loadPacks(packsDir) {
  const index = JSON.parse(await readFile(join(packsDir, 'index.json'), 'utf8'));
  if (!Array.isArray(index)) throw new Error(`${packsDir}/index.json must be an array`);
  const packs = [];
  for (const entry of index) {
    const pack = JSON.parse(await readFile(join(packsDir, `${entry.packId}.json`), 'utf8'));
    if (pack.packId !== entry.packId) throw new Error(`packId mismatch in ${entry.packId}.json`);
    pack.free = Boolean(entry.free ?? pack.free);
    pack.title = pack.title || entry.title;
    pack.description = pack.description || entry.description;
    pack.topics = pack.topics || [];
    pack.questions = pack.questions || [];
    packs.push(pack);
  }
  // Free packs first, then the index order.
  return [...packs.filter((p) => p.free), ...packs.filter((p) => !p.free)];
}

/** Deterministic paid-pack sample: first question of each topic in topic order, topped up in file order. */
export function pickSample(pack, size = SAMPLE_SIZE) {
  const picked = [];
  for (const topic of pack.topics) {
    if (picked.length >= size) break;
    const q = pack.questions.find((x) => x.topicId === topic.id);
    if (q) picked.push(q);
  }
  for (const q of pack.questions) {
    if (picked.length >= size) break;
    if (!picked.includes(q)) picked.push(q);
  }
  return picked;
}

/** Practice-test pages, one per topic of every free pack. Slugs are topic ids, prefixed with the pack id on collision. */
function planPractice(packs) {
  const pages = [];
  const used = new Set();
  for (const pack of packs.filter((p) => p.free)) {
    for (const topic of pack.topics) {
      const questions = pack.questions.filter((q) => q.topicId === topic.id);
      if (!questions.length) continue;
      let slug = topic.id;
      if (used.has(slug)) slug = `${pack.packId}-${topic.id}`;
      used.add(slug);
      pages.push({ pack, topic, questions, slug, path: `/practice/${slug}/` });
    }
  }
  return pages;
}

// ---------- shared page chrome ----------

const SIGN_ICON = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect x="1" y="1" width="30" height="30" rx="6" fill="#0B5D3B"/><rect x="3.5" y="3.5" width="25" height="25" rx="4" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M16 8v16M16 8l-5 5M16 8l5 5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0B5D3B"/><path d="M16 7v18M16 7l-6 6M16 7l6 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>')}`;
const ARROW = `<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function playButton(pageType, campaign, label = 'Get PassLane on Google Play', extraClass = '') {
  return `<a class="btn btn-play ${extraClass}" href="${esc(playLink(pageType, campaign))}">${label}</a>`;
}

function breadcrumbsHtml(crumbs) {
  if (!crumbs || crumbs.length < 2) return '';
  const items = crumbs
    .map((c, i) => (i === crumbs.length - 1 ? `<li><span aria-current="page">${esc(c.name)}</span></li>` : `<li><a href="${c.path}">${esc(c.name)}</a></li>`))
    .join('');
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

function breadcrumbLd(crumbs, baseUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: baseUrl + c.path })),
  };
}

const DISCLAIMER = `PassLane is an independent study aid. It is not affiliated with, endorsed by or connected to any DMV, state licensing agency, the FMCSA or AAMVA. The questions are original practice questions written from the public model CDL manual; they are not the actual exam questions. Rules and test formats vary by state, so check your own state's CDL manual.`;

function layout(site, page) {
  const { baseUrl } = site;
  const canonical = page.path != null ? baseUrl + page.path : null;
  const title = page.title;
  const lds = [...(page.jsonLd || [])];
  if (page.crumbs && page.crumbs.length > 1) lds.push(breadcrumbLd(page.crumbs, baseUrl));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(page.description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n` : ''}${page.noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#0B5D3B">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${FAVICON}">
<link rel="stylesheet" href="/assets/site.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PassLane">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(page.description)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">\n` : ''}<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(page.description)}">
${lds.map(jsonLd).join('\n')}
</head>
<body class="page-${page.type}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="/">${SIGN_ICON}<span>PassLane</span></a>
    <nav class="top-nav" aria-label="Main">
      <a href="/#free-tests">Free tests</a>
      <a href="/#packs">Packs</a>
      <a class="nav-play" href="${esc(playLink(page.type, 'header'))}">Get the app</a>
    </nav>
  </div>
</header>
<main id="main" class="wrap">
${breadcrumbsHtml(page.crumbs)}
${page.body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-cta">
      <p>Ten questions a day, an explanation after every answer, and the ones you miss come back until they stick.</p>
      ${playButton(page.type, 'footer')}
    </div>
    <nav aria-label="Footer"><ul class="footer-links">
      <li><a href="/">Home</a></li>
      ${site.packs.map((p) => `<li><a href="/packs/${p.packId}/">${esc(p.title)}</a></li>`).join('\n      ')}
      <li><a href="/privacy/">Privacy policy</a></li>
    </ul></nav>
    <p class="disclaimer">${esc(DISCLAIMER)}</p>
    <p class="small">PassLane is for adults preparing for a commercial driver's licence knowledge test. Google Play is a trademark of Google LLC.</p>
  </div>
</footer>
${page.scripts || ''}
</body>
</html>
`;
}

// ---------- question markup ----------

function questionHtml(q, n, total, { headingLevel = 'h2', open = false } = {}) {
  const choices = q.choices.map((c, i) => `<li data-index="${i}"><span class="letter" aria-hidden="true">${LETTERS[i]}</span><span class="choice-text">${esc(c)}</span></li>`).join('');
  const correct = q.choices[q.answerIndex];
  return `<li class="q" id="q-${esc(q.id)}" data-answer="${q.answerIndex}">
<article aria-labelledby="h-${esc(q.id)}">
<p class="q-count">Question ${n} of ${total}</p>
<${headingLevel} class="q-prompt" id="h-${esc(q.id)}" tabindex="-1">${esc(q.prompt)}</${headingLevel}>
<ol class="choices" type="A">${choices}</ol>
<details class="answer"${open ? ' open' : ''}>
<summary>Show the answer</summary>
<div class="answer-body">
<p class="answer-key"><strong>Answer: ${LETTERS[q.answerIndex]}.</strong> ${esc(correct)}</p>
<p class="explanation">${esc(q.explanation)}</p>
<p class="source">Source: ${esc(q.source)}</p>
</div>
</details>
</article>
</li>`;
}

// ---------- pages ----------

function landingPage(site) {
  const { packs, practice, baseUrl } = site;
  const freePacks = packs.filter((p) => p.free);
  const paidPacks = packs.filter((p) => !p.free);
  const totalQuestions = packs.reduce((n, p) => n + p.questions.length, 0);

  const signRows = packs
    .map((p) => `<li><a href="/packs/${p.packId}/"><span class="dest">${esc(p.title)}</span>${packTab(p)}${ARROW}</a></li>`)
    .join('\n');

  const freeTests = practice
    .map((pp) => `<li><a class="route" href="${pp.path}"><span class="route-title">${esc(pp.topic.title)}</span><span class="route-meta">${plural(pp.questions.length, 'question')}</span>${ARROW}</a></li>`)
    .join('\n');

  const packCards = packs
    .map(
      (p) => `<li class="pack-card">
<h3><a href="/packs/${p.packId}/">${esc(p.title)}</a> ${packTab(p)}</h3>
<p>${esc(p.description)}</p>
<p class="meta">${plural(p.questions.length, 'practice question')} · ${plural(p.topics.length, 'topic')}</p>
</li>`,
    )
    .join('\n');

  const body = `
<section class="hero" aria-labelledby="hero-title">
  <div class="hero-copy">
    <p class="eyebrow">CDL permit test prep for Android</p>
    <h1 id="hero-title">CDL permit test practice, ten questions a day</h1>
    <p class="lede">PassLane is a study app for the commercial driver's licence knowledge tests. Short daily sessions, a plain explanation after every answer, and the questions you miss come back until you get them right. Practice until you're ready.</p>
    <div class="hero-actions">
      ${playButton('landing', 'hero')}
      ${practice.length ? `<a class="btn btn-ghost" href="${practice[0].path}">Try a free practice test</a>` : ''}
    </div>
  </div>
  <nav class="sign hero-sign" aria-label="Test packs">
    <p class="sign-head">CDL knowledge tests</p>
    <ul class="sign-rows">
${signRows}
    </ul>
  </nav>
</section>

<section class="loop" aria-labelledby="loop-title">
  <h2 id="loop-title">How a day with PassLane works</h2>
  <ul class="loop-list">
    <li><h3>A short daily session</h3><p>About 10 questions, under three minutes. Fits in a lunch break or before a shift.</p></li>
    <li><h3>An explanation after every answer</h3><p>Right or wrong, you see why, with the section of the model CDL manual it comes from.</p></li>
    <li><h3>Missed questions come back</h3><p>Spaced repetition brings back the ones you got wrong, a little later each time, until they stick.</p></li>
    <li><h3>A readiness score per topic</h3><p>See which topics are solid and which need more work before test day.</p></li>
  </ul>
</section>

${practice.length ? `<section id="free-tests" aria-labelledby="free-title">
  <h2 id="free-title">Free CDL general knowledge practice tests</h2>
  <p>Real practice questions with answers and explanations, one test per topic. No sign-up, works on your phone.</p>
  <ul class="routes">
${freeTests}
  </ul>
</section>` : ''}

<section id="packs" aria-labelledby="packs-title">
  <h2 id="packs-title">Practice tests for every CDL knowledge test</h2>
  <p>${plural(totalQuestions, 'original practice question')} across ${plural(packs.length, 'test pack')}: general knowledge${paidPacks.length ? ' plus the endorsement and class tests' : ''}.</p>
  <ul class="pack-grid">
${packCards}
  </ul>
</section>

<section class="plans" aria-labelledby="plans-title">
  <h2 id="plans-title">Free, Full Unlock and PassLane Pro</h2>
  <div class="plan-grid">
    <div class="plan">
      <h3>Free</h3>
      <ul class="ticks">
        <li>${freePacks.map((p) => esc(p.title)).join(', ') || 'General Knowledge'} pack</li>
        <li>${FREE_LIMITS.dailyQuestions} study questions a day</li>
        <li>${FREE_LIMITS.practiceTests} practice tests in total</li>
        <li>Explanations after every answer</li>
      </ul>
      <p class="price"><strong>$0</strong>, with ads in the app.</p>
    </div>
    <div class="plan plan-unlock">
      <h3>Full Unlock</h3>
      <ul class="ticks">
        <li>All topics and endorsement packs</li>
        <li>Unlimited practice tests</li>
        <li>Exam simulator</li>
        <li>Missed-question review</li>
      </ul>
      <p class="price"><strong>$${PRICE.unlock} one-time purchase</strong>, not a subscription. The ${FREE_LIMITS.dailyQuestions}-a-day study limit and ads still apply.</p>
    </div>
    <div class="plan plan-pro">
      <h3>PassLane Pro</h3>
      <ul class="ticks">
        <li>Everything in Full Unlock</li>
        <li>No daily study limit</li>
        <li>No ads</li>
        <li>AI "explain this differently"</li>
      </ul>
      <p class="price"><strong>$${PRICE.annual} a year</strong> (about $${PRICE.annualPerMonth} a month) after a ${PRICE.trialDays}-day free trial, or <strong>$${PRICE.monthly} a month</strong> with no trial. Renews automatically; cancel anytime in Google Play.</p>
    </div>
  </div>
</section>

<section class="cta-band" aria-labelledby="cta-title">
  <h2 id="cta-title">Study on your phone, between loads</h2>
  <p>Download PassLane free and start with General Knowledge today.</p>
  ${playButton('landing', 'band')}
</section>`;

  const description = clip(
    `Free CDL general knowledge practice test questions with answers and explanations, plus air brakes, hazmat and endorsement prep in the PassLane app for Android.`,
    155,
  );
  return {
    path: '/',
    file: 'index.html',
    type: 'landing',
    title: 'CDL Practice Test Questions and Answers | PassLane',
    description,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'PassLane', url: `${baseUrl}/`, description },
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'PassLane',
        operatingSystem: 'Android',
        applicationCategory: 'EducationalApplication',
        description: 'CDL permit test prep: daily practice sessions with explanations, spaced repetition and a readiness score per topic.',
        url: `${baseUrl}/`,
        downloadUrl: PLAY_URL,
        installUrl: PLAY_URL,
        offers: [
          { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', description: `General Knowledge pack, ${FREE_LIMITS.dailyQuestions} study questions a day, ${FREE_LIMITS.practiceTests} practice tests in total, with ads.` },
          { '@type': 'Offer', name: 'Full Unlock', price: PRICE.unlock, priceCurrency: 'USD', description: 'One-time purchase, not a subscription. All packs and unlimited practice tests; the daily study limit and ads still apply.' },
          { '@type': 'Offer', name: 'PassLane Pro annual', price: PRICE.annual, priceCurrency: 'USD', description: `Billed yearly after a ${PRICE.trialDays}-day free trial. No ads, no daily study limit. Cancel anytime in Google Play.` },
          { '@type': 'Offer', name: 'PassLane Pro monthly', price: PRICE.monthly, priceCurrency: 'USD', description: 'Billed monthly. No ads, no daily study limit. Cancel anytime in Google Play.' },
        ],
      },
    ],
    body,
  };
}

function practicePage(site, pp) {
  const { pack, topic, questions } = pp;
  const others = site.practice.filter((x) => x !== pp);
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: pack.title, path: `/packs/${pack.packId}/` },
    { name: topic.title, path: pp.path },
  ];
  const t = topic.title;
  const title = fit([`${t} CDL Practice Test (Free) | PassLane`, `${t}: CDL Practice Test | PassLane`, `${t}: CDL Practice Test`, `${t} | PassLane`], 60);
  const description = clip(
    `Free CDL ${pack.title.toLowerCase()} practice test on ${lowerFirst(t)}: ${plural(questions.length, 'permit test question')} with answers, explanations and manual references.`,
    155,
  );
  const n = questions.length;
  const lanes = questions.map(() => '<li></li>').join('');
  const body = `
<header class="page-head">
  <p class="eyebrow">Free practice test · ${esc(pack.title)}</p>
  <h1>${esc(t)}: CDL practice test</h1>
  <p class="lede">${plural(n, 'question')} on ${esc(lowerFirst(t))}, from the CDL ${esc(pack.title.toLowerCase())} test. Pick an answer to see straight away whether it was right, with an explanation and the manual section it comes from.</p>
</header>

<section class="quiz" data-quiz data-pass="${pack.passMark ?? 0.8}" aria-label="Practice test">
  <div class="quiz-bar" hidden>
    <p class="quiz-progress"><span data-pos>Question 1 of ${n}</span><span class="dot" aria-hidden="true">·</span><span data-score>Score 0 of 0</span></p>
    <ol class="lanes" aria-hidden="true">${lanes}</ol>
  </div>
  <p id="quiz-status" class="sr-only" role="status" aria-live="polite"></p>
  <noscript><p class="note">Answers are under each question: open "Show the answer" to check yourself.</p></noscript>
  <ol class="questions">
${questions.map((q, i) => questionHtml(q, i + 1, n)).join('\n')}
  </ol>
  <section class="summary sign" hidden tabindex="-1" aria-labelledby="summary-title">
    <h2 id="summary-title">Your result</h2>
    <p class="summary-score" data-summary></p>
    <p class="summary-note" data-summary-note></p>
    <div class="summary-actions">
      <button type="button" class="btn btn-light" data-retry>Retry this test</button>
      ${playButton('practice', `summary-${pp.slug}`, 'Get PassLane on Google Play', 'btn-light')}
    </div>
  </section>
</section>

<section class="after" aria-labelledby="after-title">
  <h2 id="after-title">Keep going</h2>
  <p>In the app, the questions you miss here come back in your daily session until you get them right, and your readiness score for ${esc(lowerFirst(t))} shows how close you are.</p>
  ${playButton('practice', pp.slug)}
  ${others.length ? `<h3>More free CDL practice tests</h3><ul class="routes compact">${others.map((o) => `<li><a class="route" href="${o.path}"><span class="route-title">${esc(o.topic.title)}</span><span class="route-meta">${plural(o.questions.length, 'question')}</span>${ARROW}</a></li>`).join('')}</ul>` : ''}
</section>`;

  const quizLd = {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: `${t}: CDL practice test`,
    about: { '@type': 'Thing', name: `CDL ${pack.title}: ${t}` },
    educationalLevel: 'Commercial driver\'s licence knowledge test preparation',
    inLanguage: 'en',
    hasPart: questions.map((q) => ({
      '@type': 'Question',
      eduQuestionType: 'Multiple choice',
      learningResourceType: 'Practice problem',
      name: q.prompt,
      text: q.prompt,
      suggestedAnswer: q.choices.map((c, i) => (i === q.answerIndex ? null : { '@type': 'Answer', text: c })).filter(Boolean),
      acceptedAnswer: { '@type': 'Answer', text: q.choices[q.answerIndex], answerExplanation: { '@type': 'Comment', text: q.explanation } },
    })),
  };

  return {
    path: pp.path,
    file: `practice/${pp.slug}/index.html`,
    type: 'practice',
    title,
    description,
    crumbs,
    jsonLd: [quizLd],
    body,
    scripts: '<script src="/assets/practice.js" defer></script>',
  };
}

function packPage(site, pack) {
  const path = `/packs/${pack.packId}/`;
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: pack.title, path },
  ];
  const counts = new Map(pack.topics.map((t) => [t.id, 0]));
  for (const q of pack.questions) if (counts.has(q.topicId)) counts.set(q.topicId, counts.get(q.topicId) + 1);
  const practiceByTopic = new Map(site.practice.filter((p) => p.pack === pack).map((p) => [p.topic.id, p]));
  const name = pack.title.toLowerCase();
  const passMark = pack.passMark ?? 0.8;
  const examLen = pack.examQuestionCount;

  const topicItems = pack.topics
    .map((t) => {
      const pp = practiceByTopic.get(t.id);
      const meta = `<span class="route-meta">${plural(counts.get(t.id), 'question')}</span>`;
      return pack.free && pp
        ? `<li><a class="route" href="${pp.path}"><span class="route-title">${esc(t.title)}</span>${meta}${ARROW}</a></li>`
        : `<li><span class="route route-static"><span class="route-title">${esc(t.title)}</span>${meta}</span></li>`;
    })
    .join('\n');

  let sampleBlock = '';
  if (!pack.free) {
    const sample = pickSample(pack);
    sampleBlock = sample.length
      ? `<section class="sample" aria-labelledby="sample-title">
  <h2 id="sample-title">Sample ${esc(name)} questions</h2>
  <p>${plural(sample.length, 'question')} from this pack, with answers. The full set comes with Full Unlock or PassLane Pro.</p>
  <ol class="questions static">
${sample.map((q, i) => questionHtml(q, i + 1, sample.length, { headingLevel: 'h3' })).join('\n')}
  </ol>
</section>`
      : '';
  }

  const body = `
<header class="page-head">
  <p class="eyebrow">${pack.free ? 'Free test pack' : 'Full Unlock test pack'}</p>
  <h1>CDL ${esc(pack.title)} practice test</h1>
  <p class="lede">${esc(pack.description)}</p>
</header>

<dl class="facts">
  <div><dt>Practice questions</dt><dd>${pack.questions.length}</dd></div>
  <div><dt>Topics</dt><dd>${pack.topics.length}</dd></div>
  ${examLen ? `<div><dt>Simulated exam</dt><dd>${examLen}<span class="unit"> questions</span></dd></div>` : ''}
  <div><dt>Pass mark in the app</dt><dd>${percent(passMark)}</dd></div>
</dl>
<p class="small">PassLane's exam simulator models this test as ${examLen ? `${examLen} questions with ` : ''}a pass mark of ${percent(passMark)}. The exact length and pass mark can differ by state, so check your state's CDL manual.</p>

<section aria-labelledby="topics-title">
  <h2 id="topics-title">${pack.free ? 'Free practice tests by topic' : 'What the test covers'}</h2>
  <ul class="routes">
${topicItems}
  </ul>
</section>

${sampleBlock}

<section class="cta-band" aria-labelledby="cta-title">
  <h2 id="cta-title">${pack.free ? 'Daily sessions, spaced repetition, readiness scores' : `All ${pack.questions.length} ${esc(name)} questions with Full Unlock`}</h2>
  <p>${
    pack.free
      ? `General Knowledge is free in the app, with ads: up to ${FREE_LIMITS.dailyQuestions} study questions a day and ${FREE_LIMITS.practiceTests} practice tests in total.`
      : `Full Unlock ($${PRICE.unlock}, a one-time purchase, not a subscription) includes every pack, unlimited practice tests and the exam simulator; the daily study limit and ads still apply. PassLane Pro adds no ads, no daily limit and AI explanations: $${PRICE.annual} a year after a ${PRICE.trialDays}-day free trial, or $${PRICE.monthly} a month. Cancel anytime in Google Play.`
  }</p>
  ${playButton('pack', pack.packId)}
</section>`;

  const title = fit([`CDL ${pack.title} Practice Test | PassLane`, `CDL ${pack.title} Practice Test`, `${pack.title} | PassLane`], 60);
  const description = clip(
    pack.free
      ? `Free CDL ${name} practice tests: ${plural(pack.questions.length, 'permit test question')} with answers and explanations across ${plural(pack.topics.length, 'topic')}.`
      : `CDL ${name} practice test: ${plural(pack.questions.length, 'question')} across ${plural(pack.topics.length, 'topic')}, with free sample questions and answers. ${pack.description}`,
    155,
  );
  return { path, file: `packs/${pack.packId}/index.html`, type: 'pack', title, description, crumbs, body };
}

function privacyPage(policy) {
  const path = '/privacy/';
  return {
    path,
    file: 'privacy/index.html',
    type: 'privacy',
    title: 'Privacy Policy | PassLane',
    description: 'How the PassLane CDL practice app handles your information: what stays on your phone, ads, purchases and the optional AI explanations.',
    crumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy policy', path },
    ],
    body: `
<article class="policy">
${policy.html}
</article>`,
  };
}

/** Human-readable list of unresolved editorial notes, one per line. */
export function formatNotes(notes) {
  return notes.map((n) => `  line ${n.line} [${n.kind === 'marker' ? 'shown as "to be added"' : 'hidden'}] ${n.text}`).join('\n');
}

function notFoundPage() {
  return {
    path: null,
    file: '404.html',
    type: 'notfound',
    noindex: true,
    title: 'Page not found | PassLane',
    description: 'This page does not exist. Go back to the PassLane CDL practice tests.',
    body: `
<header class="page-head">
  <p class="eyebrow">Wrong exit</p>
  <h1>Page not found</h1>
  <p class="lede">There is nothing at this address. It may have moved, or the link may have a typo.</p>
  <p><a class="btn btn-ghost" href="/">Back to the practice tests</a></p>
</header>`,
  };
}

// ---------- build ----------

export async function build({ packsDir, outDir, baseUrl = DEFAULT_BASE_URL, policyPath = DEFAULT_POLICY_PATH, strict = false } = {}) {
  baseUrl = String(baseUrl).replace(/\/+$/, '');
  const packs = await loadPacks(packsDir);
  const site = { packs, baseUrl, practice: planPractice(packs) };
  const policy = renderPolicy(await readFile(policyPath, 'utf8'));
  if (!policy.title) throw new Error(`${policyPath}: the privacy policy needs a "# " title`);
  if (strict && policy.notes.length) {
    throw new Error(`--strict: ${policy.notes.length} unresolved editorial note(s) in ${policyPath}:\n${formatNotes(policy.notes)}`);
  }

  const pages = [
    landingPage(site),
    ...site.practice.map((pp) => practicePage(site, pp)),
    ...packs.map((p) => packPage(site, p)),
    privacyPage(policy),
    notFoundPage(),
  ];

  await rm(outDir, { recursive: true, force: true });
  await mkdir(join(outDir, 'assets'), { recursive: true });
  for (const asset of ['site.css', 'practice.js']) await copyFile(join(ASSETS_DIR, asset), join(outDir, 'assets', asset));

  for (const page of pages) {
    const file = join(outDir, page.file);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, layout(site, page));
  }

  const indexed = pages.filter((p) => p.path != null);
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map((p) => `  <url><loc>${esc(baseUrl + p.path)}</loc></url>`).join('\n')}
</urlset>
`;
  await writeFile(join(outDir, 'sitemap.xml'), sitemap);
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);

  return {
    pages: pages.map(({ path, file, type, title, description }) => ({ path, file, type, title, description })),
    packs: packs.length,
    policyNotes: policy.notes,
  };
}
