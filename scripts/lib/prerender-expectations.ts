/**
 * What the two prerender gates expect of a build, in one place: scripts/assert-prerender.ts holds
 * `next build`'s `.next/server/app` to it, scripts/assert-vinext-prerender.ts the vinext builds'
 * `dist/server/prerendered-routes` (Node and Workers alike). Both must agree page for page, so the
 * fixed pages, the families' expected params and the per-family check live here once.
 *
 * The expectations come from the build's INPUT, never from its output: the snapshot (as lib/data.ts
 * loads it), the league config (`lib/leagues.ts`), the team registry (`lib/teams.ts`) and the clubs
 * file (through lib/players/clubs.ts), the festival file (through lib/festival/festival.ts), and in the volleyball build
 * the NCVA event files (through lib/ncva/ncva.ts, read as the prerender reads them). Games take their slug (`Game.slug`, lib/game-slug.ts), which
 * tests/game-urls.test.ts holds and both gates' ':' check backs up (a contest id never reaches a path).
 *
 * Three other places list routes and stay as they are, on purpose: app/sitemap.ts is the subject a
 * gate checks, never its oracle; scripts/a11y-axe.mjs runs a curated one-page-per-family sample,
 * with fallbacks for running outside the repo; scripts/smoke-server.sh is a self-contained HTTP
 * contract read by plain bash against any of the three servers.
 */

import path from 'node:path';

import { getClub, getClubSlugs } from '../../lib/players/clubs';
import { festivalClubSlugs, festivalDivisionSlugs, festivalInfo, festivalTeamSlugs, nitqSites, type FestivalKey } from '../../lib/festival/festival';
import { gameSlug } from '../../lib/game-slug';
import { gameAliasTable } from '../../lib/game-urls';
import { getJvGameSlugs } from '../../lib/jv/jv';
import { getFreshmanGameSlugs, hasFreshmanLevel } from '../../lib/freshman/freshman';
import { LEAGUE_IDS, TOURNAMENT_LEAGUE_IDS } from '../../lib/leagues';
import { HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_CLUB_LEAGUE, HAS_CLUB_RESULTS, HAS_FESTIVAL, HAS_RECRUITING } from '../../lib/sports/current';
import { readPastEditions } from '../../lib/past-results/past-results';
import { fromSide, leagueOf, pointsWords, resultsShown, teamPath } from '../../lib/ncva/club-season';
import { ncvaEvents, pacificDay, type NcvaEventEntry } from '../../lib/ncva/ncva';
import { TEAMS } from '../../lib/teams';
import type { Snapshot } from '../../lib/types';
import { ARCHIVE_SEASON } from '../../lib/season';

/** The pages with no params (`index` is `/`), by their prerendered file name without `.html`. */
const ALL_FIXED_PAGES = [
  'index',
  'about',
  'standings',
  'schedule',
  'playoffs',
  'teams',
  'leaders',
  `history/${ARCHIVE_SEASON}`,
  'clubs',
  'club-calendar',
  'club-season',
  'club-season/your-teams',
  'commits',
  'recruiting',
  'jv',
  'freshman',
  'festival',
  'festival/schedule',
  'festival/clubs',
  'shootingstar',
  'shootingstar/schedule',
  'shootingstar/clubs',
  'nitq',
  'winterescape',
  'winterescape/schedule',
  'winterescape/clubs',
  'sunshine',
  'club-results',
] as const;

/**
 * The National Hockey Festival's, Shooting Star Thanksgiving's, the National Indoor Tournament Qualifier's and the
 * NFHCA Winter Escape Showcase's fixed pages (DESIGN §35, §37, §49, §54): field hockey's build only (HAS_FESTIVAL).
 */
const FESTIVAL_PAGES: readonly string[] = [
  'festival',
  'festival/schedule',
  'festival/clubs',
  'shootingstar',
  'shootingstar/schedule',
  'shootingstar/clubs',
  // The NITQ season hub (DESIGN §49.8); each site's pages are the nested families below.
  'nitq',
  // The NFHCA Winter Escape Showcase (DESIGN §54): its three fixed pages.
  'winterescape',
  'winterescape/schedule',
  'winterescape/clubs',
  // The Sunshine Showcase before its schedule is out (DESIGN §38): one page.
  'sunshine',
];

