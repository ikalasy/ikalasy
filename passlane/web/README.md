# PassLane web

A dependency-free static site generator (Node 22, ESM) that turns the content packs in
`../content/packs/` into the PassLane marketing and practice-test site in `dist/`.

## Build

```sh
npm run build                                  # packs from ../content/packs, output to dist/
node build.mjs --packs <dir> --out <dir> --base-url https://example.com
SITE_URL=https://staging.example.com npm run build
node build.mjs --policy <file>                 # privacy policy source (default ../store/privacy-policy.md)
npm run build -- --strict                      # launch build: fail if the policy has editorial notes
STRICT=1 npm run build                         # same as --strict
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
- `/privacy/` the privacy policy, converted at build time from `../store/privacy-policy.md` by the small
  dependency-free Markdown converter in `lib/policy.mjs` (headings, paragraphs, hard line breaks written as a
  trailing `\`, bold, code, links, lists, pipe tables; all HTML escaped; only https/http/mailto links).
  Linked from every page's footer and listed in the sitemap. Editorial notes never reach the page:
  `[TO CONFIRM...]`, a bare `[PLACEHOLDER]` and `[PLACEHOLDER: confirm ...]` are annotations and are removed;
  any other `[PLACEHOLDER: ...]` stands in for missing content and is shown as a visible "To be added before
  launch" marker. The build prints a warning listing every note left (line, hidden or marker, text);
  `--strict` / `STRICT=1` turns that into a failure. The policy's public URL is https://getpasslane.app/privacy:
  make sure the host serves `privacy/index.html` for `/privacy` (most static hosts redirect it to `/privacy/`).
- `404.html`, `sitemap.xml`, `robots.txt`, `assets/site.css`, `assets/practice.js`

The site makes no external requests (system fonts, inline SVG, no analytics).
It shows no ads; ads exist only in the app's Free and Full Unlock tiers.

Tier and price copy (Free / Full Unlock / PassLane Pro, SPEC.md "Monetisation") comes from the
`PRICE` and `FREE_LIMITS` constants at the top of `lib/site.mjs`; change them there if prices or
limits change, and keep them in step with `../store/subscription-disclosure.md`.

## Test

```sh
npm test               # build tests against test/fixtures/packs and test/fixtures/policy, plus real packs and policy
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
