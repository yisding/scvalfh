/**
 * The schedule and scores pages (DESIGN §15.2, §33): league scoping (`/schedule/<league>`), `/schedule` as the Scores
 * page for today (date bar, calendar anchors, region and league scopes), the `ScheduleFilters` props per league, the
 * timeline rail's chips and the fixture statuses. A day's grouping (`/scores/[date]`) is
 * tests/site/features/schedule/day-groups.test.ts and tests/site/features/schedule/scores-day.test.ts.
 *
 * League-specific values run on the all-2026-10-02 CORPUS snapshot: SCVAL_SNAPSHOT is
 * set before src/store/season/ is imported (dynamic imports after `vi.resetModules()`). Every assertion
 * message names the module that produced the value.
 */

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { corpusSnapshotPath } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';

type Data = Season;
type Server = typeof import('../../../../src/site/shared/game-list/filter-data-server');

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Data;
let server: Server;
let Filters: typeof import('../../../../src/site/features/schedule/ScheduleFilters').ScheduleFilters;
let renderLeague: (league: string) => Promise<string>;
let renderIndex: () => Promise<string>;

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  data = await importSeason();
  server = await import('../../../../src/site/shared/game-list/filter-data-server');
  Filters = (await import('../../../../src/site/features/schedule/ScheduleFilters')).ScheduleFilters;
  const leaguePage = (await import('../../../../app/schedule/[league]/page')).default;
  const indexPage = (await import('../../../../app/schedule/page')).default;
  renderLeague = async (league) =>
    renderToStaticMarkup((await leaguePage({ params: Promise.resolve({ league }) } as never)) as ReactElement);
  renderIndex = async () => renderToStaticMarkup((await indexPage()) as ReactElement);
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

const leagueOfSlug = (slug: string | null) => (slug ? data.getTeamBySlug(slug)?.league : undefined);

