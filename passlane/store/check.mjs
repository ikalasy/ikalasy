#!/usr/bin/env node
// Checks the Play Store copy in this folder. Run: node store/check.mjs
//
// Marker convention (HTML comments, invisible when the Markdown is rendered):
//
//   <!-- check:title -->TEXT<!-- /check:title -->            app title, max 30 characters (exactly one)
//   <!-- check:short -->TEXT<!-- /check:short -->            short description, max 80 (exactly one)
//   <!-- check:full -->TEXT<!-- /check:full -->              full description, max 4000 (exactly one)
//   <!-- check:alt-title -->TEXT<!-- /check:alt-title -->    A/B alternative title, max 30 (any number)
//   <!-- check:alt-short -->TEXT<!-- /check:alt-short -->    A/B alternative short description, max 80 (any number)
//
// The text between the markers is what gets pasted into Play Console. Leading/trailing
// whitespace is trimmed; characters are counted as Unicode code points.
//
//   <!-- banned-list -->...<!-- /banned-list -->
//
// Banned phrases (guarantees, "official", government-approval claims, superlatives, pass-rate
// statistics, testimonials) fail the check anywhere in store/*.md EXCEPT inside a banned-list
// block, which is reserved for explicit "do not use" lists.
//
// Monetisation model (SPEC.md, 2026-12-13: Free with ads and limits / Full Unlock one-time /
// PassLane Pro subscription) is also checked:
//   - the full description must state each required fact (REQUIRED_IN_FULL below);
//   - no single-field listing text (title, short, alternatives) may claim "no ads", since only Pro
//     is ad-free and a short field cannot carry that qualification;
//   - stale wording from the old model (PassLane Plus, the `plus` entitlement, "no ads"/"no
//     advertising SDK" claims) fails anywhere in store/*.md outside a banned-list block.
//
// Exit code 0 = all checks pass, 1 = at least one failure.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const LIMITS = { title: 30, short: 80, full: 4000, "alt-title": 30, "alt-short": 80 };
const EXACTLY_ONE = new Set(["title", "short", "full"]);