/**
 * The fixed pages this build prerenders: a route this sport's build does not have (lib/sports/current.ts
 * HAS_RECRUITING: every high school build, not the VAL's; HAS_CLUB_CALENDAR: field hockey and volleyball;
 * HAS_CLUB_HUB: volleyball; HAS_FESTIVAL: field hockey) is
 * a 404 there, which `next build` writes as a not-found page and vinext skips, so it is not expected.
 */
export const FIXED_PAGES = ALL_FIXED_PAGES.filter(
  (p) =>
    (HAS_RECRUITING || !['clubs', 'commits', 'recruiting'].includes(p)) &&
    (HAS_CLUB_CALENDAR || p !== 'club-calendar') &&
    (HAS_CLUB_HUB || p !== 'club-season') &&
    (HAS_CLUB_LEAGUE || p !== 'club-season/your-teams') &&
    (HAS_FESTIVAL || !FESTIVAL_PAGES.includes(p)) &&
    (HAS_CLUB_RESULTS || p !== 'club-results') &&
    (hasFreshmanLevel() || p !== 'freshman'),
);

/**
 * Prerendered pages that are on purpose no sitemap entry (`noindex`, a view of one browser's list): the followed teams'
 * page (DESIGN §41.8). assert-vinext-prerender.ts exempts them from "prerendered but not in the sitemap" and fails when
 * the sitemap lists one.
 */
export const NOINDEX_PAGES: readonly string[] = FIXED_PAGES.filter((p) => p === 'club-season/your-teams').map((p) => `${p}.html`);

/** vinext route patterns a build skips because they render a 404 there or have no params (no tournament league). */
export const SKIPPED_ROUTES: readonly string[] = [
  ...(HAS_RECRUITING ? [] : ['/clubs', '/clubs/:slug', '/commits', '/recruiting']),
  ...(HAS_CLUB_CALENDAR ? [] : ['/club-calendar']),
  // The club season's hub (DESIGN §40): volleyball's; any other build renders it as a 404.
  ...(HAS_CLUB_HUB ? [] : ['/club-season']),
  // The followed teams' page (DESIGN §41.8): the league's, a 404 in any other build.
  ...(HAS_CLUB_LEAGUE ? [] : ['/club-season/your-teams']),
  // The National Hockey Festival (DESIGN §35): any other build renders the fixed pages as a 404 and has no params.
  ...(HAS_FESTIVAL
    ? []
    : ['/festival', '/festival/schedule', '/festival/clubs', '/festival/clubs/:club', '/festival/teams/:team', '/festival/:division']),
  // Shooting Star Thanksgiving (DESIGN §37), the same family under /shootingstar.
  ...(HAS_FESTIVAL
    ? []
    : [
        '/shootingstar',
        '/shootingstar/schedule',
        '/shootingstar/clubs',
        '/shootingstar/clubs/:club',
        '/shootingstar/teams/:team',
        '/shootingstar/:division',
      ]),
  // The National Indoor Tournament Qualifier season (DESIGN §49.8): its hub, and each site's family under /nitq/<site>.
  ...(HAS_FESTIVAL
    ? []
    : [
        '/nitq',
        '/nitq/:site',
        '/nitq/:site/schedule',
        '/nitq/:site/clubs',
        '/nitq/:site/clubs/:club',
        '/nitq/:site/teams/:team',
        '/nitq/:site/:division',
      ]),
  // The NFHCA Winter Escape Showcase (DESIGN §54), the same family under /winterescape.
  ...(HAS_FESTIVAL
    ? []
    : [
        '/winterescape',
        '/winterescape/schedule',
        '/winterescape/clubs',
        '/winterescape/clubs/:club',
        '/winterescape/teams/:team',
        '/winterescape/:division',
      ]),
  // The Sunshine Showcase's pre-event page (DESIGN §38).
  ...(HAS_FESTIVAL ? [] : ['/sunshine']),
  // Last season's club results (DESIGN §44): field hockey's; any other build renders the hub as a 404 and has no params.
  ...(HAS_CLUB_RESULTS ? [] : ['/club-results', '/club-results/:edition', '/club-results/:edition/:division']),
  // The NCVA league's pages (DESIGN §41): volleyball's; any other build has no params.
  ...(HAS_CLUB_LEAGUE
    ? []
    : ['/club-season/:season/:key/:ageGroup', '/club-season/:season/:key/:ageGroup/:round', '/club-season/:season/day/:date', '/clubs/:slug/:season/:team']),
  ...(TOURNAMENT_LEAGUE_IDS.length > 0 ? [] : ['/playoffs/:league']),
  // The freshman level (girls soccer and boys basketball): any other build renders the hub as a 404 and has no params.
  ...(hasFreshmanLevel() ? [] : ['/freshman', '/freshman/:league', '/freshman/game/:id']),
];

