/**
 * A club's one page, at /clubs/<club> or /national-clubs/<club> (src/site/features/tournaments/clubs/, DESIGN §74.1,
 * §74.3, §74.5, §75.1), over every club: what is Next and what is over is a question for the files, never a clock; a
 * title is a first place its source states; each of a club's teams is on the page once per event, with a record counted
 * here from the files; following is scoped to each event; and every link leads to a page, or an anchor on it, that this
 * build has.
 * Then a few clubs by name: SF Hawks, WC Eagles, Hayward Hawks and the two HTCs.
 *
 * What is expected is read from the committed files here, so a refresh changes both sides. Which team is whose, the
 * index and the links in are national-clubs-pages.test.ts; the address an archived team's name leads to is
 * tests/store/tournaments/club-pages.test.ts.
 */

import type { ReactElement } from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import AboutRoute from '../../../../app/about/page';
import ClubCalendarRoute from '../../../../app/club-calendar/page';
import ClubsIndexRoute from '../../../../app/clubs/page';
import ClubRoute, { generateStaticParams as clubParams } from '../../../../app/clubs/[slug]/page';
import NationalClubRoute, { generateStaticParams as nationalParams } from '../../../../app/national-clubs/[club]/page';
import NationalIndexRoute from '../../../../app/national-clubs/page';
import SchoolRoute, { generateStaticParams as schoolParams } from '../../../../app/teams/[slug]/page';
import EditionRoute, { generateStaticParams as editionParams } from '../../../../app/tournaments/[series]/[edition]/page';
import DivisionRoute, { generateStaticParams as divisionParams } from '../../../../app/tournaments/[series]/[edition]/[division]/page';
import EventClubsRoute, { generateStaticParams as eventClubsParams } from '../../../../app/tournaments/[series]/[edition]/clubs/page';
import TeamRoute, { generateStaticParams as teamParams } from '../../../../app/tournaments/[series]/[edition]/teams/[team]/page';
import TournamentsRoute from '../../../../app/tournaments/page';
import { lastDay } from '../../../../src/domain/clubs/club-events-schema';
import type { NationalClubPage, NationalTeam } from '../../../../src/domain/club-rating/national-club-teams';
import { archiveAddress, TOURNAMENT_EDITIONS } from '../../../../src/domain/tournaments/editions';
import type { FestivalFile, FestivalGame } from '../../../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON } from '../../../../src/domain/tournaments/nitq-season';
import type { PastDivision } from '../../../../src/domain/tournaments/past-results-schema';
import { FOLLOW_CONFIG, type FollowEventId } from '../../../../src/site/features/tournaments/event/event-follow-script';
import { TOURNAMENT_KINDS } from '../../../../src/domain/clubs/club-events-schema';
import { ClubTournaments } from '../../../../src/site/features/tournaments/clubs/ClubTournaments';
import { calendarTournaments, type NextLive } from '../../../../src/site/features/tournaments/clubs/club-next';
import { buildNationalClubView, type NationalClubView, type NationalViewDeps } from '../../../../src/site/features/tournaments/clubs/club-page-view';
import type { ClubTeamRow } from '../../../../src/site/features/tournaments/event/team-row';
import { placeWords } from '../../../../src/site/words/event-place';
import { getClubEventsFile, getClubEventsFor, getClubEventsForNational } from '../../../../src/store/clubs/club-events';
import { tournamentDataDay } from '../../../../src/store/tournaments/data-day';
import { getFestival, getNitqOfficial } from '../../../../src/store/tournaments/live-event-files';
import { nationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import { clubPagePath, getNationalClubPage, getNationalClubPages, hasNationalClubPage, siteClubsOfNational } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import { isClubPath, renderClubPage } from '../../../support/club-paths';
import { textOf } from '../../../support/html-text';
import { params } from '../../../support/tournament-routes';

const pages = getNationalClubPages();
const day = tournamentDataDay();
const calendar = getClubEventsFile();
const deps: NationalViewDeps = {
  club: (s) => getNationalClubs().clubs.find((c) => c.slug === s),
  hasPage: hasNationalClubPage,
  siteClub: (s) => siteClubsOfNational().get(s),
  day,
  calendarDay: calendar.capturedAt,
};
const viewOf = (slug: string, over: Partial<NationalViewDeps> = {}) => buildNationalClubView(getNationalClubPage(slug)!, { ...deps, ...over });

// The pages this build has, by address: a test asks `body` for one, which renders it once.

type Params = Record<string, string>;
const at = (list: () => unknown): (() => Set<string>) => {
  let set: Set<string> | null = null;
  return () => (set ??= new Set((list() as Params[]).map((p) => Object.values(p).join('/'))));
};
interface Family {
  path: RegExp;
  has: () => Set<string>;
  render: (parts: string[]) => ReactElement | Promise<ReactElement>;
}
const only = () => new Set(['']);
const run = (route: unknown, p: Params) => (route as (props: never) => ReactElement | Promise<ReactElement>)(params(p));
const FAMILIES: readonly Family[] = [
  { path: /^\/tournaments$/, has: only, render: () => createElement(TournamentsRoute) },
  { path: /^\/national-clubs$/, has: only, render: () => createElement(NationalIndexRoute) },
  { path: /^\/clubs$/, has: only, render: () => createElement(ClubsIndexRoute) },
  { path: /^\/about$/, has: only, render: () => createElement(AboutRoute) },
  { path: /^\/teams\/([^/]+)$/, has: at(schoolParams), render: ([slug]) => run(SchoolRoute, { slug: slug! }) },
  { path: /^\/club-calendar$/, has: only, render: () => createElement(ClubCalendarRoute) },
  { path: /^\/national-clubs\/([^/]+)$/, has: at(nationalParams), render: ([club]) => run(NationalClubRoute, { club: club! }) },
  { path: /^\/clubs\/([^/]+)$/, has: at(clubParams), render: ([slug]) => run(ClubRoute, { slug: slug! }) },
  { path: /^\/tournaments\/([^/]+)\/([^/]+)$/, has: at(editionParams), render: ([series, edition]) => run(EditionRoute, { series: series!, edition: edition! }) },
  { path: /^\/tournaments\/([^/]+)\/([^/]+)\/clubs$/, has: at(eventClubsParams), render: ([series, edition]) => run(EventClubsRoute, { series: series!, edition: edition! }) },
  {
    path: /^\/tournaments\/([^/]+)\/([^/]+)\/([^/]+)$/,
    has: at(divisionParams),
    render: ([series, edition, division]) => run(DivisionRoute, { series: series!, edition: edition!, division: division! }),
  },
  {
    path: /^\/tournaments\/([^/]+)\/([^/]+)\/teams\/([^/]+)$/,
    has: at(teamParams),
    render: ([series, edition, team]) => run(TeamRoute, { series: series!, edition: edition!, team: team! }),
  },
];
/** The family and parts of a path this build has a page at, or null. */
function routeOf(path: string): { family: Family; parts: string[] } | null {
  for (const family of FAMILIES) {
    const parts = family.path.exec(path)?.slice(1);
    if (parts && family.has().has(parts.join('/'))) return { family, parts };
  }
  return null;
}
const rendered = new Map<string, string>();
async function body(path: string): Promise<string> {
  let html = rendered.get(path);
  if (html === undefined) {
    const route = routeOf(path);
    if (!route) throw new Error(`no page at ${path}`);
    rendered.set(path, (html = renderToStaticMarkup(await route.family.render(route.parts))));
  }
  return html;
}
const idsOf = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
const linksOf = (html: string) => [...html.matchAll(/ href="(\/[^"]*|#[^"]*)"/g)].map((m) => m[1]!);

const views = new Map<string, NationalClubView>();
const html = new Map<string, string>();
beforeAll(async () => {
  for (const { club } of pages) {
    views.set(club.slug, viewOf(club.slug));
    html.set(club.slug, await body(clubPagePath(club.slug)));
  }
}, 300_000);

// What the files say, read here without the page's own code.

type Live = Extract<NationalTeam['team'], { kind: 'live' }>;
type Archived = Extract<NationalTeam['team'], { kind: 'archive' }>;
const teamsOf = (p: NationalClubPage) => [...p.own, ...p.squads.flatMap((s) => s.teams)].map((t) => t.team);
const liveOf = (p: NationalClubPage) => teamsOf(p).filter((t): t is Live => t.kind === 'live');
const archivedOf = (p: NationalClubPage) => teamsOf(p).filter((t): t is Archived => t.kind === 'archive');
/** Every game final, or its last day before the files' own. */
const isOver = (f: FestivalFile) => f.games.every((g) => g.status === 'final') || f.tournament.endDate < day;
/** Whether TourneyMachine has put the team in the game. */
const isIn = (g: FestivalGame, ids: ReadonlySet<string>) => g.sides.some((s) => s.teamId !== null && ids.has(s.teamId));
const rowsOf = (v: NationalClubView): ClubTeamRow[] => v.seasons.flatMap((s) => s.events.flatMap((e) => e.teams));

type Games = ReadonlyArray<{ score: readonly [number, number] | null; own: 0 | 1 }>;
/** '1-1-1': every game with a score, a level one a tie, an exhibition with the rest. */
function tally(games: Games): string | null {
  const r = [0, 0, 0];
  for (const { score, own } of games) if (score) r[score[own] > score[1 - own]! ? 0 : score[own] < score[1 - own]! ? 1 : 2]! += 1;
  return r.some((n) => n > 0) ? r.join('-') : null;
}
const archivedGames = (d: PastDivision, key: string): Games => d.games.filter((g) => g.sides.some((s) => s.team === key)).map((g) => ({ score: g.score, own: g.sides[0].team === key ? 0 : 1 }));
const liveGames = (f: FestivalFile, id: string): Games =>
  f.games.filter((g) => g.status === 'final' && isIn(g, new Set([id]))).map((g) => ({ score: g.score, own: g.sides[0].teamId === id ? 0 : 1 }));

describe('the season’s dates', () => {
  it('has the NIT’s days and town as its entry on the club calendar has them', () => {
    for (const [age, nit] of Object.entries(NITQ_SEASON.nit)) {
      const e = calendar.events.find((x) => x.id === nit.calendarId)!;
      expect(e, age).toBeDefined();
      expect([e.kind, e.start, lastDay(e), placeWords(e.place!)], age).toEqual(['national-event', nit.start, nit.end, nit.place]);
      expect(e.name, age).toContain('National Indoor Tournament');
    }
  });

  it('are judged by the newest day the files were read', () => {
    // A stamp at 02:45 UTC is the evening before in California.
    const read = liveEditions().map((e) => new Date(getFestival(e.festivalKey).fetchedAt).toLocaleDateString('sv', { timeZone: 'America/Los_Angeles' }));
    expect(day).toBe([calendar.capturedAt, ...read].sort().at(-1));
  });
});

describe('Next', () => {
  it('or a season has each event with its own pages here, never both: over when its games are, or its days', () => {
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const next = v.next.events.flatMap((e) => (e.kind === 'live' ? [e.key] : []));
      const seasons = v.seasons.flatMap((s) => s.events.flatMap((e) => (e.event ? [e.key] : [])));
      const live = [...new Set(liveOf(p).map((t) => t.edition))];
      expect(next.sort(), p.club.slug).toEqual(live.filter((e) => !isOver(getFestival(e.festivalKey))).map((e) => e.path).sort());
      expect(seasons.sort(), p.club.slug).toEqual(live.filter((e) => isOver(getFestival(e.festivalKey))).map((e) => e.path).sort());
    }
  });

  it('is soonest first, and gives the soonest event with a schedule its games, a later one a line a team', () => {
    for (const v of views.values()) {
      const starts = v.next.events.map((e) => e.start);
      expect(starts, v.slug).toEqual([...starts].sort());
      const live = v.next.events.filter((e): e is NextLive => e.kind === 'live');
      live.forEach((e, i) => expect(e.days !== null, `${v.slug} ${e.key}`).toBe(i === 0));
      for (const e of live.slice(1)) {
        for (const t of e.teams) expect(textOf(html.get(v.slug)!), `${v.slug} ${e.key}`).toContain(`${t.name} Following (${t.age}) ${t.words}`);
      }
    }
  });

  it('opens on the first day with a game to play, then the other days, each day’s games by start time and each once', () => {
    let ahead = 0;
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const first = v.next.events.find((e): e is NextLive => e.kind === 'live');
      if (!first) continue;
      ahead += 1;
      const teams = liveOf(p).filter((t) => t.edition.path === first.key);
      const file = new Map(getFestival(teams[0]!.edition.festivalKey).games.map((g) => [g.key, g]));
      const listed = first.days!.map((d) => ({ key: d.key, games: d.slots.flatMap((s) => s.rows.map((r) => file.get(r.key)!)) }));
      const keys = listed.flatMap((d) => d.games.map((g) => g.key));
      expect(new Set(keys).size, v.slug).toBe(keys.length);
      expect(first.games, v.slug).toBe(keys.length);
      // Every game TourneyMachine has put a team of the club in; one a finished pool puts it in may be there besides.
      const own = [...file.values()].filter((g) => isIn(g, new Set(teams.map((t) => t.teamId)))).map((g) => g.key);
      expect(own.filter((k) => !keys.includes(k)), v.slug).toEqual([]);
      for (const d of listed) {
        expect(d.games.map((g) => g.start.slice(0, 10)), v.slug).toEqual(d.games.map(() => d.key));
        const starts = d.games.map((g) => g.startUtc);
        expect(starts, `${v.slug} ${d.key}`).toEqual([...starts].sort());
      }
      const open = listed.filter((d) => d.games.some((g) => g.status !== 'final')).map((d) => d.key);
      if (open.length > 0) expect(listed[0]!.key, v.slug).toBe([...open].sort()[0]);
      const rest = listed.slice(1).map((d) => d.key);
      expect(rest, v.slug).toEqual([...rest].sort());
      expect(idsOf(html.get(v.slug)!), v.slug).toContain(first.anchor);
    }
    // Between events no club has a schedule ahead, and there is nothing to hold.
    expect(ahead > 0).toBe(liveEditions().some((e) => !isOver(getFestival(e.festivalKey))));
  });

  it('drops an event once the club’s own games there are final and none is to come, whatever others still play', () => {
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const next = new Set(v.next.events.flatMap((e) => (e.kind === 'live' ? [e.key] : [])));
      const byEvent = new Map<string, typeof entered>();
      const entered = liveOf(p);
      for (const t of entered) byEvent.set(t.edition.path, [...(byEvent.get(t.edition.path) ?? []), t]);
      for (const [path, teams] of byEvent) {
        const f = getFestival(teams[0]!.edition.festivalKey);
        const own = f.games.filter((g) => isIn(g, new Set(teams.map((t) => t.teamId))));
        const open = own.some((g) => g.status !== 'final');
        if (open && f.tournament.endDate >= day) expect(next.has(path), `${v.slug} ${path}`).toBe(true);
        // Left in Next with every game it has final: a game its place or a result still puts it in.
        const feeds = f.games.some((g) => g.kind === 'placement' && g.status !== 'final' && teams.some((t) => f.teams.find((x) => x.id === t.teamId)!.divisionKey === g.divisionKey));
        if (next.has(path)) expect(open || own.length === 0 || feeds, `${v.slug} ${path}`).toBe(true);
      }
    }
    // Between a site's two age groups: Brighton with one U16 game still to play is over for a club with no team in it.
    expect(views.get('sf-hawks')!.next.events.map((e) => e.key)).not.toContain('/tournaments/nitq-brighton/2027');
  });

  it('lists the NIT when a qualifier’s results or USA Field Hockey’s list put a team through, and no other time', () => {
    for (const p of pages) {
      for (const [age, nit] of Object.entries(NITQ_SEASON.nit)) {
        const e = views.get(p.club.slug)!.next.events.find((x) => x.key === nit.calendarId);
        if (nit.end < day) {
          expect(e, p.club.slug).toBeUndefined();
          continue;
        }
        const through = liveOf(p).flatMap((t) => {
          const f = getFestival(t.edition.festivalKey);
          const list = getNitqOfficial().lists.find((l) => l.tournamentId === f.tournament.id && l.age === age);
          const team = f.teams.find((x) => x.id === t.teamId)!;
          if (!list || f.divisions.find((d) => d.key === team.divisionKey)!.short.slice(0, 3) !== age) return [];
          return [{ name: team.name, on: list.teams.includes(team.name) }];
        });
        for (const t of through.filter((x) => x.on)) expect(e?.kind === 'dated' && e.teams.some((x) => x.name === t.name), `${p.club.slug} ${age} ${t.name}`).toBe(true);
        if (!e) continue;
        expect(e.kind).toBe('dated');
        // A team is there by a result of its own, which its row on the page states too.
        for (const t of (e as { teams: Array<{ slug: string; href: string }> }).teams) {
          const row = [...rowsOf(views.get(p.club.slug)!), ...views.get(p.club.slug)!.next.events.flatMap((x) => (x.kind === 'live' ? x.rows : []))].find((r) => r.href === t.href);
          expect(row?.status, `${p.club.slug} ${t.slug}`).toBe('Qualified for the NIT');
        }
      }
    }
  });

  it('lists the calendar’s tournaments of a club, with the day they were read, and none of its leagues or practices', () => {
    const nit = new Set(Object.values(NITQ_SEASON.nit).map((n) => n.calendarId));
    for (const v of views.values()) {
      const site = siteClubsOfNational().get(v.slug);
      const dated = v.next.events.filter((e) => e.kind === 'dated' && !nit.has(e.key));
      const plans = (site ? getClubEventsFor(site) : getClubEventsForNational(v.slug)).filter((e) => TOURNAMENT_KINDS.has(e.kind) && !nit.has(e.id));
      for (const e of dated) expect(plans.some((x) => x.id === e.key), `${v.slug} ${e.key}`).toBe(true);
      // One still ahead and missing has its own schedule here, which is listed from its file.
      for (const e of plans.filter((x) => x.start !== null && lastDay(x)! >= day && !dated.some((d) => d.key === x.id))) {
        expect(calendarTournaments([e], day), `${v.slug} ${e.id}`).toEqual([]);
        expect(TOURNAMENT_EDITIONS.find((x) => x.calendarId === e.id)?.state, `${v.slug} ${e.id}`).toBe('live');
      }
      expect(v.next.undated.map((e) => e.href), v.slug).toEqual(plans.filter((e) => e.start === null).map((e) => `/club-calendar#${e.id}`));
      expect(v.next.datesRead !== null, v.slug).toBe(dated.length + v.next.undated.length > 0);
      // A club with no team at a tournament here has one line in place of Next and the seasons (§82).
      const none = v.next.events.length + v.next.undated.length === 0 && v.teams > 0;
      expect(textOf(html.get(v.slug)!).includes('No upcoming event found for this club’s teams.'), v.slug).toBe(none);
    }
    for (const kind of ['league', 'play-day', 'pickup', 'pathway'] as const) expect(TOURNAMENT_KINDS.has(kind), kind).toBe(false);
  });
});

