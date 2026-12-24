/**
 * The day page's pure half (src/site/features/schedule/day-summary.ts, src/site/features/schedule/scores-page-view.ts): how one
 * day's games are grouped (a league's group, a postseason event's, Non-league), split by region, ordered and
 * counted, and which cells the date bar shows. Every game is the shared builder's (tests/support/game-builder.ts), so no
 * snapshot is read; the rendered page is tests/site/features/schedule/scores-day.test.ts.
 *
 * The groups (final-09, 2026-10-29): a league's group counts league games and postseason games apart, and a
 * postseason game no league owns is filed under its event, never under "<league> · N league games".
 */

import { describe, expect, it } from 'vitest';

import {
  dayCardTitle,
  dayGroups,
  dayRegions,
  daySummary,
  groupsByStart,
  leaguesInvolved,
} from '../../../../src/site/features/schedule/day-summary';
import { dateBarView, dayCountWords } from '../../../../src/site/features/schedule/scores-page-view';
import { TEAMS } from '../../../../src/catalog/teams/teams';
import type { Game, PostseasonTag } from '../../../../src/model/game';
import { game } from '../../../support/game-builder';

/** Two teams of one division of `league`: a league game between them counts for that division's table. */
function pair(league: string, skip = 0): [string, string] {
  const members = TEAMS.filter((t) => t.league === league);
  const division = members[0].division;
  const [home, away] = members.filter((t) => t.division === division).slice(skip, skip + 2);
  return [home.slug, away.slug];
}

const leagueGame = (league: string, skip = 0): Game => {
  const [home, away] = pair(league, skip);
  return game({ home, away, hs: 2, as: 1 });
};

/** A final that counts for no table: the shape of every postseason game. */
const postseasonGame = (home: string, away: string, postseason: PostseasonTag, date = '2026-11-07'): Game =>
  game({ home, away, hs: 2, as: 1, date, league: false, official: null, postseason });

const CCS: PostseasonTag = { kind: 'ccs', leagueId: null, via: 'ccs-window' };
const SDS: PostseasonTag = { kind: 'section-playoffs', leagueId: null, via: 'section-postseason-window' };
const MCAL: PostseasonTag = { kind: 'mcal-tournament', leagueId: 'mcal', via: 'league-postseason-window' };

const kickers = (games: readonly Game[]) => dayGroups(games).map((g) => g.kicker);