/** The params each dynamic family must prerender, exactly. */
export interface ExpectedFamilies {
  leagueIds: readonly string[];
  /** The league-tournament leagues: the /playoffs/[league] family. */
  tournament: readonly string[];
  gameParams: readonly string[];
  /**
   * Every alias of a game (`Game.aliases`: a slug it had, or its id, the URL before slugs): never a page
   * (next.config.ts and proxy.ts redirect it to the game's slug, lib/game-aliases.ts), so never a
   * prerendered file and never in the sitemap.
   */
  redirectParams: readonly string[];
  /** The distinct game dates, sorted. */
  dates: readonly string[];
  slugs: readonly string[];
  clubSlugs: readonly string[];
  /** Every listed JV game's slug (lib/jv/jv.ts): the /jv/game/[id] family. */
  jvGameParams: readonly string[];
  /** The /freshman/[league] family: every league in a build with the freshman level, none in any other. */
  freshmanLeagueIds: readonly string[];
  /** Every listed freshman game's slug (lib/freshman/freshman.ts): the /freshman/game/[id] family. */
  freshmanGameParams: readonly string[];
  /** The /festival/[division] family (lib/festival/festival.ts): field hockey's divisions, none in any other build. */
  festivalDivisions: readonly string[];
  /** The /festival/clubs/[club] family: every festival club with a team. */
  festivalClubs: readonly string[];
  /** The /festival/teams/[team] family: every festival team. */
  festivalTeams: readonly string[];
  /** The /shootingstar families (DESIGN §37): Shooting Star Thanksgiving's divisions, clubs and teams; none elsewhere. */
  starDivisions: readonly string[];
  starClubs: readonly string[];
  starTeams: readonly string[];
  /**
   * The NITQ sites' families (DESIGN §49.8), as paths without `.html`: each posted site's hub (`nitq/<site>`), its
   * schedule, clubs and division pages (`nitq/<site>/<page>`), its clubs and its teams; none elsewhere.
   */
  nitqSites: readonly string[];
  nitqSitePages: readonly string[];
  nitqClubs: readonly string[];
  nitqTeams: readonly string[];
  /** The /winterescape families (DESIGN §54): the Winter Escape Showcase's divisions, clubs and teams; none elsewhere. */
  wesDivisions: readonly string[];
  wesClubs: readonly string[];
  wesTeams: readonly string[];
  /** /club-results (DESIGN §44): every archived edition (`club-results/<edition>`) and division (`<edition>/<division>`). */
  pastEditions: readonly string[];
  pastDivisions: readonly string[];
  /**
   * The NCVA league's pages (DESIGN §41), as paths without `.html`: each age group's
   * (`club-season/<season>/<key>/<age group>`), each round's with public results (`…/<age group>/<round>`) and each
   * club team's season page (`clubs/<club>/<season>/<team>`, a team with a club record). None outside volleyball.
   */
  leagueAgeGroups: readonly string[];
  leagueRounds: readonly string[];
  leagueTeams: readonly string[];
  /** Each season's days of play (`club-season/<season>/day/<date>`): any event's day with a match whose round shows its results. */
  leagueDays: readonly string[];
}

/** The items of `a` not in `b`. */
export function diff(a: Iterable<string>, b: Iterable<string>): string[] {
  const bs = new Set(b);
  return [...a].filter((x) => !bs.has(x));
}

/** The first five, and the count when there are more. */
export function sample(list: readonly string[]): string {
  return list.slice(0, 5).join(', ') + (list.length > 5 ? `, … (${list.length})` : '');
}

/**
 * Each family's expected params, and the cross-checks that make them trustworthy: the snapshot's
 * leagues and tournament leagues are the config's, its teams are the registry's by name and in
 * order, and no alias is also a game's slug, whose page the redirect would hide. Each disagreement goes to `fail`.
 */