const BANNED = [
  [/\bguarantee(d|s)?\b/i, "guarantee"],
  [/money[- ]?back/i, "money back"],
  [/\b100\s?%/i, "100%"],
  [/\bofficial(ly)?\b/i, "official"],
  [/\bDMV[- ]?approved\b/i, "DMV-approved"],
  [/\b(government|state|FMCSA|DOT)[- ]?(approved|endorsed|certified)\b/i, "government approval claim"],
  [/\bapproved by\b/i, "approved by"],
  [/\bendorsed by\b/i, "endorsed by"],
  [/(^|[^#\w])#1\b/, "#1"],
  [/\bnumber one\b/i, "number one"],
  [/\bbest\b/i, "best"],
  [/\bpass(ing)? rates?\b/i, "pass rate"],
  [/\b\d{1,3}\s?% of (users|drivers|students|learners|people)\b/i, "invented statistic"],
  [/\btestimonials?\b/i, "testimonial"],
  [/\bpass (the test )?for sure\b/i, "pass for sure"],
];

// Facts the full description must state (case-insensitive substrings), per SPEC.md "Monetisation".
const REQUIRED_IN_FULL = [
  ["with ads", "free tier shows ads"],
  ["30 study questions a day", "free daily study cap"],
  ["10 practice tests in total", "free practice-test allowance"],
  ["one-time purchase", "Full Unlock is a one-time purchase"],
  ["not a subscription", "Full Unlock is not a subscription"],
  ["$4.99", "Full Unlock price"],
  ["study limit and ads still apply", "Full Unlock keeps the cap and ads"],
  ["no ads", "Pro removes ads"],
  ["no daily study limit", "Pro removes the cap"],
  ["7-day free trial", "annual trial"],
  ["$39.99 per year", "annual price"],
  ["$7.99 per month", "monthly price"],
  ["cancel anytime in Google Play", "cancellation wording"],
  ["not affiliated with any government agency", "independence disclaimer"],
];

// Wording left over from the old two-tier, ad-free model.
const STALE = [
  [/PassLane Plus/i, "old tier name PassLane Plus"],
  [/passlane_plus_/i, "old product id"],
  [/entitlement `plus`|`plus` entitlement/i, "old entitlement id"],
  [/no ads and no third-party/i, "old no-ads claim"],
  [/no advertising(,| ids| SDKs?)/i, "old no-advertising claim"],
  [/^\s*-?\s*Ads: no\b/i, "old ads declaration"],
];

const failures = [];
const lines = [];

function count(s) {
  return [...s].length;
}

function stripBannedLists(text) {
  // Replace banned-list blocks with blank lines of equal count so line numbers stay right.
  return text.replace(/<!--\s*banned-list\s*-->[\s\S]*?<!--\s*\/banned-list\s*-->/g, (m) =>
    m.replace(/[^\n]/g, ""),
  );
}

// 1. Lengths in listing.md
const listingPath = path.join(here, "listing.md");
const listing = readFileSync(listingPath, "utf8");
const found = {};
const re = /<!--\s*check:([a-z-]+)\s*-->([\s\S]*?)<!--\s*\/check:\1\s*-->/g;
for (const m of listing.matchAll(re)) {
  const kind = m[1];
  if (!(kind in LIMITS)) {
    failures.push(`listing.md: unknown marker check:${kind}`);
    continue;
  }
  const text = m[2].trim();
  (found[kind] ??= []).push(text);
  const n = count(text);
  const ok = n > 0 && n <= LIMITS[kind];
  const preview = text.length > 60 ? `${text.slice(0, 57).replace(/\s+/g, " ")}...` : text;
  lines.push(`${ok ? "ok  " : "FAIL"} ${kind.padEnd(9)} ${String(n).padStart(4)}/${LIMITS[kind]}  ${preview}`);
  if (!ok) failures.push(`listing.md: ${kind} is ${n} characters (limit ${LIMITS[kind]})`);
}
for (const kind of EXACTLY_ONE) {
  const n = found[kind]?.length ?? 0;
  if (n !== 1) failures.push(`listing.md: expected exactly one check:${kind} block, found ${n}`);
}

// 1b. Required facts in the full description, and no bare "no ads" in single-field texts
const fullText = (found.full?.[0] ?? "").toLowerCase();
const missing = REQUIRED_IN_FULL.filter(([phrase]) => !fullText.includes(phrase.toLowerCase()));
for (const [phrase, why] of missing) failures.push(`listing.md: full description must state ${why} ("${phrase}")`);
lines.push(`${missing.length === 0 ? "ok  " : "FAIL"} full description states all ${REQUIRED_IN_FULL.length} required tier facts`);
for (const kind of ["title", "short", "alt-title", "alt-short"]) {
  for (const text of found[kind] ?? []) {
    if (/\bno ads\b|\bad[- ]free\b/i.test(text)) failures.push(`listing.md: ${kind} claims no ads, but only Pro is ad-free: ${text}`);
  }
}

// 2. Banned phrases in every store/*.md
const mdFiles = readdirSync(here).filter((f) => f.endsWith(".md")).sort();
let bannedHits = 0;
let staleHits = 0;
for (const file of mdFiles) {
  const text = stripBannedLists(readFileSync(path.join(here, file), "utf8"));
  text.split("\n").forEach((line, i) => {
    for (const [pattern, label] of BANNED) {
      if (pattern.test(line)) {
        bannedHits++;
        failures.push(`${file}:${i + 1}: banned phrase (${label}): ${line.trim().slice(0, 100)}`);
      }
    }
    for (const [pattern, label] of STALE) {
      if (pattern.test(line)) {
        staleHits++;
        failures.push(`${file}:${i + 1}: stale monetisation wording (${label}): ${line.trim().slice(0, 100)}`);
      }
    }
  });
}
lines.push(`${bannedHits === 0 ? "ok  " : "FAIL"} banned phrases: ${bannedHits} hit(s) in ${mdFiles.length} file(s) (${mdFiles.join(", ")})`);

lines.push(`${staleHits === 0 ? "ok  " : "FAIL"} stale monetisation wording: ${staleHits} hit(s)`);

console.log(lines.join("\n"));
if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("\nAll store checks passed.");
