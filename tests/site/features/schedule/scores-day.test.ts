/**
 * `/scores/[date]` keeps the regions apart (DESIGN §24.3; owner decision, 2026-10-06): a NorCal block
 * (`#norcal`, h2 "Northern California"), then, only on a day that has one, the NorCal vs SoCal block
 * (`#between-regions`, in both regions' views), then the SoCal block (`#socal`), each region's league
 * groups and Non-league group inside it as strips (h3s); a region with no game keeps its block with one
 * sentence; the JV games split into `#jv` and `#jv-socal`; the date bar's counts are per region and the
 * description goes per region only when both regions have a game.
 *
 * DESIGN §33: a region block holds the day's groups once for every league (`data-scope="none"`, the
 * All tab) and once per league (`data-scope="<league>"`); the scope stylesheet shows one, so "each game
 * once" is asserted over the every-league copy (`everyLeague`).
 *
 * On the finished 2026 season (tests/support/helpers.ts stubFinal2026Snapshot): no corpus holds both regions' games on
 * one day, and a day with NorCal games, SoCal games and a NorCal vs SoCal game needs both. The JV games are
 * frozen beside it (tests/fixtures/field-hockey-2026-final/jv-august.json: data/field-hockey/jv.json as fetched
 * 2026-11-27, cut to its games before September with the si.com rows dropped and the counts restated, set through
 * SCVAL_JV), so a JV case is on an August day. The dates are found from the data (dateWhere), never hard-coded,
 * and only the shape is asserted; a case the frozen season does not hold fails naming it.
 *
 * The grouping itself (dayGroups, dayRegions) is tests/site/features/schedule/day-groups.test.ts, on built games.
 */

import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { longDate, parseLocal } from '../../../../src/core/dates';
import type { Game } from '../../../../src/model/game';
import { FINAL_2026_SNAPSHOT, stubFinal2026Snapshot } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';

stubFinal2026Snapshot();

type Data = Season;
type Day = typeof import('../../../../src/site/features/schedule/day-summary') & typeof import('../../../../src/site/features/schedule/day-groups');

let data: Data;
let day: Day;
let jvView: typeof import('../../../../src/site/features/levels/jv-view');
let teams: typeof import('../../../../src/catalog/teams/teams');
let levels: typeof import('../../../../src/site/words/level-words');
let renderDay: (date: string) => Promise<string>;
let describeDay: (date: string) => Promise<string>;

beforeAll(async () => {
  // After stubFinal2026Snapshot's own beforeAll (which resets the modules) and before src/store/levels/jv.ts is first read.
  vi.stubEnv('SCVAL_JV', path.join(path.dirname(FINAL_2026_SNAPSHOT), 'jv-august.json'));
  data = await importSeason();
  day = { ...(await import('../../../../src/site/features/schedule/day-summary')), ...(await import('../../../../src/site/features/schedule/day-groups')) };
  jvView = await import('../../../../src/site/features/levels/jv-view');
  teams = await import('../../../../src/catalog/teams/teams');
  levels = await import('../../../../src/site/words/level-words');
  const page = await import('../../../../app/scores/[date]/page');
  renderDay = async (date) =>
    renderToStaticMarkup((await page.default({ params: Promise.resolve({ date }) } as never)) as ReactElement);
  describeDay = async (date) => {
    const meta = await page.generateMetadata({ params: Promise.resolve({ date }) } as never);
    return String(meta.description);
  };
}, 600_000);

/** The first date whose day matches, or a failure naming the case the frozen season does not have. */
function dateWhere(what: string, test: (regions: ReturnType<Day['dayRegions']>, date: string) => boolean): string {
  const date = data.getGameDates().find((d) => test(day.dayRegions(data.getGames({ date: d })), d));
  expect(date, `tests/fixtures/field-hockey-2026-final: a date with ${what}`).toBeDefined();
  return date!;
}