export function expectedFamilies(snapshot: Snapshot, fail: (msg: string) => void): ExpectedFamilies {
  const snapshotLeagues = snapshot.season.leagues.map((l) => l.id);
  if (JSON.stringify(snapshotLeagues) !== JSON.stringify([...LEAGUE_IDS])) {
    fail(`snapshot season.leagues [${snapshotLeagues.join(', ')}] ≠ lib/leagues.ts LEAGUE_IDS [${LEAGUE_IDS.join(', ')}]`);
  }

  const gameParams = snapshot.games.map((g) => gameSlug(g));
  if (new Set(gameParams).size !== gameParams.length) fail('two games share a slug');
  const unnamed = snapshot.games.filter((g) => g.slug === undefined).map((g) => g.contestId);
  if (unnamed.length) fail(`games with no stored slug: ${sample(unnamed)}`);
  // The table drops an alias that is a slug (lib/game-urls.ts rule 3), so a listed one that is missing from it
  // is exactly an alias that would hide a page.
  const redirectParams = [...gameAliasTable(snapshot.games).keys()];
  const listed = snapshot.games.flatMap((g) => g.aliases ?? []);
  const overlap = listed.filter((p) => gameParams.includes(p));
  if (overlap.length) fail(`aliases that are also a game's slug: ${sample(overlap)}`);

  const slugs = snapshot.teams.map((t) => t.slug);
  const registry = TEAMS.map((t) => t.slug);
  const missing = diff(registry, slugs);
  const extra = diff(slugs, registry);
  if (missing.length || extra.length || slugs.join('|') !== registry.join('|')) {
    fail(
      `snapshot teams ≠ the ${registry.length}-team registry (missing: ${sample(missing) || 'none'}; ` +
        `extra: ${sample(extra) || 'none'}${missing.length || extra.length ? '' : '; order differs'})`,
    );
  }

  const tournament = [...TOURNAMENT_LEAGUE_IDS];
  const snapshotTournament = snapshot.season.leagues
    .filter((l) => l.postseasonKind === 'league-tournament')
    .map((l) => l.id);
  if (JSON.stringify(snapshotTournament) !== JSON.stringify(tournament)) {
    fail(`snapshot tournament leagues [${snapshotTournament.join(', ')}] ≠ TOURNAMENT_LEAGUE_IDS [${tournament.join(', ')}]`);
  }

  // Read from the repository, not the working directory: the gate's own test runs it from a scratch folder.
  const pastEditions = HAS_CLUB_RESULTS ? readPastEditions(path.resolve(import.meta.dirname, '..', '..')) : [];

  return {
    leagueIds: [...LEAGUE_IDS],
    tournament,
    gameParams,
    redirectParams,
    dates: [...new Set(snapshot.games.map((g) => g.dateKey))].sort(),
    slugs,
    clubSlugs: getClubSlugs(),
    jvGameParams: getJvGameSlugs(),
    freshmanLeagueIds: hasFreshmanLevel() ? [...LEAGUE_IDS] : [],
    freshmanGameParams: getFreshmanGameSlugs(),
    festivalDivisions: HAS_FESTIVAL ? festivalDivisionSlugs() : [],
    festivalClubs: HAS_FESTIVAL ? festivalClubSlugs() : [],
    festivalTeams: HAS_FESTIVAL ? festivalTeamSlugs() : [],
    starDivisions: HAS_FESTIVAL ? festivalDivisionSlugs('shootingstar') : [],
    starClubs: HAS_FESTIVAL ? festivalClubSlugs('shootingstar') : [],
    starTeams: HAS_FESTIVAL ? festivalTeamSlugs('shootingstar') : [],
    ...nitqFamilies(HAS_FESTIVAL ? nitqSites() : []),
    wesDivisions: HAS_FESTIVAL ? festivalDivisionSlugs('winterescape') : [],
    wesClubs: HAS_FESTIVAL ? festivalClubSlugs('winterescape') : [],
    wesTeams: HAS_FESTIVAL ? festivalTeamSlugs('winterescape') : [],
    pastEditions: pastEditions.map((e) => e.id),
    pastDivisions: pastEditions.flatMap((e) => e.divisions.map((d) => `${e.id}/${d.slug}`)),
    ...leagueFamilies(HAS_CLUB_LEAGUE ? ncvaEvents() : []),
  };
}