describe('dayGroups: a day by league, then by event, then Non-league', () => {
  it('lists each game once, a league’s games under the league and the rest under Non-league, with real plurals', () => {
    const [scvalHome] = pair('scval');
    const [bvalHome] = pair('bval');
    const nonLeague = game({ home: scvalHome, away: bvalHome, hs: 1, as: 1, league: false });
    const games = [leagueGame('scval'), nonLeague, leagueGame('bval'), leagueGame('scval', 2)];
    const groups = dayGroups(games);
    expect(groups.map((g) => g.kicker)).toEqual(['SCVAL · 2 league games', 'BVAL · 1 league game', 'Non-league · 1']);
    expect(groups.map((g) => g.leagueId)).toEqual(['scval', 'bval', null]);
    const ids = groups.flatMap((g) => g.games.map((x) => x.contestId));
    expect([...ids].sort()).toEqual(games.map((g) => g.contestId).sort());
  });

  it('files an outside tournament’s game under the tournament, never under the league its two sides share', () => {
    // The tag names the shared league (two Sunset schools), so it is the kind, not a null leagueId, that routes it.
    const [home, away] = pair('sunset');
    const shared = postseasonGame(home, away, { kind: 'outside-tournament', leagueId: 'sunset', via: 'outside-tournament-window' });
    const [cityHome] = pair('city');
    const mixed = postseasonGame(cityHome, away, { kind: 'outside-tournament', leagueId: null, via: 'outside-tournament-window' });
    const groups = dayGroups([shared, mixed]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ leagueId: null, kicker: `${groups[0].name} · 2` });
    expect(groups[0].id).toMatch(/^postseason-/);
    expect(groups[0].name).not.toMatch(/Sunset|league/i);
  });

  it('counts a league’s own tournament as postseason games, not league games', () => {
    const [a, b, c, d] = [...pair('mcal'), ...pair('mcal', 2)];
    const semis = [postseasonGame(a, b, MCAL), postseasonGame(c, d, MCAL)];
    expect(kickers(semis)).toEqual(['MCAL · 2 postseason games']);
    expect(kickers(semis.slice(0, 1))).toEqual(['MCAL · 1 postseason game']);
  });

  it('says both when a league has both on one day, league clause first, and drops either at zero', () => {
    const league = [leagueGame('scval'), leagueGame('scval', 2)];
    const [home, away] = pair('scval');
    const crossover = postseasonGame(home, away, { kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' }, '2026-09-09');
    expect(kickers([...league, crossover])).toEqual(['SCVAL · 2 league games · 1 postseason game']);
    expect(kickers(league)).toEqual(['SCVAL · 2 league games']);
    expect(kickers([crossover])).toEqual(['SCVAL · 1 postseason game']);
  });

  it('files a section-playoffs game between two San Diego leagues under the Section’s playoffs, in the SoCal block', () => {
    const playoff = postseasonGame(pair('city')[0], pair('metro')[0], SDS);
    const [group] = dayGroups([playoff]);
    expect(group).toMatchObject({ kicker: 'San Diego Section playoffs · 1', id: 'postseason-san-diego-section-playoffs', leagueId: null });
    const [norcal, socal] = dayRegions([playoff]).regions;
    expect(socal.groups.map((g) => g.kicker)).toEqual(['San Diego Section playoffs · 1']);
    // SoCal's copy of an id NorCal's block could also hold is suffixed, so the page's ids stay unique.
    expect(socal.groups[0].id).toBe('postseason-san-diego-section-playoffs-socal');
    expect(norcal.groups).toEqual([]);
  });

  it('files a CCS game between two leagues under CCS, in the NorCal block', () => {
    const playoff = postseasonGame(pair('scval')[0], pair('bval')[0], CCS);
    expect(kickers([playoff])).toEqual(['CCS · 1']);
    const [norcal, socal] = dayRegions([playoff]).regions;
    expect(norcal.groups.map((g) => g.kicker)).toEqual(['CCS · 1']);
    expect(socal.groups).toEqual([]);
  });

  it('puts the events after the league groups and before Non-league, the CCS first', () => {
    const [scval, bval] = [pair('scval')[0], pair('bval')[0]];
    const ccs = () => postseasonGame(scval, bval, CCS);
    const nonLeague = postseasonGame(scval, bval, { kind: 'other', leagueId: null, via: 'contest-type-4' });
    const sds = postseasonGame(pair('city')[0], pair('metro')[0], SDS);
    expect(kickers([nonLeague, sds, ccs(), ccs(), postseasonGame(...pair('mcal'), MCAL)])).toEqual([
      'MCAL · 1 postseason game',
      'CCS · 2',
      'San Diego Section playoffs · 1',
      'Non-league · 1',
    ]);
  });
});

describe('dayRegions: one region block per game, or NorCal vs SoCal', () => {
  it('places every game once, and a game between the regions in neither block but in both regions’ counts', () => {
    const between = game({ home: pair('scval')[0], away: pair('sunset')[0], hs: 3, as: 0, league: false });
    const games = [leagueGame('scval'), leagueGame('sunset'), between, leagueGame('city')];
    const day = dayRegions(games);
    expect(day.regions.map((r) => r.id)).toEqual(['norcal', 'socal']);
    expect(day.between).toEqual([between]);
    const placed = [...day.regions.flatMap((r) => r.groups.flatMap((g) => g.games)), ...day.between].map((g) => g.contestId);
    expect([...placed].sort()).toEqual(games.map((g) => g.contestId).sort());
    expect(day.regions.map((r) => r.games.length)).toEqual([1, 2]);
    for (const region of day.regions) expect(region.withSide).toHaveLength(region.games.length + 1);
  });
});

describe('the day’s sentence and card title', () => {
  it('describes the day with no league name and titles the card with the league count', () => {
    const games = [leagueGame('scval'), leagueGame('scval', 2), leagueGame('bval')];
    expect(daySummary(games, 'Wednesday, September 9, 2026').sentence).toMatch(
      /^3 girls varsity field hockey games on Wednesday, September 9, 2026\./,
    );
    expect(leaguesInvolved(games)).toEqual(['scval', 'bval']);
    expect(dayCardTitle('Wed Sep 9', games)).toBe('Wed Sep 9 · 3 games in 2 leagues');
    expect(dayCardTitle('Wed Sep 9', games.slice(0, 1))).toBe('Wed Sep 9 · 1 game in 1 league');
  });
});

describe('group order (groupsByStart)', () => {
  it('lists a day’s groups by first start time, and each group’s games in time order', () => {
    const at = (g: Game, time: string): Game => ({ ...g, dateLocal: `${g.dateKey}T${time}:00` });
    const ccs = () => postseasonGame(pair('scval')[0], pair('bval')[0], CCS);
    const mcalLate = at(postseasonGame(...pair('mcal'), MCAL), '18:00');
    const ccsLate = at(ccs(), '16:00');
    const ccsEarly = at(ccs(), '10:00');
    const games = [mcalLate, ccsLate, ccsEarly];
    // dayGroups keeps its own order (leagues, then events); the page's order is by first start time.
    expect(dayGroups(games).map((g) => g.name)).toEqual(['MCAL', 'CCS']);
    const ordered = groupsByStart(dayGroups(games));
    expect(ordered.map((g) => g.name)).toEqual(['CCS', 'MCAL']);
    expect(ordered[0].games.map((g) => g.contestId)).toEqual([ccsEarly.contestId, ccsLate.contestId]);
  });
});

describe('the date bar’s cells (dateBarView, DESIGN §33)', () => {
  const DATES = ['2026-09-01', '2026-09-03', '2026-09-05', '2026-09-08', '2026-09-10', '2026-09-12', '2026-09-15', '2026-09-17', '2026-09-19'];

  it('shows the selected day and the six game days nearest to it, three each side, in date order', () => {
    const view = dateBarView(DATES, '2026-09-10', '2026-09-10');
    expect(view.cells.map((c) => c.date)).toEqual(DATES.slice(1, 8));
    expect(view.cells.map((c) => c.far)).toEqual([2, 1, null, null, null, 1, 2]);
    expect(view.cells.filter((c) => c.current).map((c) => c.date)).toEqual(['2026-09-10']);
    expect(view.cells.filter((c) => c.today).map((c) => c.date)).toEqual(['2026-09-10']);
    expect([view.previous, view.next]).toEqual(['2026-09-08', '2026-09-12']);
  });

  it('slides toward the side that has days left at either end of the season', () => {
    const first = dateBarView(DATES, '2026-09-01', '2026-09-10');
    expect(first.cells.map((c) => c.date)).toEqual(DATES.slice(0, 7));
    expect(first.previous).toBeNull();
    // The nearest two are the ones a phone shows beside the selected cell.
    expect(first.cells.map((c) => c.far)).toEqual([null, null, null, 1, 1, 2, 2]);
    const last = dateBarView(DATES, '2026-09-19', '2026-09-10');
    expect(last.cells.map((c) => c.date)).toEqual(DATES.slice(2));
    expect(last.next).toBeNull();
    expect(last.cells.map((c) => c.far)).toEqual([2, 2, 1, 1, null, null, null]);
  });

  it('keeps the selected day as a cell when it is not a game day (today on an off day)', () => {
    const view = dateBarView(DATES, '2026-09-11', '2026-09-11');
    expect(view.cells.map((c) => c.date)).toEqual(['2026-09-05', '2026-09-08', '2026-09-10', '2026-09-11', '2026-09-12', '2026-09-15', '2026-09-17']);
    expect(view.cells.find((c) => c.current)).toMatchObject({ date: '2026-09-11', today: true, far: null });
  });

  it('counts a day’s games in words, a game in progress at the last refresh among them (there is no live count)', () => {
    expect(dayCountWords([])).toBe('No games');
    expect(dayCountWords([{ status: 'final' }])).toBe('1 game');
    expect(dayCountWords([{ status: 'final' }, { status: 'scheduled' }])).toBe('2 games');
    expect(dayCountWords([{ status: 'live' }, { status: 'live' }, { status: 'final' }])).toBe('3 games');
  });
});
