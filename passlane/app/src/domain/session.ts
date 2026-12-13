// Session builders. All builders are pure and deterministic for a given rng.
import type { CardState, DayKey, Pack, Question } from './types';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { isDue, isMissed } from './srs';

type Cards = Record<string, CardState>;

/** All questions of the packs, first occurrence of an id wins. */
function allQuestions(packs: Pack[]): Question[] {
  const seen = new Set<string>();
  const out: Question[] = [];
  for (const pack of packs) {
    for (const q of pack.questions) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      out.push(q);
    }
  }
  return out;
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function clampSize(size: number): number {
  return Number.isFinite(size) ? Math.max(0, Math.floor(size)) : 0;
}

/** Interleaves groups: one from each group in turn until all are exhausted. */
function roundRobin<T>(groups: T[][]): T[] {
  const out: T[] = [];
  const max = groups.reduce((m, g) => Math.max(m, g.length), 0);
  for (let i = 0; i < max; i++) {
    for (const g of groups) if (i < g.length) out.push(g[i]);
  }
  return out;
}

/**
 * Daily session of `size` questions drawn from `packs` (already filtered to what the user may
 * study). Order of preference: due missed questions, other due reviews, unseen questions (spread
 * over topics), then least-recently-seen as filler. No duplicates; fewer than `size` only if the
 * packs hold fewer questions.
 */
export function buildDailySession(a: { packs: Pack[]; cards: Cards; today: DayKey; size: number; rng: Rng }): Question[] {
  const size = clampSize(a.size);
  if (size === 0) return [];
  // Shuffle first so ties inside each tier are broken randomly but deterministically.
  const questions = shuffle(allQuestions(a.packs), a.rng);
  const dueMissed: Question[] = [];
  const dueOther: Question[] = [];
  const filler: Question[] = [];
  const unseenByTopic = new Map<string, Question[]>();
  const packOf = new Map<string, string>();
  for (const pack of a.packs) for (const q of pack.questions) if (!packOf.has(q.id)) packOf.set(q.id, pack.packId);

  for (const q of questions) {
    const card = a.cards[q.id];
    if (!card || card.seen <= 0) {
      const key = `${packOf.get(q.id)}/${q.topicId}`;
      const list = unseenByTopic.get(key) ?? [];
      list.push(q);
      unseenByTopic.set(key, list);
    } else if (isDue(card, a.today)) {
      (isMissed(card) ? dueMissed : dueOther).push(q);
    } else {
      filler.push(q);
    }
  }
  const byDue = (x: Question, y: Question) => cmpStr(a.cards[x.id].dueDay, a.cards[y.id].dueDay);
  dueMissed.sort((x, y) => byDue(x, y) || a.cards[y.id].lapses - a.cards[x.id].lapses);
  dueOther.sort((x, y) => byDue(x, y) || a.cards[x.id].box - a.cards[y.id].box);
  filler.sort((x, y) => cmpStr(a.cards[x.id].lastSeenDay, a.cards[y.id].lastSeenDay));
  // Map iteration order follows the shuffled questions, so topic order is random but seeded.
  const unseen = roundRobin([...unseenByTopic.values()]);

  return [...dueMissed, ...dueOther, ...unseen, ...filler].slice(0, size);
}

/** Full-length test: min(pack.examQuestionCount, questions.length) random questions, no duplicates. Used for practice test and exam simulator. */
export function buildTest(pack: Pack, rng: Rng): Question[] {
  const questions = allQuestions([pack]);
  const n = Math.min(clampSize(pack.examQuestionCount), questions.length);
  return shuffle(questions, rng).slice(0, n);
}

/** Missed questions (isMissed), most lapses first, at most `size`. */
export function buildReviewSession(a: { packs: Pack[]; cards: Cards; size: number }): Question[] {
  const missed = allQuestions(a.packs).filter((q) => {
    const card = a.cards[q.id];
    return card !== undefined && isMissed(card);
  });
  missed.sort((x, y) => {
    const cx = a.cards[x.id];
    const cy = a.cards[y.id];
    return cy.lapses - cx.lapses || cmpStr(cx.dueDay, cy.dueDay);
  });
  return missed.slice(0, clampSize(a.size));
}

function weakness(card: CardState): number[] {
  const accuracy = card.seen > 0 ? card.correct / card.seen : 0;
  return [card.lastCorrect ? 1 : 0, card.box, accuracy];
}

/** Questions of one topic: unseen/weakest first, at most `size`. */
export function buildTopicSession(a: { pack: Pack; topicId: string; cards: Cards; size: number; rng: Rng }): Question[] {
  const inTopic = shuffle(allQuestions([a.pack]).filter((q) => q.topicId === a.topicId), a.rng);
  const unseen = inTopic.filter((q) => !a.cards[q.id] || a.cards[q.id].seen <= 0);
  const seen = inTopic.filter((q) => a.cards[q.id] && a.cards[q.id].seen > 0);
  seen.sort((x, y) => {
    const wx = weakness(a.cards[x.id]);
    const wy = weakness(a.cards[y.id]);
    for (let i = 0; i < wx.length; i++) if (wx[i] !== wy[i]) return wx[i] - wy[i];
    return 0;
  });
  return [...unseen, ...seen].slice(0, clampSize(a.size));
}

/** First-value demo: `count` questions from distinct topics, deterministic (no rng). */
export function buildDemo(pack: Pack, count: number): Question[] {
  const n = clampSize(count);
  const questions = allQuestions([pack]);
  const byTopic = new Map<string, Question[]>();
  for (const t of pack.topics) byTopic.set(t.id, []);
  for (const q of questions) {
    const list = byTopic.get(q.topicId) ?? [];
    list.push(q);
    byTopic.set(q.topicId, list);
  }
  // First question of each topic, then the second of each, ... (distinct topics as far as possible).
  return roundRobin([...byTopic.values()]).slice(0, n);
}

/** Number of missed questions across packs (for badges). */
export function countMissed(packs: Pack[], cards: Cards): number {
  return allQuestions(packs).filter((q) => cards[q.id] !== undefined && isMissed(cards[q.id])).length;
}

/** Number of cards due today across packs. */
export function countDue(packs: Pack[], cards: Cards, today: DayKey): number {
  return allQuestions(packs).filter((q) => {
    const card = cards[q.id];
    return card !== undefined && card.seen > 0 && isDue(card, today);
  }).length;
}

/** Suggested exam-simulator time limit in seconds (72 s per question). */
export function examTimeLimitSeconds(questionCount: number): number {
  return clampSize(questionCount) * 72;
}
