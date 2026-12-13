# PassLane web

A dependency-free static site generator (Node 22, ESM) that turns the content packs in
`../content/packs/` into the PassLane marketing and practice-test site in `dist/`.

## Build

```sh
npm run build                                  # packs from ../content/packs, output to dist/
node build.mjs --packs <dir> --out <dir> --base-url https://example.com
SITE_URL=https://staging.example.com npm run build
```

`--base-url` (or `SITE_URL`, default `https://getpasslane.app`) is used for canonical links,
Open Graph URLs, JSON-LD, `sitemap.xml` and `robots.txt`. Relative paths resolve against `web/`.

Everything is read from `index.json` at build time; no pack, topic or question ids are hard-coded.

Output:

- `/` landing page
- `/practice/<topic-id>/` one interactive practice test per topic of each free pack (all questions,
  answers and explanations in the HTML; `assets/practice.js` upgrades it to a one-question-at-a-time test)
- `/packs/<packId>/` one page per pack. Paid packs show a sample of at most 3 questions
  (the first question of each of the first three topics, then file order); no other paid question is published
- `404.html`, `sitemap.xml`, `robots.txt`, `assets/site.css`, `assets/practice.js`

The site makes no external requests (system fonts, inline SVG, no analytics).
It shows no ads; ads exist only in the app's Free and Full Unlock tiers.

Tier and price copy (Free / Full Unlock / PassLane Pro, SPEC.md "Monetisation") comes from the
`PRICE` and `FREE_LIMITS` constants at the top of `lib/site.mjs`; change them there if prices or
limits change, and keep them in step with `../store/subscription-disclosure.md`.

## Test

```sh
npm test               # build tests against test/fixtures/packs, plus a build of the real packs
npm run test:browser   # Playwright + Chromium against a local node:http server
```

The browser test uses the globally installed Playwright (not a dependency). ESM `import 'playwright'`
ignores `NODE_PATH`, so the test loads it with `createRequire` (which honours `NODE_PATH`) and falls back
to `npm root -g`. Screenshots go to `$SCREENSHOT_DIR` (default `<tmp>/passlane-web-shots`).
Set `PACKS_DIR` to run it against another packs directory.

## Deploy

`dist/` is plain static files. Upload it to any static host (Cloudflare Pages, Netlify, GitHub Pages,
S3 + CloudFront, nginx) at the domain root; pages use root-relative links (`/assets/site.css`).
Configure the host to serve `404.html` for missing paths, and build with the production `--base-url`.
