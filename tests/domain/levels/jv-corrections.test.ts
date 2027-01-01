/**
 * src/domain/levels/jv-corrections.ts: every sport's entries are of the shape their reader needs, and a game of a
 * school's other team filed as its JV's leaves that school's JV, over built games between the first schools of the
 * build's registry, as does another host and a score of part of the game. The other fixes (a second copy, another school of the same name, a date, a time, a score) are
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
      const { JV_CORRECTIONS, FRESHMAN_CORRECTIONS } = await import('../../../src/domain/levels/jv-corrections');
      const teams = await import('../../../src/catalog/teams/teams');
      const { LEAGUES } = await import('../../../src/catalog/leagues/leagues');
      const divisions = new Set(LEAGUES.flatMap((l) => l.divisions.map((d) => d.id)));
      for (const c of [JV_CORRECTIONS, FRESHMAN_CORRECTIONS]) {
        const copies = Object.entries(c.copies ?? {});
        const excluded = [...Object.keys(c.excludedContestIds), ...copies.map(([id]) => id)];
        const league = Object.entries(c.leagueGames ?? {});
        const others = [c.hostFixes, c.opponentFixes, c.dateMoves, c.timeFixes, c.scoreFixes, c.scoresWithheld].flatMap((entries) => Object.keys(entries ?? {}));
        for (const id of [...excluded, ...others]) expect(id).toMatch(GUID);
        // A copy names the row it repeats, which is no copy itself.
        for (const [id, { of }] of copies) expect([GUID.test(of), c.copies?.[of], of === id], id).toEqual([true, undefined, false]);
        expect(new Set(excluded).size).toBe(excluded.length);
        for (const [id] of league) expect(GUID.test(id) || SBLIVE_GAME.test(id), id).toBe(true);
        // A row left out is not also corrected.
        expect([...others, ...league.map(([id]) => id)].filter((id) => excluded.includes(id))).toEqual([]);
        for (const id of Object.keys(c.excludedSbliveGameIds ?? {})) expect(id).toMatch(/^\d+$/);
        for (const reason of [...Object.values(c.excludedContestIds), ...copies.map(([, copy]) => copy.reason), ...Object.values(c.excludedSbliveGameIds ?? {})]) expect(reason).not.toBe('');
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
        for (const [id, fix] of Object.entries(c.hostFixes ?? {})) {
          // Two schools, one of them in the build's registry, as an address names them.
          expect(fix.home, id).not.toBe(fix.wrongHome);
          for (const slug of [fix.home, fix.wrongHome]) expect(slug, id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
          expect([fix.home, fix.wrongHome].some((slug) => teams.getTeamBySlug(slug) !== undefined), id).toBe(true);
        }
        for (const [id, { maxpreps }] of Object.entries(c.scoresWithheld ?? {})) expect(maxpreps.every((n) => Number.isInteger(n) && n >= 0), id).toBe(true);
        // The game page prints these sources as sentences, with its own full stop.
        for (const entries of [c.hostFixes, c.dateMoves, c.scoresWithheld]) {
          for (const [id, { source }] of Object.entries(entries ?? {})) expect(source, id).toMatch(/[^.]$/);
        }
      }
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});

describe('applyJvCorrections: another host, and a score of part of the game', () => {
  const [HOME, AWAY] = TEAMS;
  const none = { excludedContestIds: {}, opponentFixes: {} };
  const played = game({ home: HOME.slug, away: AWAY.slug, date: '2026-09-10', hs: 1, as: 3, official: null });
  const source = `The stream is on ${AWAY.name}’s NFHS channel`;
  const hostFixes = { [played.contestId]: { wrongHome: HOME.slug, home: AWAY.slug, source } };

  it('gives the game the host an entry names, before any other fix reads its sides', () => {
    const dateMoves = { [played.contestId]: { fromDateKey: '2026-09-10', dateKey: '2026-09-11', source: 'The league’s schedule has it on Sep 11' } };
    const r = applyJvCorrections([played], { ...none, hostFixes, dateMoves });
    expect([r.games[0].home.slug, r.games[0].away.slug, r.games[0].dateKey]).toEqual([AWAY.slug, HOME.slug, '2026-09-11']);
    expect(r.games[0].provenance).toMatchObject({ hostCorrection: { maxprepsHome: HOME.slug, source, url: null }, dateCorrection: { source: 'The league’s schedule has it on Sep 11' } });
    expect([r.hosted.map((h) => h.source), r.moved.length, r.unused]).toEqual([[source], 1, []]);
    expect(applyJvCorrections([r.games[0]], { ...none, hostFixes }).unused).toEqual([played.contestId]);
  });

  it('takes a final’s score off while MaxPreps still has the one the entry names', () => {
    const scoresWithheld = { [played.contestId]: { maxpreps: [1, 3] as const, source: 'MaxPreps’ score is of the first half' } };
    const r = applyJvCorrections([played], { ...none, scoresWithheld });
    expect(r.games[0]).toMatchObject({ status: 'score-pending', home: { score: null, result: null }, away: { score: null, result: null } });
    expect([r.withheld.map((w) => w.source), r.unused]).toEqual([['MaxPreps’ score is of the first half'], []]);
    const rescored = { ...played, home: { ...played.home, score: 2 } };
    const left = applyJvCorrections([rescored], { ...none, scoresWithheld });
    expect([left.games, left.withheld, left.unused]).toEqual([[rescored], [], [played.contestId]]);
  });
});

describe('applyJvCorrections: a copy of another row', () => {
  const [HOME, AWAY] = TEAMS;
  const row = game({ home: HOME.slug, away: AWAY.slug, date: '2026-09-10', status: 'scheduled' });
  const [kept, copy] = [{ ...row, contestId: 'kept' }, { ...row, contestId: 'copy' }];
  const config: JvCorrections = { excludedContestIds: {}, copies: { copy: { of: 'kept', reason: 'a second row' } }, opponentFixes: {} };

  it('is left out while the row it repeats is in the file', () => {
    const r = applyJvCorrections([kept, copy], config);
    expect([r.games, r.excluded, r.loneCopies, r.unused]).toEqual([[kept], [{ game: copy, reason: 'a second row' }], [], []]);
  });

  it('is the game once MaxPreps has deleted that row, and is named', () => {
    const r = applyJvCorrections([copy], config);
    expect([r.games, r.excluded, r.loneCopies, r.unused]).toEqual([[copy], [], ['copy'], []]);
    expect(applyJvCorrections([kept], config)).toMatchObject({ games: [kept], loneCopies: [], unused: ['copy'] });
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