describe('league scoping (/schedule/<league>)', () => {
  it('lists every game with a side in the league exactly once, and a cross-league game in both leagues', () => {
    const lists = new Map<string, string[]>();
    for (const id of data.getLeagueIds()) {
      const ids = data.getGamesByDate({ league: id }).flatMap((g) => g.games.map((x) => x.contestId));
      expect(new Set(ids).size, `src/store/season/games.ts getGamesByDate(${id}): duplicates`).toBe(ids.length);
      lists.set(id, ids);
      for (const g of data.getGames({ league: id })) {
        expect(
          [leagueOfSlug(g.home.slug), leagueOfSlug(g.away.slug)],
          `src/store/season/games.ts getGames({league:${id}}) ${g.contestId}`,
        ).toContain(id);
      }
    }
    const cross = data.getGames().filter((g) => {
      const a = leagueOfSlug(g.away.slug);
      const h = leagueOfSlug(g.home.slug);
      return a && h && a !== h;
    });
    for (const g of cross) {
      expect(lists.get(leagueOfSlug(g.away.slug)!), `cross-league ${g.contestId}`).toContain(g.contestId);
      expect(lists.get(leagueOfSlug(g.home.slug)!), `cross-league ${g.contestId}`).toContain(g.contestId);
    }
  });

  it('renders each of the league’s games once, tags the other league, and ends the rail with its own postseason', async () => {
    for (const id of data.getLeagueIds()) {
      const html = await renderLeague(id);
      const rendered = [...html.matchAll(/data-game="([^"]+)"/g)].map((m) => m[1]);
      const expected = data.getGames({ league: id }).map((g) => g.contestId);
      expect(rendered.length, `app/schedule/[league]/page.tsx ${id}: rows`).toBe(expected.length);
      expect(new Set(rendered)).toEqual(new Set(expected));
    }
    // The rail's last chip goes to the league's own postseason: a bracket page, or its card on /playoffs.
    const mcal = await renderLeague('mcal');
    expect(mcal, 'src/site/features/schedule/TimelineRail.tsx mcal chip').toContain('href="/playoffs/mcal"');
    expect(await renderLeague('scval'), 'src/site/features/schedule/TimelineRail.tsx scval chip').toContain('href="/playoffs#scval"');
    // The EAL's Super Regional publishes no bracket: the chip goes to its card on /playoffs.
    expect(await renderLeague('eal'), 'src/site/features/schedule/TimelineRail.tsx eal chip').toContain('href="/playoffs#eal"');
    // The title is the page's identity (DESIGN §33), with no article before the initialism ('a MCAL team' is wrong).
    expect(mcal, 'app/schedule/[league]/page.tsx h1').toMatch(/<h1[^>]*>MCAL schedule<\/h1>/);
    expect(mcal.split('<h1').length - 1, 'app/schedule/[league]/page.tsx: one h1').toBe(1);
    expect(textOf(mcal)).not.toMatch(/\ba (MCAL|SCVAL|BVAL|PCAL|EAL)\b/);
  });

  it('describes the season in counts that add up, the games with no score among them', async () => {
    const { leagueScheduleMetadata } = await import('../../../../src/site/features/schedule/pages/LeagueSchedulePage');
    const { todayScoresMetadata } = await import('../../../../src/site/features/schedule/today-scores-metadata');
    const descriptions = [todayScoresMetadata(), ...data.getLeagueIds().map((id) => leagueScheduleMetadata(id))].map((m) => String(m.description));
    let unreported = 0;
    for (const text of descriptions) {
      const [, total, rest] = text.match(/^(?:All )?(\d+) .*?: (.*?)(?:\. |$)/)!;
      const parts = [...rest.matchAll(/(\d+) (final score|with no score reported|still to come)/g)];
      expect(parts.reduce((n, part) => n + Number(part[1]), 0), text).toBe(Number(total));
      unreported += parts.filter((part) => part[2].startsWith('with')).length;
    }
    expect(unreported, 'the corpus has games with no score').toBeGreaterThan(0);
  });

  it('lands the Scores tab on a date group the league’s list lays out (src/store/season/games getScoresLandingDate)', async () => {
    // The all-2026-10-02 corpus predates the four Southern California leagues, which it carries as
    // "not fetched in this run" with no games, so a league with no game date in it has no landing
    // date to check. The five leagues the corpus does cover must all be checked.
    const covered = data.getLeagueIds().filter((id) => data.getGameDates({ league: id }).length > 0);
    expect(covered, 'corpus leagues with games').toEqual(expect.arrayContaining(['scval', 'bval', 'pcal', 'mcal', 'eal']));
    for (const id of covered) {
      const landing = data.getScoresLandingDate({ league: id });
      expect(landing, `src/store/season/games.ts getScoresLandingDate(${id})`).not.toBeNull();
      expect(data.getGameDates({ league: id }), `src/store/season/games.ts getScoresLandingDate(${id})`).toContain(landing);
      expect(landing, `src/store/season/games.ts getScoresLandingDate(${id})`).toBe(data.getLatestResultsDate({ league: id }));
      const html = await renderLeague(id);
      expect(html, `src/site/features/schedule/ScheduleList.tsx ${id}: #${landing}`).toContain(`id="${landing}"`);
      // What the tab links is the mark in that group, once.
      expect(html.split('id="latest"').length, id).toBe(2);
      expect(html.slice(0, html.indexOf('id="latest"')).match(/data-dategroup="([^"]+)"/g)!.at(-1), id).toBe(`data-dategroup="${landing}"`);
    }
  });
});

