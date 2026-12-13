// Share card text. Pure.
export const APP_NAME = 'PassLane';
export const APP_LINK = 'https://play.google.com/store/apps/details?id=com.passlane.app';

/** Plain-text share message carrying score, topic, streak (omitted when 0), app name and link. */
export function buildShareMessage(a: { correct: number; total: number; title: string; streak: number; passed?: boolean }): string {
  const pct = a.total > 0 ? Math.round((a.correct / a.total) * 100) : 0;
  const score = `${a.correct}/${a.total} (${pct}%)`;
  let first: string;
  if (a.passed === true) first = `I passed a ${a.title} practice test with ${score} on ${APP_NAME}.`;
  else if (a.passed === false) first = `I scored ${score} on a ${a.title} practice test on ${APP_NAME}. Practicing until I'm ready.`;
  else first = `I scored ${score} on ${a.title} on ${APP_NAME}.`;
  const lines = [first];
  if (a.streak > 0) lines.push(`${a.streak}-day study streak.`);
  lines.push(`Practice for your CDL permit test: ${APP_LINK}`);
  return lines.join('\n');
}
