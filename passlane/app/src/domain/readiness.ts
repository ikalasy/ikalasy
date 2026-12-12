// Readiness score per topic and pack. Pure, no framework imports.
import type { CardState, Pack, Question, Readiness, ReadinessBand } from './types';

type Cards = Record<string, CardState>;

function questionValue(card: CardState | undefined): number {
  if (!card || card.seen <= 0) return 0;
  if (!card.lastCorrect) return 0.15;
  return Math.min(1, 0.4 + 0.15 * card.box);
}

function readinessOf(questions: Question[], cards: Cards): Readiness {
  const total = questions.length;
  let sum = 0;
  let seen = 0;
  for (const q of questions) {
    const card = cards[q.id];
    if (card && card.seen > 0) seen++;
    sum += questionValue(card);
  }
  const score = total === 0 ? 0 : Math.max(0, Math.min(100, Math.round((sum / total) * 100)));
  return { score, band: bandFor(score, seen), seen, total };
}

/** Per question: unseen 0, last answer wrong 0.15, else min(1, 0.4 + 0.15*box); score = mean*100 rounded. */
export function topicReadiness(pack: Pack, topicId: string, cards: Cards): Readiness {
  return readinessOf(pack.questions.filter((q) => q.topicId === topicId), cards);
}

export function packReadiness(pack: Pack, cards: Cards): Readiness {
  return readinessOf(pack.questions, cards);
}

/** 0 seen -> notStarted; <70 building; <85 nearlyReady; else ready. */
export function bandFor(score: number, seen: number): ReadinessBand {
  if (seen <= 0) return 'notStarted';
  if (score < 70) return 'building';
  if (score < 85) return 'nearlyReady';
  return 'ready';
}

/** Honest labels, never a guarantee: 'Not started' | 'Building' | 'Nearly ready' | 'Ready to test'. */
export function bandLabel(band: ReadinessBand): string {
  switch (band) {
    case 'notStarted': return 'Not started';
    case 'building': return 'Building';
    case 'nearlyReady': return 'Nearly ready';
    case 'ready': return 'Ready to test';
    default: return 'Not started';
  }
}