/** Each posted NITQ site's pages (DESIGN §49.8), as paths without `.html`. */
export function nitqFamilies(sites: ReturnType<typeof nitqSites>): Pick<ExpectedFamilies, 'nitqSites' | 'nitqSitePages' | 'nitqClubs' | 'nitqTeams'> {
  const base = (key: FestivalKey) => festivalInfo(key).base.slice(1);
  return {
    nitqSites: sites.map((s) => base(s.key)),
    nitqSitePages: sites.flatMap((s) => [
      `${base(s.key)}/schedule`,
      `${base(s.key)}/clubs`,
      ...festivalDivisionSlugs(s.key).map((d) => `${base(s.key)}/${d}`),
    ]),
    nitqClubs: sites.flatMap((s) => festivalClubSlugs(s.key).map((c) => `${base(s.key)}/clubs/${c}`)),
    nitqTeams: sites.flatMap((s) => festivalTeamSlugs(s.key).map((t) => `${base(s.key)}/teams/${t}`)),
  };
}

/** The club check every team address passes (components/club-season/league-view.ts `clubHasRecord`): a record in the clubs file. */
const clubHasRecord = (slug: string): boolean => getClub(slug) !== undefined;

/**
 * The league pages' expected paths, straight from the event files: the file's age groups and its public rounds (by the
 * index's address words), and its teams whose club has a record, once a season (a team in two events of a season has
 * one page).
 */
export function leagueFamilies(entries: readonly NcvaEventEntry[]): Pick<ExpectedFamilies, 'leagueAgeGroups' | 'leagueRounds' | 'leagueTeams' | 'leagueDays'> {
  const ageGroups: string[] = [];
  const rounds: string[] = [];
  const teams = new Set<string>();
  const days = new Set<string>();
  for (const { season, info, file } of entries) {
    // Days are derived from the file's own matches, not from the code the pages use: a match's Pacific day, in a round that shows its results.
    const shown = new Set(file.rounds.filter((r) => resultsShown(file, r)).map((r) => r.id));
    const groupRound = new Map(file.groups.map((g) => [g.id, g.roundId]));
    const poolRound = new Map(file.pools.map((p) => [p.id, groupRound.get(p.groupId)!]));
    for (const m of file.matches) {
      if (shown.has(poolRound.get(m.poolId)!)) days.add(`club-season/${season}/day/${pacificDay(m.start)}`);
    }
    for (const a of leagueOf(file).ageGroups) {
      const base = `club-season/${season}/${info.key}/${a.slug}`;
      ageGroups.push(base);
      for (const r of a.rounds) if (r.shown) rounds.push(`${base}/${r.slug}`);
    }
    for (const t of file.teams) {
      const page = teamPath(season, t, clubHasRecord);
      if (page !== null) teams.add(page.slice(1));
    }
  }
  return { leagueAgeGroups: ageGroups, leagueRounds: rounds, leagueTeams: [...teams], leagueDays: [...days].sort() };
}

/**
 * What each league page must hold, so a page rendered from an empty or unread file fails the gate rather than shipping
 * (DESIGN §41.5): every age group page the stamp line and, where the NCVA gives standings, its first and last standings
 * line's league score or place count; every round page the set points of its first match with a result; every team page,
 * for each event it is in, its match count and the set points of its first match with a result, from its side, or, where
 * none is shown because the results are held back (the event's flag off, or every match of the team in a hidden round),
 * the page's "Not shown:" note in place of a count (the page prints none then); every club page of a club with a
 * team in a file the stamp line and a link to each of its teams' season pages. `read` gives a page's HTML by
 * its path without `.html`, or null when it is missing (the family check reports that).
 */