/** The opening tag of the page's `<section … id="<id>" …>`. */
function sectionTag(html: string, id: string): string {
  const tag = html.match(new RegExp(`<section\\b[^>]*\\sid="${id}"[^>]*>`))?.[0];
  expect(tag, `app/scores/[date]/page.tsx: <section id="${id}">`).toBeDefined();
  return tag!;
}

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The page's slice from `id="<from>"` up to the next marker (or the JV blocks / the rail). */
function block(html: string, from: string, to: readonly string[]): string {
  const start = html.indexOf(`id="${from}"`);
  expect(start, `app/scores/[date]/page.tsx: id="${from}"`).toBeGreaterThan(-1);
  const ends = to.map((id) => html.indexOf(`id="${id}"`, start + 1)).filter((i) => i > -1);
  const close = html.indexOf('<aside class="sx-rail">', start);
  expect(close, 'src/site/features/schedule/ScoreRail.tsx: the rail closes the main column').toBeGreaterThan(-1);
  return html.slice(start, Math.min(...ends, close));
}

/**
 * A region block's every-league copy of the day (`<div data-scope="none" id="latest-every-league…">`), up
 * to the first league-scoped copy: what a reader with no league chosen sees of that region.
 */
function everyLeague(html: string, suffix: '' | '-socal'): string {
  const start = html.indexOf(`<div data-scope="none" id="latest-every-league${suffix}">`);
  expect(start, `src/site/features/schedule/ScoresRegionBlock.tsx: #latest-every-league${suffix}`).toBeGreaterThan(-1);
  const end = html.indexOf('<div data-scope="', start + 1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

const gameIn = (html: string, game: Game) => html.includes(`data-game="${game.contestId}"`);

describe('/scores/[date] by region (app/scores/[date]/page.tsx, src/site/features/schedule/day-summary.ts)', () => {
  it('places every game exactly once: one region block, or NorCal vs SoCal', () => {
    for (const date of data.getGameDates()) {
      const games = data.getGames({ date });
      const { regions, between } = day.dayRegions(games);
      expect(regions.map((r) => r.id)).toEqual(['norcal', 'socal']);
      const placed = [...regions.flatMap((r) => r.groups.flatMap((g) => g.games)), ...between].map((g) => g.contestId);
      expect(placed.length, `dayRegions ${date}`).toBe(games.length);
      expect(new Set(placed).size).toBe(games.length);
      for (const game of between) expect(game.countsFor, `${date} ${game.contestId}: a NorCal vs SoCal game is non-league`).toBeNull();
      for (const region of regions) {
        expect(region.withSide.length).toBe(region.games.length + between.length);
      }
    }
  });

  it('renders NorCal, then NorCal vs SoCal once, then SoCal, with the cross-region game in the middle block only', async () => {
    const date = dateWhere('games in both regions and a NorCal vs SoCal game', ({ regions, between }) =>
      between.length > 0 && regions.every((r) => r.games.length > 0),
    );
    const { regions, between } = day.dayRegions(data.getGames({ date }));
    const html = await renderDay(date);
    const at = (id: string) => html.indexOf(`id="${id}"`);
    expect(at('norcal')).toBeGreaterThan(-1);
    expect(at('norcal')).toBeLessThan(at('between-regions'));
    expect(at('between-regions')).toBeLessThan(at('socal'));
    expect(html.split('id="between-regions"').length - 1, 'one NorCal vs SoCal block').toBe(1);
    expect(sectionTag(html, 'norcal')).toContain('data-region-scope="norcal"');
    expect(sectionTag(html, 'socal')).toContain('data-region-scope="socal"');
    // Never region-scoped: the NorCal vs SoCal block is shown in both regions' views (it belongs to the All tab).
    expect(sectionTag(html, 'between-regions'), 'the NorCal vs SoCal block is shown in both views').toContain('data-scope="none"');
    expect(sectionTag(html, 'between-regions')).not.toContain('data-region-scope');

    const norcal = block(html, 'norcal', ['between-regions']);
    const middle = block(html, 'between-regions', ['socal']);
    const socal = block(html, 'socal', ['jv', 'jv-socal']);
    const norcalAll = everyLeague(html, '');
    const socalAll = everyLeague(html, '-socal');
    expect(textOf(norcal)).toContain('Northern California');
    expect(textOf(middle)).toContain('NorCal vs SoCal');
    expect(textOf(socal)).toContain('Southern California');
    const shown = norcalAll + middle + socalAll;
    for (const game of between) {
      expect(gameIn(middle, game), `${date} ${game.contestId} in NorCal vs SoCal`).toBe(true);
      expect(gameIn(norcalAll, game), `${date} ${game.contestId} not in NorCal`).toBe(false);
      expect(gameIn(socalAll, game), `${date} ${game.contestId} not in SoCal`).toBe(false);
      expect(shown.split(`data-game="${game.contestId}"`).length - 1).toBe(1);
    }
    // With no league chosen, every game of the day is listed exactly once.
    for (const game of data.getGames({ date })) {
      expect(shown.split(`data-game="${game.contestId}"`).length - 1, `${date} ${game.contestId} once`).toBe(1);
    }
    // A league's own copy lists the games with a side in that league, each once, and nothing else.
    for (const league of data.getLeagueSummaries()) {
      const start = html.indexOf(`<div data-scope="${league.id}">`);
      expect(start, `data-scope=${league.id}`).toBeGreaterThan(-1);
      // Up to whatever follows the copy: the next league's, the region's notes, the next block, the rail.
      const ends = ['<div data-scope="', '<p class="sx-note">', '<section id="', '<aside class="sx-rail">']
        .map((marker) => html.indexOf(marker, start + 1))
        .filter((i) => i > -1);
      const copy = html.slice(start, Math.min(...ends));
      const ids = [...copy.matchAll(/data-game="([^"]+)"/g)].map((m) => m[1]);
      const mine = data
        .getGames({ date })
        .filter((g) => [g.home.slug, g.away.slug].some((slug) => slug && data.getTeamBySlug(slug)?.league === league.id))
        .map((g) => g.contestId);
      expect([...ids].sort(), `${date} ${league.id} copy`).toEqual([...mine].sort());
    }
    for (const [region, slice, all] of [
      [regions[0], norcal, norcalAll],
      [regions[1], socal, socalAll],
    ] as const) {
      for (const game of region.games) expect(gameIn(all, game), `${date} ${game.contestId} in ${region.id}`).toBe(true);
      // The region heading is an h2; its league and Non-league groups are h3s (strips) under it.
      expect(slice).toMatch(new RegExp(`<h2[^>]*>${region.name}</h2>`));
      for (const group of region.groups) {
        expect(sectionTag(all, group.id), `${region.id} group ${group.id}`).toBeDefined();
        expect(all).toMatch(new RegExp(`<h3[^>]*>${escapeRe(group.name)}</h3>`));
      }
    }
  });

  it('keeps every id unique, NorCal’s as they were and SoCal’s repeats suffixed -socal', async () => {
    const date = dateWhere('Non-league games in both regions', ({ regions }) =>
      regions.every((r) => r.groups.some((g) => g.leagueId === null)),
    );
    const html = await renderDay(date);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const seen = new Set<string>();
    for (const id of ids) {
      expect(seen.has(id), `app/scores/[date]/page.tsx ${date}: duplicate id="${id}"`).toBe(false);
      seen.add(id);
    }
    expect(seen.has('non-league')).toBe(true);
    expect(seen.has('non-league-socal')).toBe(true);
    // Two "Non-league · n" sections must not share an accessible name with JS off.
    expect(html).toContain('aria-labelledby="non-league-socal-heading socal-heading"');
    expect(html).toContain('aria-labelledby="non-league-heading"');
  });

  it('says so in one sentence when a region has no game that day', async () => {
    const jvRows = (date: string, region: 'norcal' | 'socal') => jvView.buildDayJvView(date, region).rows.length;
    const socalOnly = dateWhere('SoCal games only, varsity and JV', ({ regions, between }, d) =>
      between.length === 0 && regions[0].games.length === 0 && jvRows(d, 'norcal') === 0,
    );
    const html = await renderDay(socalOnly);
    expect(textOf(block(html, 'norcal', ['socal']))).toContain('No Northern California games on this day.');
    expect(html.indexOf('id="norcal"'), 'the empty NorCal block still comes first').toBeLessThan(html.indexOf('id="socal"'));
    expect(html).not.toContain('id="between-regions"');

    const norcalOnly = dateWhere('NorCal games only, varsity and JV', ({ regions, between }, d) =>
      between.length === 0 && regions[1].games.length === 0 && jvRows(d, 'socal') === 0,
    );
    const one = await renderDay(norcalOnly);
    expect(textOf(block(one, 'socal', ['jv', 'jv-socal']))).toContain('No Southern California games on this day.');

    // A region with JV games but no varsity game says "varsity", never "no games" above its JV list.
    const jvOnly = dateWhere('NorCal JV games and no NorCal varsity game', ({ regions, between }, d) =>
      between.length === 0 && regions[0].games.length === 0 && jvRows(d, 'norcal') > 0,
    );
    const n = jvRows(jvOnly, 'norcal');
    const withJv = await renderDay(jvOnly);
    expect(textOf(block(withJv, 'norcal', ['socal']))).toContain(
      `No Northern California varsity games on this day; the JV ${n === 1 ? 'game is' : 'games are'} below.`,
    );
    expect(withJv.indexOf('id="jv"')).toBeGreaterThan(withJv.indexOf('id="norcal"'));
  });

  it('counts per region in the date bar, and in the description only when both regions have a game', async () => {
    /** The selected cell of a region's set of the date bar: its count line. */
    const selectedCount = (html: string, region: string): string | undefined =>
      html.match(
        new RegExp(
          `<li data-region-scope="${region}"><a class="sx-day" [^>]*aria-current="date"[^>]*>[^<]*<b>[^<]*</b> <small data-scope="none"[^>]*>([^<]*)</small>`,
        ),
      )?.[1];
    const both = dateWhere('games in both regions', ({ regions }) => regions.every((r) => r.withSide.length > 0));
    const games = data.getGames({ date: both });
    const { regions } = day.dayRegions(games);
    const html = await renderDay(both);
    for (const region of regions) {
      const n = region.withSide.length;
      // Plain text in the region's own cell (no badge): a NorCal vs SoCal game counts in both.
      expect(selectedCount(html, region.id), `src/site/features/schedule/DayNav.tsx ${both} ${region.id}`).toBe(
        `${n} ${n === 1 ? 'game' : 'games'}`,
      );
    }
    const description = await describeDay(both);
    expect(description).toMatch(/^Girls varsity field hockey on \w+day, \w+ \d+, 2026\. NorCal: \d+ games?[;.]/);
    expect(description.indexOf('NorCal: ')).toBeLessThan(description.indexOf(' SoCal: '));

    const one = dateWhere('games in one region only', ({ regions }) => regions.some((r) => r.withSide.length === 0));
    const oneGames = data.getGames({ date: one });
    const oneHtml = await renderDay(one);
    const { regions: oneRegions } = day.dayRegions(oneGames);
    for (const region of oneRegions) {
      const n = region.withSide.length;
      // The region that plays counts the whole day; the other region's selected cell says it has none.
      expect(selectedCount(oneHtml, region.id), `src/site/features/schedule/DayNav.tsx ${one} ${region.id}`).toBe(
        n === 0 ? 'No games' : `${n} ${n === 1 ? 'game' : 'games'}`,
      );
    }
    expect(oneHtml).not.toMatch(/(NorCal|SoCal): \d+ games?<\/span>/);
    expect(await describeDay(one), 'a one-region day keeps daySummary’s sentence').toBe(
      day.daySummary(oneGames, `${longDate(one)}, ${parseLocal(one).year}`).sentence,
    );
  });

  it('counts each league tab’s own games in the date bar, as the groups under it do', async () => {
    // The selected cell's count lines, by data-scope, in the given region's set of the bar.
    const selectedCounts = (html: string, region: string): Map<string, string> => {
      const cell = html.match(
        new RegExp(`<li data-region-scope="${region}"><a class="sx-day" [^>]*aria-current="date"[^>]*>(.*?)</a>`),
      )?.[1];
      expect(cell, `src/site/features/schedule/DayNav.tsx: the selected ${region} cell`).toBeDefined();
      return new Map([...cell!.matchAll(/<small data-scope="([^"]+)"[^>]*>([^<]*)<\/small>/g)].map((m) => [m[1], m[2]]));
    };
    const words = (n: number) => (n === 0 ? 'No games' : `${n} ${n === 1 ? 'game' : 'games'}`);
    // A day on which some league of a region has no game while the region has some.
    const date = dateWhere('a league with no game while its region has some', ({ regions }) =>
      regions.some(
        (r) =>
          r.withSide.length > 0 &&
          data.getLeagueSummaries(r.id).some((league) => day.gamesOfLeague(r.withSide, league.id).length === 0),
      ),
    );
    const html = await renderDay(date);
    for (const region of day.dayRegions(data.getGames({ date })).regions) {
      const counts = selectedCounts(html, region.id);
      expect(counts.get('none'), `${date} ${region.id} All tab`).toBe(words(region.withSide.length));
      for (const league of data.getLeagueSummaries(region.id)) {
        expect(counts.get(league.id), `${date} ${region.id} ${league.id} tab`).toBe(
          words(day.gamesOfLeague(region.withSide, league.id).length),
        );
      }
    }
  });

  it('renders a postseason event’s games under the event’s own strip, never as a league’s league games', async () => {
    const isEvent = (group: { id: string; leagueId: string | null }) => group.leagueId === null && group.id.startsWith('postseason-');
    const date = dateWhere('a postseason event’s group', ({ regions }) => regions.some((r) => r.groups.some(isEvent)));
    const html = await renderDay(date);
    for (const region of day.dayRegions(data.getGames({ date })).regions) {
      const all = everyLeague(html, region.id === 'norcal' ? '' : '-socal');
      for (const group of region.groups.filter(isEvent)) {
        const n = group.games.length;
        const start = all.indexOf(sectionTag(all, group.id));
        const strip = textOf(all.slice(start, all.indexOf('data-game="', start)));
        expect(strip, `${date} ${group.id}`).toContain(group.name);
        expect(strip).toContain(`${n} ${n === 1 ? 'game' : 'games'}`);
        for (const game of group.games) expect(gameIn(all, game), `${date} ${game.contestId} under ${group.id}`).toBe(true);
      }
    }
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size, 'unique ids').toBe(ids.length);
  });

  it('splits the JV games into #jv and #jv-socal, each region-scoped and omitted when empty', async () => {
    const jvRows = (date: string, region?: 'norcal' | 'socal') => jvView.buildDayJvView(date, region).rows.length;
    const date = dateWhere('JV games in both regions', (_, d) => jvRows(d, 'norcal') > 0 && jvRows(d, 'socal') > 0);
    const html = await renderDay(date);
    expect(sectionTag(html, 'jv')).toContain('data-region-scope="norcal"');
    expect(sectionTag(html, 'jv-socal')).toContain('data-region-scope="socal"');
    expect(html.indexOf('id="jv"')).toBeGreaterThan(html.indexOf('id="socal"'));
    expect(jvRows(date, 'norcal') + jvRows(date, 'socal')).toBe(jvRows(date));

    const socalJvOnly = dateWhere('JV games in SoCal only', (_, d) => jvRows(d, 'norcal') === 0 && jvRows(d, 'socal') > 0);
    const one = await renderDay(socalJvOnly);
    expect(one).not.toContain('id="jv"');
    expect(one).toContain('id="jv-socal"');
  });

  it('slices each JV block per league, so a league tab filters the JV games as it filters varsity', async () => {
    // A NorCal day where some league has JV games and another of the region's leagues has fewer than all.
    const norcal = data.getLeagueSummaries().filter((league) => league.region === 'norcal');
    const date = dateWhere('NorCal JV games not all in one league', (_, d) => {
      const all = jvView.buildDayJvView(d, 'norcal').rows.length;
      const per = norcal.map((league) => jvView.buildDayJvView(d, 'norcal', league.id).rows.length);
      return all > 0 && per.some((n) => n > 0) && per.some((n) => n < all);
    });
    const html = await renderDay(date);
    const start = html.indexOf('<section id="jv"');
    const section = html.slice(start, html.indexOf('</section>', start));
    const rowsIn = (scope: string) => {
      const at = section.indexOf(`<div data-scope="${scope}">`);
      expect(at, `#jv holds a data-scope="${scope}" slice`).toBeGreaterThan(-1);
      const next = section.indexOf('<div data-scope="', at + 1);
      return section.slice(at, next === -1 ? undefined : next).split('class="sx-game-link"').length - 1;
    };
    expect(rowsIn('none')).toBe(jvView.buildDayJvView(date, 'norcal').rows.length);
    for (const league of norcal) {
      const n = jvView.buildDayJvView(date, 'norcal', league.id).rows.length;
      expect(rowsIn(league.id), `${league.id}'s JV slice`).toBe(n);
      if (n === 0) expect(section).toContain(`No ${league.shortName} ${levels.SECOND_LEVEL.short} games on this day.`);
      for (const { game } of jvView.buildDayJvView(date, 'norcal', league.id).rows) {
        const leagues = [game.home, game.away].map((side) => (side.slug ? teams.getTeamBySlug(side.slug)?.league : undefined));
        expect(leagues).toContain(league.id);
      }
    }
  });
});
