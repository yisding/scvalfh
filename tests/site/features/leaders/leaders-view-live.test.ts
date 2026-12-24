/**
 * `src/site/features/leaders/leaders-view.ts` and the /leaders page over the COMMITTED data: the rules that must hold for
 * whatever the scheduled refresh writes. A player's number is the one in their team's player stats and a school's
 * record the one in its standings row; every board ranks with shared places inside its own region; the page draws
 * every row the view lists. Exact outcomes are tests/site/features/leaders/leaders-view.test.ts', over synthetic games and stats.
 *
 * Nothing here names a team, a count or a date of one season, and nothing needs a board to have rows: before the
 * first results, or before any coach has entered a stat, every loop passes over what there is.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import LeadersPage from '../../../../app/leaders/page';
import LeaderBoardTable from '../../../../src/site/features/leaders/LeaderBoardTable';
import { getEloBoard, getEloBoardForTeam } from '../../../../src/site/features/leaders/elo-board';
import { buildLeadersView } from '../../../../src/site/features/leaders/leaders-view';
import { AND_INDEPENDENTS_SHORT, LEAGUE_COUNT } from '../../../../src/site/words/league-words';
import { qualifyingMinimum } from '../../../../src/site/features/leaders/ranking';
import type { LeaderBoard } from '../../../../src/site/features/leaders/types';
import { statText } from '../../../../src/site/shared/players/stat-table';
import { buildRosterView } from '../../../../src/site/features/teams/roster-view';
import { positionWords } from '../../../../src/site/words/position-words';
import { getGames } from '../../../../src/store/season/games';
import { getStandingFor } from '../../../../src/store/season/standings';
import { getTeams } from '../../../../src/store/season/teams';
import { gradeWord } from '../../../../src/site/words/grade-word';
import { recordString } from '../../../../src/domain/games/record-words';
import { getPriorSeason } from '../../../../src/store/history/prior-season';
import { regionOf } from '../../../../src/catalog/leagues/leagues';
import { getAllPlayerStatsWithNotes } from '../../../../src/store/players/player-stats';
import { getEnrichedTeamRoster, shownNameOf } from '../../../../src/store/players/rosters';
import { getAdjustedScoring, getRatings } from '../../../../src/store/season/ratings';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { PLAYER_IDS, SCHOOL_IDS, eloMinOf, expectRanked, nc, said } from '../../../support/leader-boards';
import { textOf } from '../../../support/html-text';

describe('buildLeadersView — rules, over the committed data', () => {
  const view = buildLeadersView();
  // What the boards read: MaxPreps' numbers with the coaches' game notes added (src/domain/players/note-stats.ts).
  const stats = getAllPlayerStatsWithNotes();
  /** A board's id without its region suffix: the same board in either region. */
  const unsuffixed = (id: string) => id.replace(/-socal$/, '');
  const teamsOf = (region: string) => getTeams().filter((t) => regionOf(t.league) === region);

  it('builds one half per region, NorCal first, each with six player boards and seven school boards, the Elo board last', () => {
    expect(view.regions.map((r) => [r.region, r.shortName, r.idSuffix, r.schoolsId, r.playersId, r.leagueCount])).toEqual([
      ['norcal', 'NorCal', '', 'schools', 'players', 5],
      ['socal', 'SoCal', '-socal', 'schools-socal', 'players-socal', 4],
    ]);
    for (const r of view.regions) {
      expect(r.players.map((b) => b.id)).toEqual(PLAYER_IDS.map((id) => `${id}${r.idSuffix}`));
      expect(r.schools.map((b) => b.id)).toEqual(SCHOOL_IDS.map((id) => `${id}${r.idSuffix}`));
      const teams = teamsOf(r.region);
      expect(r.teamCount).toBe(teams.length);
      expect(r.statTeams).toBe(stats.filter((t) => t.players.length > 0 && teams.some((x) => x.slug === t.slug)).length);
    }
    expect(view.teamCount).toBe(getTeams().length);
    // One page renders both halves: every id is unique across them.
    const ids = view.regions.flatMap((r) => [r.schoolsId, r.playersId, ...r.players.map((b) => b.id), ...r.schools.map((b) => b.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ranks every board with shared places, keeps to its cap, and lists only its own region’s teams', () => {
    for (const r of view.regions) {
      const slugs = new Set(teamsOf(r.region).map((t) => t.slug));
      for (const board of [...r.players, ...r.schools]) {
        expectRanked(board);
        expect(board.columns[board.rankedBy], board.id).toBeDefined();
        // SoCal's boards also take the LA independents (DESIGN §24.9), named after the leagues,
        // except the league-record board: a team that plays no league games has no league record to rank.
        // Every board, the league record included: the independents' table is their league (DESIGN §29).
        const independents = r.independentCount > 0 ? ' and five independents' : '';
        expect(board.caption, board.id).toContain(
          `in all ${r.leagueCount === 5 ? 'five' : 'four'} ${r.shortName} leagues${independents}, this season`,
        );
        for (const row of [...board.rows, ...(board.extra?.rows ?? [])]) {
          expect(row.cells, `${board.id} ${row.key}`).toHaveLength(board.columns.length);
          expect(slugs.has(row.team.slug), `${board.id}: ${row.team.slug} is a ${r.shortName} team`).toBe(true);
        }
      }
    }
  });

  it("prints each player's number exactly as the team's player stats hold it, and only above 0", () => {
    const stat: Record<string, { block: 'field' | 'goalkeeping'; key: string }> = {
      'most-points': { block: 'field', key: 'points' },
      'player-goals': { block: 'field', key: 'goals' },
      'most-assists': { block: 'field', key: 'assists' },
      'most-saves': { block: 'goalkeeping', key: 'saves' },
      'most-clean-sheets': { block: 'goalkeeping', key: 'shutouts' },
    };
    for (const r of view.regions) {
      const regionSlugs = new Set(teamsOf(r.region).map((t) => t.slug));
      // The adjusted board ranks on points times a factor: its own test below.
      for (const board of r.players.filter((b) => unsuffixed(b.id) !== 'adjusted-points')) {
        const { block, key } = stat[unsuffixed(board.id)];
        const tracking = stats.filter(
          (t) => regionSlugs.has(t.slug) && t.players.length > 0 && (t.tracked[block] as string[]).includes(key),
        );
        expect(board.meta, board.id).toBe(`From ${tracking.length} ${tracking.length === 1 ? 'team' : 'teams'}`);
        [...board.rows, ...(board.extra?.rows ?? [])].forEach((row) => {
          const team = stats.find((t) => t.slug === row.team.slug)!;
          expect((team.tracked[block] as string[]).includes(key), `${board.id}: ${row.team.slug} tracks ${key}`).toBe(true);
          const player = team.players.find((p) => shownNameOf(p.fullName, team.slug) === row.name)!;
          expect(player, `${board.id}: ${row.name}`).toBeDefined();
          const value = (player[block] as Record<string, number | null> | null)?.[key] ?? null;
          expect(value, `${board.id}: ${row.name}`).toBeGreaterThan(0);
          expect(row.cells[board.rankedBy].text, `${board.id}: ${row.name}`).toBe(statText(value));
          // The player's own roster row (`#player-…`), or the stats section where no row joins.
          expect(row.team.href, row.name).toMatch(new RegExp(`^/teams/${row.team.slug}#player-`));
        });
      }
    }
  });

  it("prints each player's Elo-adjusted points as their points times their team's schedule factor, only past the Elo minimum", () => {
    const adjusted = getAdjustedScoring();
    for (const r of view.regions) {
      const board = r.players.find((b) => unsuffixed(b.id) === 'adjusted-points')!;
      // A schedule factor needs a counted game, even while the Elo board ranks last season's starts.
      const min = Math.max(1, eloMinOf(r.schools.find((b) => unsuffixed(b.id) === 'elo-rating')!.meta));
      expect(board.columns.map((c) => c.label)).toEqual(['Pts', '×', 'Adj']);
      const rows = [...board.rows, ...(board.extra?.rows ?? [])];
      for (const row of rows) {
        const team = stats.find((t) => t.slug === row.team.slug)!;
        const player = team.players.find((p) => shownNameOf(p.fullName, team.slug) === row.name)!;
        const a = adjusted.get(team.teamId)!;
        expect(a.games, row.team.slug).toBeGreaterThanOrEqual(min);
        const points = player.field!.points!;
        expect(row.cells.map((c) => c.text), row.name).toEqual([
          statText(points),
          a.factor.toFixed(2),
          // Adj is Pts times the × as printed, so the row's own arithmetic checks out.
          (Math.round(points * Number(a.factor.toFixed(2)) * 10) / 10).toFixed(1),
        ]);
        expect(Number(row.cells[2].text), row.name).toBeGreaterThan(0);
      }
    }
  });

  it("prints each school's Elo-adjusted goals per game over the games its Elo rating counts, past that board's minimum", () => {
    const adjusted = getAdjustedScoring();
    for (const r of view.regions) {
      const board = r.schools.find((b) => unsuffixed(b.id) === 'adjusted-goals')!;
      const elo = r.schools.find((b) => unsuffixed(b.id) === 'elo-rating')!;
      // The Elo board's minimum, but never below 1: a team that has not played has no goals to adjust.
      const min = Math.max(1, eloMinOf(elo.meta));
      expect(board.meta).toBe(`At least ${min} game${min === 1 ? '' : 's'}`);
      expect(board.columns.map((c) => c.label)).toEqual(['GP', 'Avg', 'Adj']);
      for (const row of board.rows) {
        const a = adjusted.get(getTeamBySlug(row.team.slug)!.id)!;
        expect(a.games, row.team.slug).toBeGreaterThanOrEqual(min);
        expect(row.cells.map((c) => c.text), row.team.slug).toEqual([
          String(a.games),
          (a.goals / a.games).toFixed(2),
          (Math.round(a.perGame * 100) / 100).toFixed(2),
        ]);
      }
    }
  });

  it("prints each player's grade and position exactly as the team page's roster has them, and links that row", () => {
    for (const board of view.regions.flatMap((r) => r.players)) {
      for (const row of [...board.rows, ...(board.extra?.rows ?? [])]) {
        const line = stats.find((t) => t.slug === row.team.slug)!.players.find((p) => shownNameOf(p.fullName, row.team.slug) === row.name)!;
        const rosterRow = getEnrichedTeamRoster(row.team.slug)!.players.find(
          (p) => line.athleteId !== null && p.athleteIds.includes(line.athleteId),
        );
        const expected = rosterRow
          ? [
              ...(rosterRow.grade !== null ? [gradeWord(rosterRow.grade)] : []),
              ...(rosterRow.positions.length > 0 ? [positionWords(rosterRow.positions)] : []),
            ]
          : [];
        expect(row.facts, `${board.id}: ${row.name}`).toEqual(expected);
        // The link opens the team page on the id its roster section gives that same player's row.
        const anchor = buildRosterView(row.team.slug)!.rows.find((r) => rosterRow !== undefined && r.key === rosterRow.key)?.anchor;
        expect(row.team.href, `${board.id}: ${row.name}`).toBe(`/teams/${row.team.slug}#${anchor ?? 'player-stats'}`);
      }
    }
  });

  it("prints each school's record as its standings row has it, and only for a school past its region's minimum", () => {
    const minOf = (board: LeaderBoard) => Number(/At least (\d+)/.exec(board.meta)![1]);
    for (const r of view.regions) {
      const record = r.schools.find((b) => unsuffixed(b.id) === 'best-record')!;
      const league = r.schools.find((b) => unsuffixed(b.id) === 'best-league-record')!;
      // The minimum is the region's: half the median of its own teams' games.
      const gps = teamsOf(r.region).map((t) => getStandingFor(t.slug)!.overall.gp);
      expect(minOf(record), r.region).toBe(qualifyingMinimum(gps).min);
      for (const row of record.rows) {
        const s = getStandingFor(row.team.slug)!;
        expect(row.cells[0].text, row.team.slug).toBe(recordString(s.overall));
        expect(s.overall.gp, row.team.slug).toBeGreaterThanOrEqual(minOf(record));
      }
      for (const row of league.rows) {
        const s = getStandingFor(row.team.slug)!;
        expect(row.cells[0].text, row.team.slug).toBe(recordString(s.computed));
        expect(s.computed.gp, row.team.slug).toBeGreaterThanOrEqual(minOf(league));
      }
    }
  });

  it('counts a school clean sheet from the finals, forfeits left out', () => {
    for (const board of view.regions.map((r) => r.schools.find((b) => unsuffixed(b.id) === 'school-clean-sheets')!)) {
      for (const row of board.rows) {
        const team = getTeamBySlug(row.team.slug)!;
        const shutouts = getGames({ teamId: team.slug, status: 'final' }).filter((g) => {
          const theirs = g.home.teamId === team.id ? g.away : g.home;
          return !g.isForfeit && theirs.score === 0;
        }).length;
        expect(row.cells[board.rankedBy].text, row.team.slug).toBe(String(shutouts));
      }
    }
  });

  it('prints each school’s Elo rating from the ONE table over every team, only past its region’s minimum, linking to its card', () => {
    const bySlug = new Map(getRatings().ratings.map((r) => [r.slug, r]));
    for (const r of view.regions) {
      const board = r.schools.find((b) => unsuffixed(b.id) === 'elo-rating')!;
      expect(board.id).toBe(`elo-rating${r.idSuffix}`);
      const min = eloMinOf(board.meta);
      expect(board.columns.map((c) => c.label)).toEqual(['GP', 'Elo']);
      for (const row of board.rows) {
        const rating = bySlug.get(row.team.slug)!;
        expect(row.cells.map((c) => c.text), row.team.slug).toEqual([String(rating.games), String(rating.elo)]);
        expect(rating.games, row.team.slug).toBeGreaterThanOrEqual(min);
        expect(row.team.href, row.team.slug).toBe(`/teams/${row.team.slug}#elo`);
      }
      // Every rated team of the region under the minimum is named in the region's notes, with its games.
      const slugs = new Set(teamsOf(r.region).map((t) => t.slug));
      const below = getRatings().ratings.filter((x) => slugs.has(x.slug) && x.games > 0 && x.games < min);
      const note = r.schoolNotes.find((n) => n.startsWith('The Elo-adjusted goals board and the Elo board need'));
      for (const x of below) expect(note, x.slug).toContain(`${getTeamBySlug(x.slug)!.name} (${x.games})`);
      // The bundled board each team page reads its place from is this one.
      expect(getEloBoard(r.region).board).toEqual(board);
      expect(said(board), r.region).toContain(view.crossRegion.sentence);
    }
  });

  it('counts the finals that link NorCal and SoCal at build time, this season and last', () => {
    const teams = getTeams();
    const region = new Map(teams.map((t) => [t.id, regionOf(t.league)]));
    const across = (a: string | null, b: string | null) => a !== null && b !== null && region.has(a) && region.has(b) && region.get(a) !== region.get(b);
    const thisSeason = getGames({ status: 'final' }).filter(
      (g) => !g.isForfeit && g.home.score !== null && g.away.score !== null && across(g.home.teamId, g.away.teamId),
    ).length;
    const lastSeason = getPriorSeason()!.games.filter((g) => across(g.homeId, g.awayId)).length;
    expect([view.crossRegion.thisSeason, view.crossRegion.lastSeason]).toEqual([thisSeason, lastSeason]);
    expect(view.crossRegion.sentence).toBe(
      `The ratings are on one scale across all nine leagues and the Southern Section’s five independents; comparisons between NorCal and SoCal rest on ${thisSeason} game${thisSeason === 1 ? '' : 's'} between the regions this season and ${lastSeason} last season, so treat them as rough.`,
    );
  });

  it('names every team of a region with no player stats, so no player board reads as all of them', () => {
    for (const r of view.regions) {
      const none = teamsOf(r.region).filter((t) => !stats.some((s) => s.slug === t.slug && s.players.length > 0));
      for (const team of none) expect(r.playerNotes[0], team.slug).toContain(team.name);
    }
  });

  it('starts the committed board from last season, and says so', () => {
    const board = nc(view).schools.find((b) => b.id === 'elo-rating')!;
    expect(said(board)).toContain(`started the season from its ${getPriorSeason().season} rating`);
  });
});

describe('the /leaders page, over the committed data', () => {
  it('renders each region’s two sections, NorCal first, the teams first in each, every board anchor in order', () => {
    // The page is app/leaders/page.tsx's (DESIGN-socal §2.4): both regions render, NorCal first (the reading
    // order with JavaScript off), each region's ids suffixed as buildLeadersView names them.
    const html = renderToStaticMarkup(LeadersPage());
    const view = buildLeadersView();
    const at = (id: string) => html.indexOf(`<section id="${id}"`);
    const order = view.regions.flatMap((r) => [
      r.schoolsId, ...r.schools.map((b) => b.id), r.playersId, ...r.players.map((b) => b.id),
    ]);
    expect(order.slice(0, 2)).toEqual(['schools', 'best-record']);
    for (const id of order) expect(at(id), id).toBeGreaterThanOrEqual(0);
    expect(order.map(at)).toEqual(order.map(at).sort((a, b) => a - b));
    // The tabs follow the sections: Teams, then Players.
    expect(html.indexOf('href="#schools"')).toBeLessThan(html.indexOf('href="#players"'));
    // Exactly one h1, and it is the page's name.
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Leaders<\/h1>/);
    // With JS off all four tabs show: each names its region to a screen reader, visible text first.
    for (const [id, words] of [
      ['schools', 'Teams, Northern California'],
      ['players', 'Players, Northern California'],
      ['schools-socal', 'Teams, Southern California'],
      ['players-socal', 'Players, Southern California'],
    ] as const) {
      const tab = html.match(new RegExp(`<a href="#${id}"[^>]*>([\\s\\S]*?)</a>`))![1];
      // textOf puts a space where each tag was: 'Teams , Southern California'.
      expect(textOf(tab).replace(/\s+/g, ' ').replace(/ ,/g, ',').trim(), `app/leaders/page.tsx #${id}`).toBe(words);
      expect(tab).toContain(`<span class="sr-only">${words.slice(words.indexOf(','))}</span>`);
    }
    // Each section is a region-scoped BLOCK and the grid is the element inside it (DESIGN §33, §5.8).
    for (const r of view.regions) {
      for (const id of [r.schoolsId, r.playersId]) {
        expect(html, id).toMatch(
          new RegExp(`<section id="${id}" data-region-scope="${r.region}" aria-label="[^"]+" class="sx-section[^"]*"><h2[^>]*>(Players|Teams)</h2><div class="sx-boards">`),
        );
      }
    }
  });

  it('shows every board at once in a grid: no index of boards, no notes, no method disclosure', () => {
    // DESIGN §33: the boards are a grid, so nothing needs a jump list; who qualifies, whose stats are
    // missing and how a rating is fitted are on /about, linked once at the end.
    const html = renderToStaticMarkup(LeadersPage());
    const view = buildLeadersView();
    for (const r of view.regions) {
      for (const b of [...r.schools, ...r.players]) {
        expect(html, b.id).not.toContain(`href="#${b.id}"`);
        // A strip carries no link; its one fact is the board's qualifier ("At least 9 games"), when it has one.
        const qualifier = /^At least /.test(b.meta) ? `<div class="sx-strip-end"><span>${b.meta}</span></div>` : '';
        expect(html, b.id).toContain(`<section id="${b.id}" class="sx-board min-w-0"><div class="sx-strip"><h3 class="m-0 text-lead text-ink">${b.title}</h3>${qualifier}</div>`);
        expect(html, b.id).not.toContain(b.note.replace(/&/g, '&amp;'));
      }
      if (r.lagging) expect(html).not.toContain(r.lagging.summary);
    }
    for (const gone of ['Who qualifies', 'Whose stats are here', 'How it’s worked out']) {
      expect(html, gone).not.toContain(gone);
    }
    // The only disclosures are the boards' own "Show all", all closed.
    expect(html).not.toContain('<details open');
    const summaries = [...html.matchAll(/<summary>(.*?)<\/summary>/g)].map((m) => m[1].replace(/<[^>]+>/g, '|'));
    // Both states' words, one shown at a time (globals.css `[data-when]`).
    for (const summary of summaries) expect(summary).toBe('|Show all| |Show fewer|');
    // Every row of every board is in the DOM: five above the disclosure, the rest inside it.
    for (const r of view.regions) {
      for (const b of [...r.schools, ...r.players]) {
        const start = html.indexOf(`<section id="${b.id}"`);
        const block = html.slice(start, html.indexOf('</section>', start));
        expect(block.match(/<tr class="relative" data-team-slug=/g)?.length ?? 0, b.id).toBe(b.rows.length + (b.extra?.rows.length ?? 0));
      }
    }
    expect(html, 'app/leaders/page.tsx method link').toContain('<a class="sx-action" href="/about#ratings">How ratings are calculated</a>');
  });

  it('keeps the long method in the view model, only on the boards that derive a number', () => {
    const view = buildLeadersView();
    for (const r of view.regions) {
      const withMethod = [...r.schools, ...r.players].filter((b) => b.method !== null).map((b) => b.id);
      expect(withMethod.sort(), r.region).toEqual(
        ['adjusted-goals', 'adjusted-points', 'elo-rating'].map((id) => `${id}${r.idSuffix}`).sort(),
      );
      const elo = r.schools.find((b) => b.id === `elo-rating${r.idSuffix}`)!;
      // The board itself prints neither (DESIGN §33: method text lives on /about).
      const html = renderToStaticMarkup(createElement(LeaderBoardTable, { board: elo }));
      expect(html).not.toContain('<summary>How it’s worked out</summary>');
      // The note says what the number means; the method how it is fitted.
      expect(elo.note).toContain('1500 is an average team');
      expect(elo.method).toContain('best explain each game’s goal margin');
    }
  });

  it('counts the leagues from config: nine and the independents on one Elo scale, five NorCal and four SoCal (and five independents) on the boards', () => {
    // The captions are each board list's accessible name (an attribute, so read from the markup).
    const html = renderToStaticMarkup(LeadersPage());
    expect(html, 'src/site/features/leaders/leaders-view.ts captions').toMatch(/players in all five NorCal leagues, this season/);
    expect(html, 'src/site/features/leaders/leaders-view.ts captions').toMatch(/schools in all five NorCal leagues, this season/);
    expect(html, 'src/site/features/leaders/leaders-view.ts captions').toMatch(/schools in all four SoCal leagues and five independents, this season/);
    const elo = buildLeadersView().regions[0].schools.find((b) => b.id === 'elo-rating')!;
    expect(`${elo.note} ${elo.method}`, 'src/site/features/leaders/leaders-view.ts Elo note').toContain('on one scale across all nine leagues and the Southern Section’s five independents');
    expect(html, 'src/site/features/leaders/leaders-view.ts').not.toMatch(/all (four|five) leagues|\bten leagues\b|\b10 leagues\b/);
    // The page title has no sub-label (DESIGN §33); the count's words are still built from config.
    expect(`All ${LEAGUE_COUNT} leagues${AND_INDEPENDENTS_SHORT}`, 'src/site/words/league-words.ts').toBe('All nine leagues and five independents');
    expect(textOf(html), 'app/leaders/page.tsx no eyebrow').not.toContain('All nine leagues');
  });

  it('gives a team page its own region’s bundled board', () => {
    for (const team of getTeams()) expect(getEloBoardForTeam(team), team.slug).toBe(getEloBoard(regionOf(team.league)));
    expect(getEloBoard('socal').board.id).toBe('elo-rating-socal');
  });
});
