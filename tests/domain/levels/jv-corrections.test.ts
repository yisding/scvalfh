/**
 * src/domain/levels/jv-corrections.ts: every sport's entries are of the shape their reader needs, and a game of a
 * school's other team filed as its JV's leaves that school's JV, over built games between the first schools of the
 * build's registry. The other fixes (a second copy, another school of the same name, a date, a time, a score) are
 * tests/store/levels/jv.test.ts's.
 */
import { describe, expect, it, vi } from 'vitest';

import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { TEAMS } from '../../../src/catalog/teams/teams';
import { NON_JV_OPPONENT_ID } from '../../../src/domain/games/cross-level';
import { applyJvCorrections, applyNotJvSides, type JvCorrections } from '../../../src/domain/levels/jv-corrections';
import { withoutPlaceholderCopies } from '../../../src/domain/levels/level-rows';
import { game } from '../../support/game-builder';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A game si.com alone has: classified after the merge, so a league entry may name one. */
const SBLIVE_GAME = /^sblive:\d+$/;

describe.each(SPORT_IDS)('the entries of %s', (sport) => {
  it('name a contest by its id, a registry school and a division of the build, and give a reason', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    try {
      const { JV_CORRECTIONS: c } = await import('../../../src/domain/levels/jv-corrections');
      const teams = await import('../../../src/catalog/teams/teams');
      const { LEAGUES } = await import('../../../src/catalog/leagues/leagues');
      const divisions = new Set(LEAGUES.flatMap((l) => l.divisions.map((d) => d.id)));
      const excluded = Object.keys(c.excludedContestIds);
      const league = Object.entries(c.leagueGames ?? {});
      const others = [c.opponentFixes, c.dateMoves, c.timeFixes, c.scoreFixes].flatMap((entries) => Object.keys(entries ?? {}));
      for (const id of [...excluded, ...others]) expect(id).toMatch(GUID);
      for (const [id] of league) expect(GUID.test(id) || SBLIVE_GAME.test(id), id).toBe(true);
      // A row left out is not also corrected.
      expect([...others, ...league.map(([id]) => id)].filter((id) => excluded.includes(id))).toEqual([]);
      for (const id of Object.keys(c.excludedSbliveGameIds ?? {})) expect(id).toMatch(/^\d+$/);
      for (const reason of [...Object.values(c.excludedContestIds), ...Object.values(c.excludedSbliveGameIds ?? {})]) expect(reason).not.toBe('');
      const registryIds = new Set(teams.TEAMS.map((t) => t.id));
      for (const [id, fix] of Object.entries(c.opponentFixes)) {
        // The wrong team is another school's of the same name, or, with no slug, the school itself.
        expect(registryIds.has(fix.wrongTeamId), id).toBe(fix.slug === null);
        if (fix.slug !== null) expect(teams.getTeamBySlug(fix.slug), id).toBeDefined();
        // The game page prints the source as a sentence, with its own full stop.
        else expect(fix.source, id).toMatch(/[^.]$/);
      }
      for (const [id, named] of league) {
        expect(divisions.has(named.division), id).toBe(true);
        expect(named.source, id).not.toBe('');
      }
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});

describe('applyNotJvSides', () => {
  const [HOME, AWAY, OTHER] = TEAMS;
  const played = game({ home: HOME.slug, away: AWAY.slug, date: '2026-09-10', hs: 1, as: 3, official: null });
  const source = 'The school’s own JV schedule does not list this game: its freshman team played it';
  const config: JvCorrections = {
    excludedContestIds: {},
    opponentFixes: { [played.contestId]: { side: 'away', wrongTeamId: AWAY.id, slug: null, source } },
  };

  it('turns the side into MaxPreps’ “Non JV Opponent”, keeps the score, and says which school it was', () => {
    const { games, fixed, unused } = applyNotJvSides([played], config);
    expect(games[0]).toEqual({
      ...played,
      away: { teamId: NON_JV_OPPONENT_ID, slug: null, name: 'Non JV Opponent', score: 3, result: 'W' },
      leagueDivision: null,
      provenance: { ...played.provenance, levelCorrection: { maxprepsName: AWAY.name, source } },
    });
    expect(fixed).toEqual([{ game: games[0], source }]);
    expect(unused).toEqual([]);
  });

  it('is a step of its own: the corrections before the merge leave the school on the row, and do not call it unused', () => {
    const before = applyJvCorrections([played], config);
    expect([before.games, before.fixed, before.unused]).toEqual([[played], [], []]);
  });

  it('leaves alone a row MaxPreps has fixed, and reports its entry unused', () => {
    const already = applyNotJvSides([played], config).games[0];
    expect(applyNotJvSides([already], config)).toEqual({ games: [already], fixed: [], unused: [played.contestId] });
  });

  it('is no second copy of the other side’s JV game at another start', () => {
    const jvGame = { ...game({ home: HOME.slug, away: OTHER.slug, date: '2026-09-10', hs: 2, as: 2, official: null }), dateLocal: '2026-09-10T18:30:00' };
    const games = [...applyNotJvSides([played], config).games, jvGame];
    expect(withoutPlaceholderCopies(games).listed).toEqual(games);
  });
});