describe('what is over', () => {
  afterEach(() => vi.useRealTimers());

  it('never asks the clock: a page built years later from the same files is the same page', () => {
    vi.useFakeTimers({ now: new Date('2031-05-01T12:00:00Z') });
    for (const slug of ['wc-eagles', 'sf-hawks', 'hayward-hawks', 'rush-devils']) {
      expect(renderClubPage(slug) === html.get(slug), slug).toBe(true);
    }
  });

  it('leaves Next once the files are newer than its last day, results or none, and is in its season', () => {
    for (const p of pages) {
      const v = viewOf(p.club.slug, { day: '2099-01-01' });
      expect(v.next.events, v.slug).toEqual([]);
      const events = v.seasons.flatMap((s) => s.events);
      expect(events, v.slug).toHaveLength(v.events);
      expect(new Set(events.map((e) => e.key)).size, v.slug).toBe(v.events);
    }
  });
});

describe('Titles', () => {
  it('are every first place a source states for the club’s teams, a joint squad’s with them, and nothing else', () => {
    let titles = 0;
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const stated = archivedOf(p).filter((t) => t.division.placements.some((x) => x.place === 1 && x.team === t.teamKey));
      const shown = v.titles.flatMap((t) => t.years.flatMap((y) => y.titles.map((x) => ({ year: y.year, href: x.href }))));
      expect(shown.length, v.slug).toBe(stated.length);
      for (const { edition, division, teamKey } of stated) {
        const { path } = archiveAddress(edition);
        const link = shown.find((x) => x.href.startsWith(`${path}#`) || x.href.startsWith(`${path}/${division.slug}#`));
        expect(link?.href.endsWith(`#t-${teamKey}`), `${v.slug} ${edition.id} ${division.name}`).toBe(true);
        expect(link!.year, `${v.slug} ${edition.id}`).toBe((edition.end ?? edition.start).slice(0, 4));
      }
      // The same teams read "Champion" in their seasons, and no other team does.
      expect(rowsOf(v).flatMap((r) => (r.champion ? [r.href] : [])).sort(), v.slug).toEqual(shown.map((x) => x.href).sort());
      for (const r of rowsOf(v)) expect(r.outcome === 'Champion', `${v.slug} ${r.key}`).toBe(r.champion);
      expect(html.get(v.slug)!.includes('id="titles"'), v.slug).toBe(stated.length > 0);
      titles += stated.length;
    }
    expect(titles).toBeGreaterThan(50);
  });

  it('go to no winner of a lower flight, whose teams met no pool winner after the pools', () => {
    // An event can end in several knockouts, by pool place; TourneyMachine's one "Champion" line may be any of theirs.
    const lower: string[] = [];
    for (const p of pages) {
      for (const { edition, division: d, teamKey } of archivedOf(p)) {
        if (!d.placements.some((x) => x.place === 1 && x.team === teamKey)) continue;
        const flight = new Set([teamKey]);
        const games = d.games.filter((g) => g.stage !== 'pool').map((g) => g.sides.flatMap((x) => (x.team === null ? [] : [x.team])));
        for (let size = 0; size < flight.size; ) {
          size = flight.size;
          for (const sides of games) if (sides.some((k) => flight.has(k))) for (const k of sides) flight.add(k);
        }
        const winners = d.pools.map((x) => x.rows[0]!.team);
        const met = games.flat().filter((k) => winners.includes(k));
        if (met.length > 0 && !met.some((k) => flight.has(k))) lower.push(`${p.club.slug}: ${edition.id} ${d.name}, ${d.teams.find((t) => t.key === teamKey)!.name}`);
      }
    }
    expect(lower).toEqual([]);
  });

  it('is by tournament, the one won last first, each year’s age groups once', () => {
    for (const v of views.values()) {
      expect(new Set(v.titles.map((t) => t.name)).size, v.slug).toBe(v.titles.length);
      const newest = v.titles.map((t) => t.years[0]!.year);
      expect(newest, v.slug).toEqual([...newest].sort().reverse());
      for (const t of v.titles) {
        const years = t.years.map((y) => y.year);
        expect(years, `${v.slug} ${t.name}`).toEqual([...new Set(years)].sort().reverse());
        for (const y of t.years) expect(new Set(y.titles.map((x) => x.age)).size, `${v.slug} ${t.name} ${y.year}`).toBe(y.titles.length);
      }
    }
    expect(views.get('wc-eagles')!.titles.map((t) => t.name)).toContain('National Club Championship');
  });
});