export function checkLeaguePages(entries: readonly NcvaEventEntry[], read: (page: string) => string | null, fail: (msg: string) => void): number {
  let checked = 0;
  const short: string[] = [];
  const teamPages = new Set<string>();
  for (const entry of entries) {
    const { season, info, file } = entry;
    const league = leagueOf(file);
    for (const ag of league.ageGroups) {
      const base = `club-season/${season}/${info.key}/${ag.slug}`;
      const html = read(base);
      if (html !== null) {
        checked += 1;
        if (!html.includes('Scores as of ')) short.push(`${base} (no stamp line)`);
        const standingRows = (html.match(/<tr>/g) ?? []).length - 1;
        if (ag.standings.length > 0 && standingRows < ag.standings.length) short.push(`${base} (${standingRows} standings rows of ${ag.standings.length})`);
      }
      for (const r of ag.rounds) {
        if (!r.shown) continue;
        const page = `${base}/${r.slug}`;
        const h = read(page);
        if (h === null) continue;
        checked += 1;
        const first = r.groups.flatMap((g) => g.pools.flatMap((p) => p.matches)).find((m) => m.points.length > 0);
        if (first && !h.includes(pointsWords(first.points))) short.push(`${page} (no ${pointsWords(first.points)}, match ${first.id})`);
      }
    }
    for (const team of file.teams) {
      const path = teamPath(season, team, clubHasRecord);
      if (path === null) continue;
      const page = path.slice(1);
      const h = read(page);
      if (h === null) continue;
      if (!teamPages.has(page)) checked += 1;
      teamPages.add(page);
      const rows = new Set(team.rows.map((r) => r.id));
      const all = file.matches.filter((m) => rows.has(m.one.team ?? -1) || rows.has(m.two.team ?? -1));
      const mine = all.filter((m) => resultsShown(file, league.round.get(league.group.get(league.pool.get(m.poolId)!.groupId)!.roundId)!));
      const heldBack = !file.event.resultsPublic || mine.length < all.length;
      if (mine.length === 0 && heldBack) {
        if (!h.includes('Not shown: ')) short.push(`${page} (no “Not shown:” note, ${info.key})`);
      } else {
        const n = `${mine.length} ${mine.length === 1 ? 'match' : 'matches'}`;
        if (!h.includes(n)) short.push(`${page} (no “${n}”)`);
      }
      const first = mine.find((m) => m.points.length > 0);
      if (first) {
        const row = rows.has(first.one.team ?? -1) ? first.one.team! : first.two.team!;
        const words = pointsWords(fromSide(first, row).points);
        if (!h.includes(words)) short.push(`${page} (no ${words}, match ${first.id})`);
      }
    }
  }
  // A club's page is its one home in the league (docs/MULTI-SPORT.md, "One club page", item 6): every club with a team in
  // a file holds, on `clubs/<club>`, the stamp and a link to each of its teams' season pages.
  const clubTeams = new Map<string, string[]>();
  for (const { season, file } of entries) {
    for (const t of file.teams) if (t.clubSlug !== null) clubTeams.set(t.clubSlug, [...(clubTeams.get(t.clubSlug) ?? []), `/clubs/${t.clubSlug}/${season}/${t.slug}`]);
  }
  for (const [club, paths] of clubTeams) {
    const h = read(`clubs/${club}`);
    if (h === null) continue;
    checked += 1;
    if (!h.includes('Scores as of ')) short.push(`clubs/${club} (no stamp line)`);
    const missing = paths.filter((p) => !h.includes(`href="${p}"`));
    if (missing.length > 0) short.push(`clubs/${club} (no link to ${missing.length} of its ${paths.length} teams, first ${missing[0]})`);
  }
  // A day's page (DESIGN §41.7): the stamp, the count of the local teams' matches of the day and the set points of its first
  // scored one, all worked out here from the matches themselves (a match's Pacific day, a round's flag, and a team's page:
  // the rule of every team address, `teamPath` with the club check, so a `clubSlug` with no record is not local).
  const seasons = [...new Set(entries.map((e) => e.season))];
  for (const season of seasons) {
    const mine = entries.filter((e) => e.season === season);
    const byDay = new Map<string, { n: number; points: string | null }>();
    for (const { file } of mine) {
      const local = new Map(file.teams.flatMap((t) => t.rows.map((r) => [r.id, teamPath(season, t, clubHasRecord) !== null] as const)));
      const groupRound = new Map(file.groups.map((g) => [g.id, g.roundId]));
      const roundOf = new Map(file.pools.map((p) => [p.id, groupRound.get(p.groupId)!]));
      const rounds = new Map(file.rounds.map((r) => [r.id, r]));
      for (const m of file.matches) {
        if (!resultsShown(file, rounds.get(roundOf.get(m.poolId)!)!)) continue;
        const day = pacificDay(m.start);
        const rec = byDay.get(day) ?? byDay.set(day, { n: 0, points: null }).get(day)!;
        if (![m.one.team, m.two.team].some((r) => r !== null && local.get(r) === true)) continue;
        rec.n += 1;
        if (rec.points === null && m.points.length > 0) rec.points = pointsWords(m.points);
      }
    }
    for (const [day, rec] of byDay) {
      const page = `club-season/${season}/day/${day}`;
      const h = read(page);
      if (h === null) continue;
      checked += 1;
      const n = `${rec.n} ${rec.n === 1 ? 'match' : 'matches'} of local clubs’ teams`;
      if (!h.includes('Scores as of ')) short.push(`${page} (no stamp line)`);
      if (!h.includes(n)) short.push(`${page} (no “${n}”)`);
      if (rec.points !== null && !h.includes(rec.points)) short.push(`${page} (no ${rec.points})`);
    }
  }
  if (short.length) fail(`league pages without their data: ${sample(short)}`);
  return checked;
}

