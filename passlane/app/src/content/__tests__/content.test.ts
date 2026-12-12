import { buildContentIndex, contentSource, findQuestion, getFreePack, getPack, getPacks } from '../index';
import { RAW_PACKS } from '../generated';
import { validatePack, validatePackSet } from '../../domain/validatePack';
import { PACK_IDS } from '../../domain/plan';

describe('bundled content', () => {
  it('loads at least one pack and every loaded pack validates', () => {
    const packs = getPacks();
    expect(packs.length).toBeGreaterThan(0);
    for (const p of packs) expect(validatePack(p)).toEqual([]);
    expect(validatePackSet(packs)).toEqual([]);
  });

  it('every raw pack is valid (nothing silently dropped)', () => {
    expect(getPacks()).toHaveLength(RAW_PACKS.length);
  });

  it('puts general knowledge first and the rest by title', () => {
    const packs = getPacks();
    expect(packs[0].packId).toBe('cdl-general-knowledge');
    const rest = packs.slice(1).map((p) => p.title);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
  });

  it('has a free pack, which is general knowledge', () => {
    const free = getFreePack();
    expect(free.free).toBe(true);
    expect(free.packId).toBe('cdl-general-knowledge');
    expect(getPacks().filter((p) => p.free).map((p) => p.packId)).toEqual(['cdl-general-knowledge']);
  });

  it('getPack finds by id and returns undefined for unknown ids', () => {
    expect(getPack('cdl-general-knowledge')?.title).toBeTruthy();
    expect(getPack('nope')).toBeUndefined();
  });

  it('findQuestion returns the question and its pack', () => {
    for (const pack of getPacks()) {
      const q = pack.questions[0];
      const found = findQuestion(q.id);
      expect(found?.pack.packId).toBe(pack.packId);
      expect(found?.question).toBe(q);
    }
    expect(findQuestion('does-not-exist')).toBeUndefined();
  });

  it('reports its source', () => {
    expect(['bundled', 'fixture']).toContain(contentSource());
  });

  it('every bundled pack id is one the study plan knows (PACK_IDS in domain/plan.ts)', () => {
    const known = new Set<string>(Object.values(PACK_IDS));
    for (const p of getPacks()) expect(known.has(p.packId)).toBe(true);
  });

  it('question ids follow the content schema pattern and are unique across packs', () => {
    const seen = new Set<string>();
    for (const p of getPacks()) {
      for (const q of p.questions) {
        expect(q.id).toMatch(/^[a-z0-9]+-[0-9]{4}$/);
        expect(seen.has(q.id)).toBe(false);
        seen.add(q.id);
      }
    }
  });

  it('when bundled, matches content/packs/index.json (ids, free flag, question counts)', () => {
    if (contentSource() !== 'bundled') return;
    const index = require('../../../../content/packs/index.json') as {
      packId: string; free: boolean; questionCount: number;
    }[];
    const byId = new Map(getPacks().map((p) => [p.packId, p]));
    for (const entry of index) {
      const pack = byId.get(entry.packId);
      expect(pack).toBeDefined();
      expect(pack?.free).toBe(entry.free);
      expect(pack?.questions.length).toBe(entry.questionCount);
    }
    expect(index.map((e) => e.packId).sort()).toEqual(getPacks().map((p) => p.packId).sort());
  });
});

describe('buildContentIndex', () => {
  const good = getFreePack();

  it('drops invalid packs with a warning instead of throwing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const idx = buildContentIndex([{ packId: 'broken' }, good, 42]);
      expect(idx.packs.map((p) => p.packId)).toEqual([good.packId]);
      expect(warn).toHaveBeenCalled();
      expect(String(warn.mock.calls[0][0])).toContain('broken');
    } finally {
      warn.mockRestore();
    }
  });

  it('drops duplicate pack ids, keeping the first', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const idx = buildContentIndex([good, { ...good, title: 'Copy' }]);
      expect(idx.packs).toHaveLength(1);
      expect(idx.packs[0].title).toBe(good.title);
    } finally {
      warn.mockRestore();
    }
  });

  it('returns an empty index for no packs', () => {
    expect(buildContentIndex([]).packs).toEqual([]);
  });
});