describe('ScheduleFilters props', () => {
  it('single-division leagues get no divisions and no division labels', () => {
    for (const id of ['pcal', 'mcal', 'eal']) {
      const summary = data.getLeagueSummary(id)!;
      const props = server.scheduleFilterProps(summary, data.getTeams({ league: id }));
      expect(props.divisions, `src/site/shared/game-list/filter-data-server.ts ${id}`).toEqual([]);
      expect(props.teams.every((t) => t.divisionLabel === null)).toBe(true);
      expect(props.teams.length).toBe(summary.teamCount);
      const html = renderToStaticMarkup(
        createElement(Filters, { ...props, counts: { total: 1, final: 1, upcoming: 0, pending: 0 }, listId: 'x' }),
      );
      expect(html, `src/site/features/schedule/ScheduleFilters.tsx ${id}: division select`).not.toContain('>Division<');
      expect(html, `src/site/features/schedule/ScheduleFilters.tsx ${id}: optgroup`).not.toContain('<optgroup');
    }
  });

  it('multi-division leagues get one optgroup per division and a division select', () => {
    const summary = data.getLeagueSummary('bval')!;
    const props = server.scheduleFilterProps(summary, data.getTeams({ league: 'bval' }));
    expect(props.divisions).toEqual([
      { id: 'mt-hamilton', label: 'Mt. Hamilton' },
      { id: 'santa-teresa', label: 'Santa Teresa' },
    ]);
    const html = renderToStaticMarkup(
      createElement(Filters, { ...props, counts: { total: 1, final: 1, upcoming: 0, pending: 0 }, listId: 'x' }),
    );
    expect(html).toContain('<optgroup label="Mt. Hamilton Division">');
    expect(html).toContain('<optgroup label="Santa Teresa Division">');
    expect(html).toContain('>Division<');
  });

  it('marks league games from countsFor', () => {
    for (const g of data.getGames()) {
      expect(server.gameFilterAttrs(g)['data-league'], `src/site/shared/game-list/filter-data-server.ts ${g.contestId}`).toBe(
        g.countsFor !== null ? '1' : '0',
      );
    }
  });
});