/**
 * The per-family check over one build's prerendered files (forward-slash paths relative to the
 * prerender directory). Pages are `<family>/X.html`; an OG card is `<family>/X<cardSuffix>`, which
 * is `/opengraph-image.body` under `.next` and `/opengraph-image.route` under vinext.
 */
export function makeFamilyChecker(
  files: readonly string[],
  opts: { cardSuffix: string; fail: (msg: string) => void },
) {
  const { cardSuffix, fail } = opts;
  /** `<family> got/expected` for each family checked, in order, for the summary line. */
  const counts: string[] = [];

  /** The `.html` pages directly inside `<family>/`, by name (no extension). */
  function pagesIn(family: string): string[] {
    const prefix = `${family}/`;
    return files
      .filter((f) => f.startsWith(prefix) && f.endsWith('.html') && !f.slice(prefix.length).includes('/'))
      .map((f) => f.slice(prefix.length, -'.html'.length));
  }

  /** The names `X` with a prerendered `<family>/X` card. */
  function cardsIn(family: string): string[] {
    const prefix = `${family}/`;
    return files
      .filter((f) => f.startsWith(prefix) && f.endsWith(cardSuffix))
      .map((f) => f.slice(prefix.length, -cardSuffix.length))
      .filter((name) => name !== '' && !name.includes('/') && !name.startsWith('['));
  }

  /**
   * The family's members among the pages directly inside `<family>/`: every one but a fixed page living in the same
   * folder (festival/schedule.html and festival/clubs.html sit beside the /festival/[division] pages, and another
   * sport's build writes them as 404 pages there too), unless the family expects that name itself (history/2025-26).
   */
  function membersOf(family: string, expected: readonly string[]): string[] {
    return pagesIn(family).filter((x) => expected.includes(x) || !(ALL_FIXED_PAGES as readonly string[]).includes(`${family}/${x}`));
  }

  /** Exact page set for a family, then OG/page parity BY NAME (never by count). */
  function family(name: string, expected: readonly string[], { og }: { og: boolean }): void {
    const got = membersOf(name, expected);
    counts.push(`${name} ${got.length}/${expected.length}`);
    const missing = diff(expected, got);
    const extra = diff(got, expected);
    if (missing.length) fail(`${name}/: ${missing.length} expected page(s) not prerendered: ${sample(missing)}`);
    if (extra.length) fail(`${name}/: ${extra.length} unexpected page(s) prerendered: ${sample(extra)}`);
    if (new Set(expected).size !== expected.length) fail(`${name}/: the expected params contain duplicates`);
    if (!og) return;
    const cards = cardsIn(name);
    const noCard = diff(got, cards);
    const noPage = diff(cards, got);
    if (noCard.length) fail(`${name}/: page without its opengraph-image: ${sample(noCard.map((x) => `${name}/${x}.html`))}`);
    if (noPage.length) fail(`${name}/: opengraph-image without its page: ${sample(noPage.map((x) => `${name}/${x}/opengraph-image`))}`);
  }

  /** Every family both builds prerender, each against its expected params. */
  function allFamilies(expected: ExpectedFamilies): void {
    family('standings', expected.leagueIds, { og: true });
    family('schedule', expected.leagueIds, { og: true });
    family('playoffs', expected.tournament, { og: true });
    family('game', expected.gameParams, { og: true });
    family('scores', expected.dates, { og: true });
    family('teams', expected.slugs, { og: true });
    // One JV calendar per league (app/jv/[league]); it takes the root OG card.
    family('jv', expected.leagueIds, { og: false });
    // One page per listed JV game (app/jv/game/[id]), each with its OG card.
    family('jv/game', expected.jvGameParams, { og: true });
    // The freshman level (girls soccer and boys basketball): one calendar per league and one page per listed game,
    // each taking the root OG card; none at all in a build without the level.
    family('freshman', expected.freshmanLeagueIds, { og: false });
    family('freshman/game', expected.freshmanGameParams, { og: false });
    family('history', [ARCHIVE_SEASON], { og: false });
    // One page per club of data/field-hockey/clubs.json, a club with no tied player included; no OG card (the
    // clubs pages take the root one), so no parity check either.
    family('clubs', expected.clubSlugs, { og: false });
    // The National Hockey Festival (DESIGN §35), all on the root OG card: one page per division (beside the fixed
    // festival/schedule and festival/clubs pages, which membersOf leaves out), per club and per team. pagesIn reads
    // only a folder's direct children, so festival/clubs/X.html and festival/teams/X.html never count as divisions.
    family('festival', expected.festivalDivisions, { og: false });
    family('festival/clubs', expected.festivalClubs, { og: false });
    family('festival/teams', expected.festivalTeams, { og: false });
    // Shooting Star Thanksgiving (DESIGN §37): the same three families under shootingstar/.
    family('shootingstar', expected.starDivisions, { og: false });
    family('shootingstar/clubs', expected.starClubs, { og: false });
    family('shootingstar/teams', expected.starTeams, { og: false });
    // The National Indoor Tournament Qualifier season (DESIGN §49.8): each posted site's pages under nitq/<site>/,
    // on the root OG card. `clubs` and `teams` are no site's division slug (FESTIVAL_RESERVED_SLUGS).
    nested('nitq sites', /^nitq\/[^/]+$/, expected.nitqSites);
    nested('nitq site pages', /^nitq\/[^/]+\/[^/]+$/, expected.nitqSitePages);
    nested('nitq clubs', /^nitq\/[^/]+\/clubs\/[^/]+$/, expected.nitqClubs);
    nested('nitq teams', /^nitq\/[^/]+\/teams\/[^/]+$/, expected.nitqTeams);
    // The NFHCA Winter Escape Showcase (DESIGN §54): the same three families under winterescape/.
    family('winterescape', expected.wesDivisions, { og: false });
    family('winterescape/clubs', expected.wesClubs, { og: false });
    family('winterescape/teams', expected.wesTeams, { og: false });
    // Last season's club results (DESIGN §44), on the root OG card: one page per edition, then each edition's divisions.
    family('club-results', expected.pastEditions, { og: false });
    nested('club-results divisions', /^club-results\/[^/]+\/[^/]+$/, expected.pastDivisions.map((p) => `club-results/${p}`));
    // The NCVA league's pages (DESIGN §41), all on the root OG card: nested families, checked by full path.
    // `day` is no event's key (lib/ncva/events.ts), so `club-season/<season>/day/<date>` is the day pages' alone.
    nested('club-season age groups', /^club-season\/[^/]+\/(?!day\/)[^/]+\/[^/]+$/, expected.leagueAgeGroups);
    nested('club-season days', /^club-season\/[^/]+\/day\/[^/]+$/, expected.leagueDays);
    nested('club-season rounds', /^club-season\/[^/]+\/[^/]+\/[^/]+\/[^/]+$/, expected.leagueRounds);
    nested('club team seasons', /^clubs\/[^/]+\/[^/]+\/[^/]+$/, expected.leagueTeams);
  }

  /** Exact page set for a family nested deeper than one folder: the `.html` pages whose path (no extension) matches. */
  function nested(name: string, pattern: RegExp, expected: readonly string[]): void {
    const got = files.filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -'.html'.length)).filter((f) => pattern.test(f));
    counts.push(`${name} ${got.length}/${expected.length}`);
    const missing = diff(expected, got);
    const extra = diff(got, expected);
    if (missing.length) fail(`${name}: ${missing.length} expected page(s) not prerendered: ${sample(missing)}`);
    if (extra.length) fail(`${name}: ${extra.length} unexpected page(s) prerendered: ${sample(extra)}`);
    if (new Set(expected).size !== expected.length) fail(`${name}: the expected params contain duplicates`);
  }

  return { pagesIn, membersOf, cardsIn, family, nested, allFamilies, counts };
}
