/**
 * The host of a JV or freshman game where MaxPreps names the other school (src/domain/levels/level-hosts.ts), over built
 * games: the swap, the note it drops, the entries it reports unused, and the address each game had.
 */
import { describe, expect, it } from 'vitest';

import { applyLevelHosts, rehostedSlugs } from '../../../src/domain/levels/level-hosts';
import { assignGameSlugs } from '../../../src/domain/games/game-urls';
import type { Game } from '../../../src/model/game';
import { game } from '../../support/game-builder';

const source = 'The stream is on Los Gatos’ NFHS channel; MaxPreps lists it at Cupertino';
const row = game({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15', hs: 1, as: 2, official: null });
const fixes = { [row.contestId]: { wrongHome: 'cupertino', home: 'los-gatos', source } };
const slugsOf = (games: readonly Game[]) => {
  const by = assignGameSlugs(games, () => undefined);
  return (id: string) => by.get(id);
};

describe('applyLevelHosts', () => {
  it('swaps the sides with their scores, and keeps whom MaxPreps lists as host and on whose word it is wrong', () => {
    const { games, hosted, unused } = applyLevelHosts([row], fixes);
    expect(games[0].home).toEqual(row.away);
    expect(games[0].away).toEqual(row.home);
    expect(games[0].provenance.hostCorrection).toEqual({ maxprepsHome: 'cupertino', source, url: null });
    expect(hosted).toEqual([{ game: games[0], source }]);
    expect(unused).toEqual([]);
  });

  it('drops a venue note that names the host MaxPreps lists, and no other note', () => {
    const noted = (text: string) => applyLevelHosts([{ ...row, venue: { ...row.venue, text } }], fixes).games[0].venue.text;
    expect(noted('@ Cupertino High School Gym')).toBeNull();
    expect(noted('Helm Field')).toBe('Helm Field');
  });

  it('leaves alone a row MaxPreps has corrected, and reports its entry unused, as one with no row', () => {
    const corrected = applyLevelHosts([row], fixes).games[0];
    const { provenance: _, ...rest } = corrected;
    void _;
    const already: Game = { ...rest, provenance: row.provenance };
    expect(applyLevelHosts([already], fixes)).toEqual({ games: [already], hosted: [], unused: [row.contestId] });
    expect(applyLevelHosts([], fixes).unused).toEqual([row.contestId]);
  });

  it('names a school outside the registry by its name as the address has it', () => {
    const outside: Game = { ...row, home: { ...row.home, slug: null, teamId: 'x', name: 'Del Oro Academy' } };
    const fix = { [row.contestId]: { wrongHome: 'del-oro-academy', home: 'los-gatos', source } };
    expect(applyLevelHosts([outside], fix).games[0].home.slug).toBe('los-gatos');
  });
});

describe('rehostedSlugs', () => {
  it('gives the address each game had with MaxPreps’ sides, for a row MaxPreps has since corrected too', () => {
    const { games } = applyLevelHosts([row], fixes);
    const moved = { '2026-09-15-los-gatos-at-cupertino': '2026-09-15-cupertino-at-los-gatos' };
    expect(rehostedSlugs(games, slugsOf(games), fixes)).toEqual(moved);
    const corrected = [{ ...games[0], provenance: row.provenance }];
    expect(rehostedSlugs(corrected, slugsOf(corrected), fixes)).toEqual(moved);
  });

  it('gives none for a game still at the host the entry calls wrong, or no longer listed', () => {
    expect(rehostedSlugs([row], slugsOf([row]), fixes)).toEqual({});
    expect(rehostedSlugs([], () => undefined, fixes)).toEqual({});
  });
});