describe('/schedule: the Scores page for today (src/site/features/schedule/ScoreDay.tsx)', () => {
  it('carries id=YYYY-MM-DD for every game day, each linking its day page, in the calendar', async () => {
    const html = await renderIndex();
    for (const date of data.getGameDates()) {
      // The anchor IS the link to that day: an old /schedule#<date> link lands on it.
      const anchor = html.match(new RegExp(`<a\\b[^>]*\\sid="${date}"[^>]*>`))?.[0];
      expect(anchor, `src/site/features/schedule/SeasonCalendar.tsx #${date}`).toBeDefined();
      expect(anchor, `src/site/features/schedule/SeasonCalendar.tsx #${date} is the link`).toContain(`href="/scores/${date}"`);
    }
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i), 'app/schedule/page.tsx duplicate ids').toEqual([]);
  });

  it('is the day view for the snapshot’s own day: a hidden h1, the date bar with today selected, no date headline', async () => {
    const html = await renderIndex();
    const today = data.getToday();
    expect(html.split('<h1').length - 1, 'one h1').toBe(1);
    expect(textOf(html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)![0]).trim()).toMatch(/^Scores, \w+day, \w+ \d+$/);
    // Today's cell is the selected one in every region's set, reads "Today" and links to /.
    const cells = [...html.matchAll(/<a\b([^>]*\bclass="sx-day"[^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
      href: m[1].match(/ href="([^"]+)"/)?.[1],
      current: m[1].includes(' aria-current="date"'),
      today: m[1].includes(' data-today=""'),
      text: textOf(m[2]),
    }));
    const current = cells.filter((cell) => cell.current);
    // One selected cell per region's set.
    expect(current.length).toBe(2);
    for (const cell of current) {
      expect(cell, 'src/site/features/schedule/DayNav.tsx selected cell').toMatchObject({ href: '/', today: true });
      expect(cell.text).toContain('Today');
    }
    // Every other cell is a game day's own page.
    for (const cell of cells.filter((c) => !c.current)) expect(cell.href).toMatch(/^\/scores\/\d{4}-\d{2}-\d{2}$/);
    // Only the games of that day are listed (a game's row carries its contest id once per scope copy).
    const listed = new Set([...html.matchAll(/data-game="([^"]+)"/g)].map((m) => m[1]));
    expect(listed).toEqual(new Set(data.getGames({ date: today }).map((g) => g.contestId)));
    // The days before and after, each with its games: one of them may have no score yet, so none is called a result.
    const links = [...html.matchAll(/<ul[^>]*class="sx-linkrow"[\s\S]*?<\/ul>/g)].map((m) => textOf(m[0]));
    expect(links.join(' ')).toMatch(/: \d+ games?/);
    expect(links.join(' ')).not.toMatch(/: \d+ results?/);
  });

  it('keeps each region’s block apart and named, so the two copies never read the same with JS off', async () => {
    const html = await renderIndex();
    expect(html).toMatch(/<section id="norcal" data-region-scope="norcal" aria-labelledby="norcal-heading"/);
    expect(html).toMatch(/<section id="socal" data-region-scope="socal" aria-labelledby="socal-heading"/);
    expect(html).toMatch(/<h2 id="norcal-heading"[^>]*>Northern California<\/h2>/);
    expect(html).toMatch(/<h2 id="socal-heading"[^>]*>Southern California<\/h2>/);
    // No section is labelled by an id that does not exist, and no two labelled sections share a label.
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    const labels = [...html.matchAll(/<section[^>]* aria-labelledby="([^"]+)"/g)].map((m) => m[1]);
    for (const label of labels) for (const id of label.split(' ')) expect(ids.has(id), `aria-labelledby="${label}"`).toBe(true);
    expect(new Set(labels).size, 'unique section labels').toBe(labels.length);
    // The date bar walks each region's own game days: its cells and arrows are region-scoped.
    for (const region of ['norcal', 'socal']) {
      expect(html, `src/site/features/schedule/DayNav.tsx ${region} cells`).toContain(`<li data-region-scope="${region}">`);
      expect(html).toMatch(new RegExp(`class="sx-iconbtn"[^>]*data-region-scope="${region}"`));
    }
  });

  it('renders the league row and the region control, and one scope per league in the list and the rail', async () => {
    const html = await renderIndex();
    expect(html, 'app/schedule/page.tsx region control').toContain('data-region-option="socal"');
    expect(html).toContain('data-league-option="all"');
    // A flex or grid container is never itself region-scoped by a block that holds a jump target
    // (the deep-link rule would unset its layout).
    expect(html).not.toMatch(/<ul data-region-scope[^>]*grid/);
    for (const id of data.getLeagueIds()) {
      expect(html, `src/site/prefs/LeagueSwitcher.tsx ${id} tab`).toContain(`data-league-option="${id}"`);
      // The day's games for that league (or the sentence that it has none), and its standings in the rail.
      expect(html, `src/site/features/schedule/ScoresRegionBlock.tsx data-scope=${id}`).toContain(`<div data-scope="${id}">`);
      expect(html, `src/site/features/schedule/ScoreRail.tsx data-scope=${id}`).toMatch(
        new RegExp(`<section class="sx-section" data-scope="${id}" aria-labelledby="rail-${id}">`),
      );
    }
    // The every-league copies keep home's anchors.
    expect(html).toContain('<div data-scope="none" id="latest-every-league">');
    expect(html).toContain('<div data-scope="none" id="latest-every-league-socal">');
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i), 'app/schedule/page.tsx duplicate ids').toEqual([]);
  });
});

