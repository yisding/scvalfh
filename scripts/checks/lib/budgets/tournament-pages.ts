/**
 * The budgets of the tournaments' pages (DESIGN §57, §58), the national clubs' (§59) and the club rankings (§78), field
 * hockey's build only.
 * None has a baseline page, so each line is a multiple of `schedule`, the long list of games most of them are.
 *
 * A live event's lines are set on the larger of two builds: its file as committed, and the same file with every game
 * final and every placement side named. A schedule page grows with its scores; a hub shrinks as its "Up next" empties.
 */
import path from 'node:path';

import { HAS_CLUB_RANKINGS, HAS_CLUB_RESULTS, HAS_COLLEGE_RANKINGS, HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../../src/catalog/sports/features';
import { archiveEditionsOf } from '../../../../src/domain/tournaments/archive-editions';
import { TOURNAMENT_EDITIONS } from '../../../../src/domain/tournaments/editions';
import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { archiveDivisionParams } from '../../../../src/store/tournaments/archive';
import { readPastEditions } from '../../../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../../../src/store/tournaments/ranking-results';
import { PAGES_DIR } from '../built-pages';
import { PageWeights, htmlIn, isBuilt } from './page-weight';
import type { BudgetReport } from './report';

/**
 * One event's pages, each kind's multiple of `schedule`. The rows call them by the event's short name
 * (`/festival/clubs`), wherever they are under /tournaments.
 */
const EVENT_PAGES = {
  // 295 games.
  festival: { hub: 0.5, schedule: 0.6, clubs: 0.4, division: 0.4, team: 0.3 },
  // 730 games, 296 hidden follow cards on the hub.
  shootingstar: { hub: 0.8, schedule: 1.2, clubs: 0.5, division: 0.7, team: 0.3 },
  // 340 games, 136 teams.
  winterescape: { hub: 0.5, schedule: 0.7, clubs: 0.4, division: 0.7, team: 0.3 },
} as const;
type Event = keyof typeof EVENT_PAGES;

/**
 * The NITQ season (DESIGN §49.8, §74.4): its hub grows with every team qualified and every 1st v 1st result; a site's
 * lines hold the largest page of the kind across every posted site.
 */
const NITQ = { season: 0.4, hub: 0.4, schedule: 0.4, clubs: 0.3, division: 0.4, team: 0.3 } as const;

/**
 * The archive's (DESIGN §44, §58, §74.2): the events are over, so a page grows only when an edition is added. A division
 * page prints each game under what it decided and again in its teams' folded runs; an edition of one division is that
 * division's page, and weighed as one.
 */
const ARCHIVE = { index: 0.3, edition: 0.3, pastDivision: 0.8, rankingDivision: 0.7 } as const;

/**
 * The two lists of clubs (DESIGN §75.3) and a club's page (§74.3), which grows with every season it plays; one of this
 * site's clubs, at /clubs, has its players on it too.
 */
const CLUBS = { list: 0.3, club: 0.4 } as const;
const NATIONAL_CLUBS = { index: 0.4, club: 0.4 } as const;

/**
 * Every club's row, open row included, with those ranked last season alone (DESIGN §78): it grows as clubs play their
 * first games of the season.
 */
const RANKINGS = 1.1;
/** Every college team's row, open row included (DESIGN §83): some 280 teams whatever the day. */
const COLLEGE_RANKINGS = 1.2;

/** An address as a path in the build. */
const inBuild = (address: string) => address.slice(1);
/** schedule.html and clubs.html share the division pages' folder and are not division pages. */
const isDivision = (page: string) => !/(^|\/)(schedule|clubs)\.html$/.test(page);

function checkEventPages(pages: PageWeights, event: Event): void {
  const dir = inBuild(FESTIVAL_EVENTS[event].base);
  const { hub, schedule, clubs } = EVENT_PAGES[event];
  pages.html(`/${event}`, `${dir}.html`, hub, 'schedule');
  pages.html(`/${event}/schedule`, `${dir}/schedule.html`, schedule, 'schedule');
  pages.html(`/${event}/clubs`, `${dir}/clubs.html`, clubs, 'schedule');
}

function checkEventFamilies(pages: PageWeights, event: Event): void {
  const base = inBuild(FESTIVAL_EVENTS[event].base);
  const { division, team } = EVENT_PAGES[event];
  for (const [label, dir, what, times] of [
    [`/${event}/<division>`, base, 'division', division],
    [`/${event}/teams/<team>`, `${base}/teams`, 'team', team],
  ] as const) {
    const found = what === 'division' ? htmlIn(dir).filter(isDivision) : htmlIn(dir);
    pages.largest(label, found, times, 'schedule', `${path.join(PAGES_DIR, dir)} has no prerendered ${what} pages`, dir);
  }
}

function checkNitqPages(pages: PageWeights): void {
  pages.html('/nitq', `${inBuild(FESTIVAL_EVENTS.nitq.base)}.html`, NITQ.season, 'schedule');
  const sites = TOURNAMENT_EDITIONS.filter((e) => e.festivalKey?.startsWith('nitq/'))
    .map((e) => inBuild(e.path))
    .filter((site) => isBuilt(`${site}.html`));
  const under = (dir: string) => htmlIn(dir).map((f) => `${dir}/${f}`);
  for (const [label, all, times] of [
    ['/nitq/<site>', sites.map((s) => `${s}.html`), NITQ.hub],
    ['/nitq/<site>/schedule', sites.map((s) => `${s}/schedule.html`), NITQ.schedule],
    ['/nitq/<site>/clubs', sites.map((s) => `${s}/clubs.html`), NITQ.clubs],
    ['/nitq/<site>/<division>', sites.flatMap(under).filter(isDivision), NITQ.division],
    ['/nitq/<site>/teams/<team>', sites.flatMap((s) => under(`${s}/teams`)), NITQ.team],
  ] as const) {
    pages.largest(label, all.filter(isBuilt), times, 'schedule', `${PAGES_DIR} has no prerendered ${label} pages`);
  }
}

function checkArchivePages(pages: PageWeights): void {
  pages.html('/tournaments', 'tournaments.html', ARCHIVE.index, 'schedule');
  const root = path.resolve(import.meta.dirname, '..', '..', '..', '..');
  const editions = archiveEditionsOf(readPastEditions(root), readRankingEditions(root));
  const page = (e: (typeof editions)[number]) => `${inBuild(e.path)}.html`;
  const oneDivision = (e: (typeof editions)[number]) => archiveDivisionParams([e]).length === 0;
  const divisionsOf = (set: 'past' | 'ranking') =>
    editions
      .filter((e) => e.set === set)
      .flatMap((e) => (oneDivision(e) ? [page(e)] : archiveDivisionParams([e]).map((p) => `${inBuild(e.path)}/${p.division}.html`)));
  for (const [what, all, times] of [
    ['archived edition', editions.filter((e) => !oneDivision(e)).map(page), ARCHIVE.edition],
    ['past-results division', divisionsOf('past'), ARCHIVE.pastDivision],
    ['ranking-only division', divisionsOf('ranking'), ARCHIVE.rankingDivision],
  ] as const) {
    const found = all.filter(isBuilt);
    if (found.length !== all.length) pages.missing(`${PAGES_DIR} has ${found.length} of ${all.length} ${what} pages`);
    if (found.length > 0) pages.largest(what, found, times, 'schedule', '');
  }
}

function checkNationalClubPages(pages: PageWeights): void {
  pages.html('/clubs', 'clubs.html', CLUBS.list, 'schedule');
  pages.largest('/clubs/<club>', htmlIn('clubs'), CLUBS.club, 'schedule', `${path.join(PAGES_DIR, 'clubs')} has no prerendered club pages`, 'clubs');
  pages.html('/national-clubs', 'national-clubs.html', NATIONAL_CLUBS.index, 'schedule');
  const dir = 'national-clubs';
  pages.largest('/national-clubs/<club>', htmlIn(dir), NATIONAL_CLUBS.club, 'schedule', `${path.join(PAGES_DIR, dir)} has no prerendered club pages`, dir);
}

export function checkTournamentPages(report: BudgetReport): void {
  const pages = new PageWeights(report);
  if (HAS_FESTIVAL) {
    checkEventPages(pages, 'festival');
    checkEventPages(pages, 'shootingstar');
    checkNitqPages(pages);
    checkEventPages(pages, 'winterescape');
    checkEventFamilies(pages, 'festival');
    checkEventFamilies(pages, 'shootingstar');
    checkEventFamilies(pages, 'winterescape');
  }
  if (HAS_CLUB_RESULTS && HAS_FESTIVAL) checkArchivePages(pages);
  if (HAS_NATIONAL_CLUBS) checkNationalClubPages(pages);
  if (HAS_CLUB_RANKINGS) pages.html('/rankings', 'rankings.html', RANKINGS, 'schedule');
  if (HAS_COLLEGE_RANKINGS) pages.html('/college-rankings', 'college-rankings.html', COLLEGE_RANKINGS, 'schedule');
}