/** 'U-16 Girls Tiers' is the second stage of 'U-16 Girls', whose teams its source lists again. */
const firstStage = (division: string) => division.replace(/ Tiers$/, '');

describe('a team’s row', () => {
  it('is on the page once for each tournament the team entered', () => {
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const all = [...rowsOf(v), ...v.next.events.flatMap((e) => (e.kind === 'live' ? e.teams : []))];
      const entered = [
        ...liveOf(p).map((t) => `${t.edition.path}/${getFestival(t.edition.festivalKey).teams.find((x) => x.id === t.teamId)!.slug}`),
        ...archivedOf(p).map((t) => `${t.edition.id}/${firstStage(t.division.name)}/${t.division.teams.find((x) => x.key === t.teamKey)!.name}`),
      ];
      expect(all.length, v.slug).toBe(new Set(entered).size);
      expect(new Set(all.map((r) => r.href)).size, v.slug).toBe(all.length);
      for (const s of v.seasons) for (const e of s.events) expect(new Set(e.teams.map((t) => `${t.name} ${t.age}`)).size, `${v.slug} ${e.key}`).toBe(e.teams.length);
    }
  });

  it('has a record of every game with a score, a level one as a tie, tier play at the NIT with the pools before it, and both days of a team listed for each', () => {
    let records = 0;
    for (const p of pages) {
      const v = views.get(p.club.slug)!;
      const rows = new Map([...rowsOf(v), ...v.next.events.flatMap((e) => (e.kind === 'live' ? e.rows : []))].map((r) => [r.href, r]));
      for (const t of liveOf(p)) {
        const f = getFestival(t.edition.festivalKey);
        const row = rows.get(`${t.edition.path}/teams/${f.teams.find((x) => x.id === t.teamId)!.slug}`);
        if (row) expect(row.record, `${v.slug} ${row.key}`).toBe(tally(liveGames(f, t.teamId)));
      }
      for (const { edition, division, teamKey } of archivedOf(p)) {
        const row = [...rows.values()].find((r) => r.key === `${edition.id}/${division.slug}/${teamKey}`);
        const name = division.teams.find((x) => x.key === teamKey)!.name;
        const again = edition.divisions.find((d) => d.name === `${division.name} Tiers`) ?? division;
        const twin = again.teams.find((x) => x.name === name && (again !== division || x.key !== teamKey));
        const games = [...archivedGames(division, teamKey), ...(twin ? archivedGames(again, twin.key) : [])];
        if (row) {
          expect(row.record, `${v.slug} ${row.key}`).toBe(tally(games));
          records += 1;
        } else expect(firstStage(division.name) !== division.name || twin !== undefined, `${v.slug} ${edition.id} ${name}`).toBe(true);
      }
      // What the row says is what the page prints.
      const text = textOf(html.get(v.slug)!);
      for (const r of rowsOf(v)) if (r.record && r.slug === null) expect(text, `${v.slug} ${r.key}`).toContain([r.name, r.record, r.age].filter(Boolean).join(' '));
    }
    expect(records).toBeGreaterThan(4000);
  }, 120_000);

  it('gives an unbeaten team no pool place under a team that lost, unless the pool’s points say so', () => {
    // A source that ranks no pool ("The NFHCA WES does not recognize pool winners") prints it in seed order, no points.
    const wrong: string[] = [];
    for (const e of nationalArchive()) {
      for (const d of e.divisions) {
        for (const pool of d.pools.filter((x) => x.rows.every((r) => r.pts === null))) {
          const beaten = pool.rows.findIndex((r) => (r.l ?? 0) > 0);
          pool.rows.forEach((r, i) => {
            if (beaten < 0 || i < beaten || r.w === null || r.w === 0 || r.l !== 0 || (r.t ?? 0) > 0) return;
            const row = [...views.values()].flatMap(rowsOf).find((x) => x.key === `${e.id}/${d.slug}/${r.team}`);
            if (row?.outcome && / in /.test(row.outcome) && !/^(tied )?1st /.test(row.outcome)) wrong.push(`${row.key} ${row.record}: ${row.outcome}`);
          });
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('following', () => {
  const marks = (h: string) => [...h.matchAll(/data-fest-team="([^"]+)"/g)].map((m) => ({ slug: m[1]!, at: m.index }));
  /** The event whose block a mark is in: the last one opened before it. */
  const eventAt = (h: string, i: number) => /data-fest-event="([^"]+)"/.exec(h.slice(h.lastIndexOf('data-fest-event="', i)))![1] as FollowEventId;

  it('marks a team only in its own event’s part of the page', () => {
    let rules = 0;
    for (const [slug, h] of html) {
      const css = /<style>([^]*?)<\/style>/.exec(h)?.[1] ?? '';
      const reach = new Set<string>();
      for (const m of css.matchAll(/\[([a-z-]+)~=([a-z0-9-]+)\]([^,{]*)/g)) {
        const event = /^ \[data-fest-event=([a-z]+)\] \[data-fest-team=([a-z0-9-]+)\]$/.exec(m[3]!);
        expect(event, `${slug} ${m[0]}`).not.toBeNull();
        expect([m[1], m[2]], slug).toEqual([FOLLOW_CONFIG[event![1] as FollowEventId].attr, event![2]]);
        reach.add(`${event![1]}/${event![2]}`);
        rules += 1;
      }
      // And every starred name has its rule: a followed team's star shows wherever its name is.
      for (const m of marks(h)) expect(reach.has(`${eventAt(h, m.at)}/${m.slug}`), `${slug} ${m.slug}`).toBe(true);
    }
    expect(rules).toBeGreaterThan(100);
  });

  it('tells apart the teams of two events that share a slug: Pinnacle Sky of the Festival and of the Brighton qualifier', () => {
    const h = html.get('pinnacle')!;
    const slug = 'u16-pinnacle-sky';
    const events = new Set(marks(h).filter((m) => m.slug === slug).map((m) => eventAt(h, m.at)));
    expect([...events].sort()).toEqual(['festival', 'nitq']);
    const css = /<style>([^]*?)<\/style>/.exec(h)![1]!;
    expect(css).toContain(`[data-fest-follow~=${slug}] [data-fest-event=festival] [data-fest-team=${slug}]`);
    expect(css).toContain(`[data-nitq-follow~=${slug}] [data-fest-event=nitq] [data-fest-team=${slug}]`);
    expect(css).not.toMatch(/\[data-fest-follow~=[a-z0-9-]+\] \[data-fest-event=nitq\]/);
  });
});

describe('the links', () => {
  /** What is wrong with a link of the page at `from`, or null. */
  async function broken(from: string, href: string): Promise<string | null> {
    const [path, hash] = [href.split('#')[0]! || from, href.split('#')[1]];
    if (!routeOf(path)) return `${from} → ${href}: no such page`;
    return hash !== undefined && !idsOf(await body(path)).includes(hash) ? `${from} → ${href}: no such anchor` : null;
  }

  it('repeats no id on a page', () => {
    for (const [slug, h] of html) expect(idsOf(h).filter((id, i, all) => all.indexOf(id) !== i), slug).toEqual([]);
  });

  it('of every club page lead to a page, and an anchor, this build has', async () => {
    const found = new Set<string>();
    let links = 0;
    for (const [slug, h] of html) {
      for (const href of new Set(linksOf(h))) {
        links += 1;
        const b = await broken(clubPagePath(slug), href);
        if (b) found.add(b);
      }
    }
    expect([...found]).toEqual([]);
    expect(links).toBeGreaterThan(5000);
  }, 300_000);

  it('to a club’s page, from the event pages and archived pages its own links reach, open at the event', async () => {
    const found = new Set<string>();
    for (const [path, h] of [...rendered]) {
      if (!path.startsWith('/tournaments')) continue;
      for (const href of new Set(linksOf(h))) {
        if (!isClubPath(href)) continue;
        const b = await broken(path, href);
        if (b) found.add(b);
        if (path !== '/tournaments') expect(href, path).toContain('#');
      }
    }
    expect([...found]).toEqual([]);
  }, 300_000);
});

describe('clubs by name', () => {
  // The Brighton qualifier is played out: its results stand.
  const BRIGHTON = '/tournaments/nitq-brighton/2027';

  it('SF Hawks U19 went 1-1-1 at Brighton on every page but the pool’s table, which counts the pool alone', async () => {
    const team = 'SF Hawks U19';
    for (const path of ['/clubs/sf-hawks', '/tournaments/nitq/2026-27']) {
      expect(textOf(await body(path)), path).toContain(`${team} Following 1-1-1 2nd in Pool C, won the 2nd v 3rd crossover · Qualified for the NIT`);
    }
    expect(textOf(await body(BRIGHTON))).toContain('U19 · Pool C · 1-1-1 · 2nd of 3, final');
    const own = textOf(await body(`${BRIGHTON}/teams/u19-sf-hawks`));
    expect(own).toContain('Record 1-1-1 · 2nd of 3');
    expect(own).toContain(`2 ${team} Following SF Hawks 2 0 1 1`);
  });

  it('SF Hawks’ Next has the calendar’s UC Davis tournament and the NIT its U19 team qualified for, and not its U16’s', () => {
    // On the day after Brighton's results were read, whatever has been played since.
    const { events } = viewOf('sf-hawks', { day: '2026-12-24' }).next;
    const davis = calendar.events.find((e) => e.id === 'uc-davis-11v11-2027')!;
    expect(events.find((e) => e.key === davis.id)).toMatchObject({ start: davis.start, place: 'Davis, Calif.', href: `/club-calendar#${davis.id}` });
    const { U16, U19 } = NITQ_SEASON.nit;
    const nit = events.find((e) => e.key === U19.calendarId);
    expect(nit).toMatchObject({ start: U19.start, place: U19.place });
    expect(nit!.kind === 'dated' && nit!.teams.map((t) => `${t.name} ${t.words}`)).toContain('SF Hawks U19 qualified at Brighton');
    const through = events.flatMap((e) => (e.kind === 'dated' && e.key === U16.calendarId ? e.teams.map((t) => t.href) : []));
    expect(through).not.toContain(`${BRIGHTON}/teams/u16-sf-hawks`);
  });

  it('WC Eagles’ page has its teams at Downingtown, each once, and its National Club Championship titles', () => {
    const v = views.get('wc-eagles')!;
    const path = '/tournaments/nitq-downingtown/2027';
    const teams = v.next.events.flatMap((e) => (e.key === path && e.kind === 'live' ? e.teams.map((t) => t.href) : []));
    const played = v.seasons.flatMap((s) => s.events.flatMap((e) => (e.key === path ? e.teams.map((t) => t.href) : [])));
    const entered = liveOf(getNationalClubPage('wc-eagles')!).filter((t) => t.edition.path === path);
    expect(entered.length).toBeGreaterThan(0);
    expect([teams.length, played.length].sort()).toEqual([0, entered.length]);
    expect(idsOf(html.get('wc-eagles')!)).toContain('nitq-downingtown-2027');
    const ncc = v.titles.find((t) => t.name === 'National Club Championship')!.years.find((y) => y.year === '2026')!;
    expect(ncc.titles.map((t) => t.age)).toContain('U14');
  });

  it('Hayward Hawks has its 2026 Cal Cup titles, the U12 Mixed one the rating leaves out among them', () => {
    const cal = views.get('hayward-hawks')!.titles.find((t) => t.name === 'Cal Cup')!.years.find((y) => y.year === '2026')!;
    expect(cal.titles.map((t) => t.age)).toEqual(['U12 Mixed', 'U14 Boys', 'Mixed Social']);
    expect(textOf(html.get('hayward-hawks')!)).toMatch(/Titles Cal Cup 2026: U12 Mixed , U14 Boys , Mixed Social/);
  });

  it('a joint squad’s teams are on its own page alone, and Alpha - Empower at Shooting Star is the squad’s (§52.2)', () => {
    for (const [slug, ...members] of [
      ['rush-devils', 'rush', 'vcrd'],
      ['alpha-empower', 'alpha-hockey', 'empower-fha'],
    ] as const) {
      const squad = rowsOf(views.get(slug)!).map((r) => r.href);
      expect(squad.length, slug).toBeGreaterThan(0);
      for (const member of members) {
        const rows = rowsOf(views.get(member)!);
        expect(rows.length, member).toBeGreaterThan(0);
        expect(rows.filter((r) => r.jointWith.length > 0 || squad.includes(r.href)), member).toEqual([]);
      }
    }
    const teamsAt = (slug: string) => views.get(slug)!.seasons.flatMap((s) => s.events.filter((e) => e.key === '/tournaments/shootingstar/2026').flatMap((e) => e.teams.map((t) => t.name))).sort();
    expect(teamsAt('alpha-empower')).toEqual(['Alpha - Empower U12', 'Alpha - Empower U14']);
    expect(teamsAt('empower-fha')).toEqual(['Breakaway Recruit - Empower']);
  });

  it('a joint squad’s teams are on each member’s page too, named as joint, where the registry has the three as one', () => {
    const page = getNationalClubPage('alpha-empower')!;
    const squad = { ...page.club, joint: { ...page.club.joint!, together: true } };
    const made: NationalViewDeps = { ...deps, club: (s) => (s === squad.slug ? squad : deps.club(s)) };
    const wordsOf = (view: NationalClubView) => textOf(renderToStaticMarkup(createElement(ClubTournaments, { view })));
    const own = buildNationalClubView({ ...page, club: squad }, made);
    expect(wordsOf(own)).toContain('A joint squad of Alpha Hockey and Empower Field Hockey . Its teams are listed on their pages too.');
    expect(rowsOf(own).every((r) => r.jointWith.length === 0)).toBe(true);
    for (const [member, other, name] of [
      ['alpha-hockey', 'empower-fha', 'Empower Field Hockey'],
      ['empower-fha', 'alpha-hockey', 'Alpha Hockey'],
    ] as const) {
      const view = buildNationalClubView({ ...getNationalClubPage(member)!, squads: [{ squad, teams: page.own }] }, made);
      const joint = rowsOf(view).filter((r) => r.jointWith.length > 0);
      expect(joint.map((r) => r.href).sort(), member).toEqual(rowsOf(own).map((r) => r.href).sort());
      for (const r of joint) expect(r.jointWith.map((c) => c.href), r.key).toEqual([clubPagePath(other)]);
      expect(wordsOf(view), member).toContain(`Its teams with ${name} play as Alpha/Empower and are listed here too.`);
    }
  });
});