describe('the timeline rail’s today chip (src/site/features/schedule/TimelineRail.tsx)', () => {
  type Chip = { date: string; kind: string; href: string; label: string; sr: string; current: boolean };
  const chips = async (dates: string[], today: string): Promise<Chip[]> => {
    const { TimelineRail } = await import('../../../../src/site/features/schedule/TimelineRail');
    const html = renderToStaticMarkup(createElement(TimelineRail, { dates, today, leagueId: 'scval' }));
    // The attribute order href, data-rail-date, data-rail-kind, class is what ScheduleFilters and this test read.
    // A plain link (`sx-action`), no fill: today's is marked `aria-current="date"`, after the class.
    return [...html.matchAll(/<a href="#([^"]+)" data-rail-date="([^"]+)" data-rail-kind="([^"]+)" class="sx-action relative"( aria-current="date")?>([\s\S]*?)<\/a>/g)].map(
      (m) => ({
        href: m[1],
        date: m[2],
        kind: m[3],
        current: m[4] !== undefined,
        label: textOf(m[5].match(/data-rail-label="[^"]*">([^<]*)</)![1]),
        sr: textOf(m[5].match(/data-rail-sr="[^"]*">([^<]*)</)![1]),
      }),
    );
  };

  it('reads Today, marked current and first in the row, on a game day', async () => {
    const rail = await chips(['2026-09-01', '2026-10-06', '2026-10-30'], '2026-10-06');
    const today = rail.find((c) => c.kind === 'today')!;
    expect(today).toMatchObject({ date: '2026-10-06', href: '2026-10-06', label: 'Today', current: true });
    expect(today.sr).toBe('Today, Tuesday, October 6');
    // Today first (DESIGN §33), then the rest in date order; one row of links, no glyphs.
    expect(rail.map((c) => c.kind)).toEqual(['today', 'up', 'down']);
    expect(rail.map((c) => c.label)).toEqual(['Today', 'Sep 1', 'Oct 30']);
    // Hidden once the reader's clock is past the snapshot's day (src/site/features/schedule/day-behind.ts); no other
    // chip is.
    const { TimelineRail } = await import('../../../../src/site/features/schedule/TimelineRail');
    const html = renderToStaticMarkup(createElement(TimelineRail, { dates: ['2026-09-01', '2026-10-06', '2026-10-30'], today: '2026-10-06', leagueId: 'scval' }));
    expect([...html.matchAll(/<li data-day-current-only="">\s*<a [^>]*data-rail-kind="([^"]+)"/g)].map((m) => m[1])).toEqual(['today']);
    expect(html.split('data-day-current-only').length - 1).toBe(1);
  });

  it('reads Next on a day with no game, first in the row, aimed at the next game day, and keeps the month chip', async () => {
    const rail = await chips(['2026-09-01', '2026-10-01', '2026-10-13', '2026-10-30'], '2026-10-12');
    const next = rail.find((c) => c.kind === 'today')!;
    // `data-rail-date` stays today, so rail-targets.ts's `today` rule still measures from today.
    expect(next).toMatchObject({ date: '2026-10-12', href: '2026-10-13', label: 'Next', current: false });
    expect(next.sr).toBe('Next game day, Tuesday, October 13');
    expect(rail.map((c) => c.kind)).toEqual(['today', 'up', 'month', 'down']);
    // A Next chip on the month's first game day does not swallow the month's own chip.
    const onMonth = await chips(['2026-09-01', '2026-10-01', '2026-10-30'], '2026-09-30');
    expect(onMonth.map((c) => [c.kind, c.href])).toEqual([
      ['today', '2026-10-01'], ['up', '2026-09-01'], ['month', '2026-10-01'], ['down', '2026-10-30'],
    ]);
  });

  it('keeps the first-day chip when the next game day is the first, and drops the Next chip once none is left', async () => {
    const dates = ['2026-09-01', '2026-10-01', '2026-10-30'];
    const pre = await chips(dates, '2026-08-20');
    expect(pre.map((c) => [c.kind, c.href, c.label])).toEqual([
      ['today', '2026-09-01', 'Next'], ['up', '2026-09-01', 'Sep 1'], ['month', '2026-10-01', 'Oct'], ['down', '2026-10-30', 'Oct 30'],
    ]);
    const post = await chips(dates, '2026-11-02');
    expect(post.map((c) => c.kind)).toEqual(['up', 'month', 'down']);
  });
});

describe('Southern California schedule pages (DESIGN §24.3)', () => {
  it('the rail’s postseason chip: the Section’s playoffs for a San Diego league, none for the Sunset', async () => {
    // The rail itself, over two game days (it draws nothing for a league with no dates yet).
    const { TimelineRail } = await import('../../../../src/site/features/schedule/TimelineRail');
    const rail = (leagueId: string) =>
      renderToStaticMarkup(createElement(TimelineRail, { dates: ['2026-09-01', '2026-10-30'], today: '2026-10-06', leagueId }));
    const city = rail('city');
    expect(city, 'src/site/features/schedule/TimelineRail.tsx city chip').toContain('href="/playoffs#city"');
    expect(textOf(city)).toContain('Section playoffs Nov 2–14');
    expect(city).toContain('San Diego Section playoffs, Monday, November 2 to Saturday, November 14');
    const sunset = rail('sunset');
    expect(sunset, 'src/site/features/schedule/TimelineRail.tsx no Sunset chip').not.toContain('/playoffs');
    expect(textOf(sunset)).not.toMatch(/\bCCS\b|playoffs/);
  });

  it('a league page’s chips are its region’s leagues plus All', async () => {
    const html = await renderLeague('sunset');
    const nav = html.match(/<nav aria-label="Leagues"[\s\S]*?<\/nav>/)![0];
    const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([
      '/schedule', '/schedule/sunset', '/schedule/independents', '/schedule/city', '/schedule/north-county', '/schedule/metro',
    ]);
  });
});

describe('fixture status and slate records (UI pass, league-aware)', () => {
  it('an official fixture reads "Upcoming" on or after today and "No result" before it', async () => {
    const { OfficialFixtures } = await import('../../../../src/site/features/schedule/OfficialFixtures');
    const team = data.getTeams({ league: 'bval' })[0];
    const today = data.getToday();
    const fixture = (dateKey: string) => ({
      id: `${team.division}:${dateKey}:Somewhere@${team.slug}`,
      league: team.league,
      division: team.division,
      dateKey,
      time: null,
      awayName: 'Somewhere',
      homeName: team.name,
      awaySlug: null,
      homeSlug: team.slug,
      source: 'bval-docx' as const,
    });
    const render = (dateKey: string) =>
      textOf(
        renderToStaticMarkup(
          createElement(OfficialFixtures, { fixtures: [fixture(dateKey)], leagueId: team.league, today }),
        ),
      );
    const future = render('2099-10-30');
    expect(future, 'src/site/features/schedule/OfficialFixtures.tsx future').toContain('Upcoming');
    expect(future).toContain('On BVAL’s schedule only, not played yet');
    expect(future).not.toContain('No result');
    expect(future).not.toMatch(/not reported/i);
    expect(future).toContain('1 official BVAL fixture with no published result');
    const past = render('2000-09-01');
    expect(past, 'src/site/features/schedule/OfficialFixtures.tsx past').toContain('No result');
    expect(past).toContain('On BVAL’s schedule only, no result');
    expect(past).not.toContain('Upcoming');
  });

  it('an upcoming league game prints no pre-game record at all, so never 0-0-0', async () => {
    // DESIGN §33: a row is a status, two names (seed, star) and the scores. The league records of
    // an upcoming league game's teams are on the standings table.
    const { GameRow } = await import('../../../../src/site/shared/games/GameRow');
    const { recordWords } = await import('../../../../src/domain/games/record-words');
    const today = data.getToday();
    const upcoming = data
      .getGames()
      .filter((g) => g.status === 'scheduled' && g.dateKey >= today);
    const league = upcoming.find((g) => g.countsFor !== null);
    expect(league, 'corpus has an upcoming league game').toBeDefined();
    const html = renderToStaticMarkup(createElement(GameRow, { game: league! }));
    const text = textOf(html);
    let checked = 0;
    for (const side of [league!.away, league!.home]) {
      const standing = side.slug ? data.getStandingFor(side.slug) : undefined;
      if (standing?.hasReportedResults) {
        checked += 1;
        expect(html, `src/site/shared/games/GameRow.tsx records: ${side.slug}`).not.toContain(recordWords(standing.computed));
      }
    }
    expect(checked, 'a side with a record was checked').toBeGreaterThan(0);
    expect(html).not.toContain(' in league');
    // A record is three numbers; so is the date in a game link's slug and in a <time>, which are not on the page as
    // text.
    expect(text).not.toMatch(/\b\d+-\d+-\d+\b/);
    expect(text).not.toContain('0-0-0');
    const nonLeague = upcoming.find((g) => g.countsFor === null);
    if (nonLeague) {
      const nl = textOf(renderToStaticMarkup(createElement(GameRow, { game: nonLeague })));
      expect(nl, 'src/site/shared/games/GameRow.tsx: no records on a non-league game').not.toContain(' in league');
    }
  });
});
