// The only module screens use to reach content. Packs come from src/content/generated.ts
// (written by scripts/sync-packs.js): real Team B packs when present, else the fixtures.
import type { Pack, Question } from '../domain/types';
import { validatePack, validatePackSet } from '../domain/validatePack';
import { CONTENT_SOURCE, RAW_PACKS } from './generated';

const GENERAL_KNOWLEDGE = 'cdl-general-knowledge';

interface ContentIndex {
  packs: Pack[];
  byId: Map<string, Pack>;
  questions: Map<string, { pack: Pack; question: Question }>;
}

function packLabel(raw: unknown, i: number): string {
  if (raw && typeof raw === 'object' && typeof (raw as { packId?: unknown }).packId === 'string') {
    return (raw as { packId: string }).packId;
  }
  return `pack #${i}`;
}

function sortPacks(packs: Pack[]): Pack[] {
  return [...packs].sort((a, b) => {
    if (a.packId === GENERAL_KNOWLEDGE) return -1;
    if (b.packId === GENERAL_KNOWLEDGE) return 1;
    return a.title.localeCompare(b.title) || a.packId.localeCompare(b.packId);
  });
}

/**
 * Validates raw pack data and builds the index. Invalid packs are dropped with a console.warn
 * instead of crashing the app. Exported for tests; screens use the functions below.
 */
export function buildContentIndex(rawPacks: readonly unknown[]): ContentIndex {
  let valid: Pack[] = [];
  rawPacks.forEach((raw, i) => {
    const problems = validatePack(raw);
    if (problems.length > 0) {
      console.warn(`[content] dropping ${packLabel(raw, i)}: ${problems.join('; ')}`);
    } else {
      valid.push(raw as Pack);
    }
  });

  // Duplicate pack ids: keep the first occurrence.
  const seenPackIds = new Set<string>();
  valid = valid.filter((p) => {
    if (seenPackIds.has(p.packId)) {
      console.warn(`[content] dropping duplicate pack ${p.packId}`);
      return false;
    }
    seenPackIds.add(p.packId);
    return true;
  });

  const setProblems = validatePackSet(valid);
  if (setProblems.length > 0) {
    console.warn(`[content] pack set problems: ${setProblems.join('; ')}`);
  }

  const packs = sortPacks(valid);
  const byId = new Map<string, Pack>();
  const questions = new Map<string, { pack: Pack; question: Question }>();
  for (const pack of packs) {
    byId.set(pack.packId, pack);
    for (const question of pack.questions) {
      // On a cross-pack id clash the first pack (in display order) wins.
      if (!questions.has(question.id)) questions.set(question.id, { pack, question });
    }
  }
  return { packs, byId, questions };
}

let cache: ContentIndex | null = null;
function index(): ContentIndex {
  if (!cache) cache = buildContentIndex(RAW_PACKS);
  return cache;
}

/** All bundled packs (real packs from ../content/packs when present, else fixtures), general knowledge first. Validated once. */
export function getPacks(): Pack[] {
  return index().packs;
}

export function getPack(packId: string): Pack | undefined {
  return index().byId.get(packId);
}

export function getFreePack(): Pack {
  const { packs, byId } = index();
  const pack = byId.get(GENERAL_KNOWLEDGE) ?? packs.find((p) => p.free) ?? packs[0];
  if (!pack) throw new Error('[content] no valid content packs are bundled');
  return pack;
}

export function findQuestion(questionId: string): { pack: Pack; question: Question } | undefined {
  return index().questions.get(questionId);
}

/** 'bundled' when real Team B packs were found at build time, 'fixture' otherwise. */
export function contentSource(): 'bundled' | 'fixture' {
  return CONTENT_SOURCE;
}
