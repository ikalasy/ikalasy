import { buildContentIndex, contentSource, findQuestion, getFreePack, getPack, getPacks } from '../index';
import { RAW_PACKS } from '../generated';
import { validatePack, validatePackSet } from '../../domain/validatePack';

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
