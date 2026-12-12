import type { Pack } from '../types';
import { validatePack, validatePackSet } from '../validatePack';
import gk from '../../content/fixtures/cdl-general-knowledge.json';
import ab from '../../content/fixtures/cdl-air-brakes.json';

const general = gk as Pack;
const airBrakes = ab as Pack;

describe('fixture packs', () => {
  it('pass validatePack', () => {
    expect(validatePack(gk)).toEqual([]);
    expect(validatePack(ab)).toEqual([]);
  });
  it('pass validatePackSet together', () => {
    expect(validatePackSet([general, airBrakes])).toEqual([]);
  });
  it('general knowledge matches the brief', () => {
    expect(general.packId).toBe('cdl-general-knowledge');
    expect(general.free).toBe(true);
    expect(general.passMark).toBe(0.8);
    expect(general.examQuestionCount).toBe(10);
    expect(general.topics.length).toBeGreaterThanOrEqual(4);
    expect(general.questions.length).toBeGreaterThanOrEqual(24);
    for (const t of general.topics) expect(general.questions.some((q) => q.topicId === t.id)).toBe(true);
  });
  it('air brakes matches the brief', () => {
    expect(airBrakes.packId).toBe('cdl-air-brakes');
    expect(airBrakes.free).toBe(false);
    expect(airBrakes.passMark).toBe(0.8);
    expect(airBrakes.examQuestionCount).toBe(6);
    expect(airBrakes.topics.length).toBeGreaterThanOrEqual(2);
    expect(airBrakes.questions.length).toBeGreaterThanOrEqual(8);
  });
  it.each([[general, 'gkfx-'], [airBrakes, 'abfx-']] as const)('%# uses the id scheme, sources and varied answers', (pack, prefix) => {
    pack.questions.forEach((q, i) => {
      expect(q.id).toBe(`${prefix}${String(i + 1).padStart(4, '0')}`);
      // Team B's schema (content/schema/pack.schema.json) requires ^[a-z0-9]+-[0-9]{4}$.
      expect(q.id).toMatch(/^[a-z0-9]+-[0-9]{4}$/);
      expect(q.source).toMatch(/^CDL Manual section \d+(\.\d+)*$/);
    });
    const positions = new Set(pack.questions.map((q) => q.answerIndex));
    expect(positions.size).toBeGreaterThanOrEqual(3);
  });
});
