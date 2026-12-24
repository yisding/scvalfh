/**
 * The pure rules of src/store/redirects/games.ts: which of a game's aliases get a next.config.ts redirect, and where an old
 * `official-` id leads. Every sport's committed snapshot is held to them in tests/refresh/game-aliases.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { legacyGameTarget, renamedGameRedirects } from '../../../src/store/redirects/games';

describe('src/store/redirects/games.ts', () => {
  it('renamedGameRedirects: a rule for an old slug and its card, none for a legacy id', () => {
    const side = (slug: string) => ({ slug, name: slug });
    const game = {
      contestId: '30e15701-fddc-4695-9f1c-148e19f58ca5', dateKey: '2026-10-13', dateUtc: '2026-10-13T23:00:00.000Z', site: 'home' as const,
      away: side('a'), home: side('b'), slug: '2026-10-13-a-at-b',
      aliases: ['2026-10-06-a-at-b', '30e15701-fddc-4695-9f1c-148e19f58ca5', 'sblive-1', 'official-2026-10-06-a-at-b'],
    };
    expect(renamedGameRedirects([game])).toEqual([
      { source: '/game/2026-10-06-a-at-b', destination: '/game/2026-10-13-a-at-b', permanent: true },
      { source: '/game/2026-10-06-a-at-b/opengraph-image', destination: '/game/2026-10-13-a-at-b/opengraph-image', permanent: true },
    ]);
    expect(renamedGameRedirects([{ ...game, aliases: undefined }])).toEqual([]);
  });

  it('legacyGameTarget: an official- id with no table entry leads to the segment without its prefix', () => {
    expect(legacyGameTarget('official-2031-01-02-a-at-b')).toBe('2031-01-02-a-at-b');
    expect(legacyGameTarget('official-nonsense')).toBeUndefined();
    expect(legacyGameTarget('2031-01-02-a-at-b'), 'a slug is not a legacy param').toBeUndefined();
    expect(legacyGameTarget('sblive-0')).toBeUndefined();
  });
});
