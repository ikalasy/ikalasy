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

// 2. Banned phrases in every store/*.md
const mdFiles = readdirSync(here).filter((f) => f.endsWith(".md")).sort();
let bannedHits = 0;
for (const file of mdFiles) {
  const text = stripBannedLists(readFileSync(path.join(here, file), "utf8"));
  text.split("\n").forEach((line, i) => {
    for (const [pattern, label] of BANNED) {
      if (pattern.test(line)) {
        bannedHits++;
        failures.push(`${file}:${i + 1}: banned phrase (${label}): ${line.trim().slice(0, 100)}`);
      }
    }
  });
}
lines.push(`${bannedHits === 0 ? "ok  " : "FAIL"} banned phrases: ${bannedHits} hit(s) in ${mdFiles.length} file(s) (${mdFiles.join(", ")})`);

console.log(lines.join("\n"));
if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("\nAll store checks passed.");
