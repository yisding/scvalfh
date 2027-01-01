/**
 * The pure rules of src/store/redirects/games.ts: which of a game's aliases get a next.config.ts redirect, and where an old
 * `official-` id leads. Every sport's committed snapshot is held to them in tests/refresh/game-aliases.test.ts.
 */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { LEDGER_VIEW } from '../../../src/domain/corrections/ledger';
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

  it('storedGameAliases: a second row the ledger names leads to the game beside it, and is the game without it', async () => {
    const [second, kept] = Object.entries(LEDGER_VIEW.duplicates)[0];
    const side = (slug: string) => ({ slug, name: slug, teamId: slug });
    const row = (contestId: string, slug: string) => ({
      contestId, slug, aliases: [contestId], dateKey: '2026-10-13', dateUtc: '2026-10-13T23:00:00.000Z', site: 'home', away: side('a'), home: side('b'),
    });
    const targetIn = async (games: unknown[]) => {
      const file = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-aliases-')), 'snapshot.json');
      writeFileSync(file, JSON.stringify({ schemaVersion: 2, games }));
      vi.stubEnv('SCVAL_SNAPSHOT', file);
      vi.resetModules();
      try {
        return (await import('../../../src/store/redirects/games')).storedGameAliases().get(second);
      } finally {
        vi.unstubAllEnvs();
      }
    };
    expect(await targetIn([row(kept, 'the-game'), row(second, 'the-second-row')])).toBe('the-game');
    expect(await targetIn([row(second, 'the-second-row')])).toBe('the-second-row');
  });

  it('legacyGameTarget: an official- id with no table entry leads to the segment without its prefix', () => {
    expect(legacyGameTarget('official-2031-01-02-a-at-b')).toBe('2031-01-02-a-at-b');
    expect(legacyGameTarget('official-nonsense')).toBeUndefined();
    expect(legacyGameTarget('2031-01-02-a-at-b'), 'a slug is not a legacy param').toBeUndefined();
    expect(legacyGameTarget('sblive-0')).toBeUndefined();
  });
});
