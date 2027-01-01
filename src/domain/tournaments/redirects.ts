/**
 * The tournament pages' old and short addresses (DESIGN §57.3, §74.1, §74.2), as next.config.ts `redirects()` rules, field
 * hockey's build alone (`enabled`, as the other sport-specific rules are). A short address ('/festival') is a TEMPORARY
 * redirect (307) to the series' current edition, so next year's can take the name. Every other rule is PERMANENT (308),
 * in one hop, in this order:
 *
 * - a club's page at one event, wherever the event's pages have been, to the club's one page opened at the event
 *   ('/tournaments/festival/2026/clubs/wc-eagles' to '/national-clubs/wc-eagles#festival-2026'): the clubs whose page has
 *   another address first, then every other;
 * - a team's page at an event under a name TourneyMachine has changed, to its page;
 * - a club of this site's old page at /national-clubs, to its one page at /clubs (DESIGN §75.1);
 * - an archived edition's only division, to the edition's page that has it;
 * - Brighton's single-site /nitq pages of December 18-20, 2026 ('/nitq/schedule', '/nitq/u16'), to Brighton's now;
 * - the short addresses, then any other old deep link ('/nitq/brighton/u16') to the same page of its edition;
 * - the archive's old addresses ('/club-results', an edition's page and its divisions').
 *
 * The first match wins, so the most specific come first. No moved route has an OG image of its own. Pure: it reads
 * src/domain/tournaments/editions.ts alone (the clubs and the archive's editions are passed in). Vercel allows 1,024
 * redirects in a config: tests/domain/tournaments/tournaments-redirects.test.ts counts next.config.ts' total.
 */

import { TOURNAMENTS_PATH, TOURNAMENT_EDITIONS, archiveAddress, editionAnchor, editionByParams, editionOfFestivalKey, type TournamentEdition } from './editions';

export interface TournamentRedirect {
  source: string;
  destination: string;
  permanent: boolean;
}

/** Where a club's one page is, but for this site's own clubs (src/domain/club-rating/national-club-teams.ts). */
const CLUB_PAGES = '/national-clubs';

/** A club whose page at one event is not at /national-clubs under the same slug now. */
export interface ClubPageMove {
  /** The event ('festival', 'nitq/brighton'). */
  festivalKey: string;
  from: string;
  /** The club's page ('/clubs/sf-hawks'), or null for a club made from a team's name, which has none: the event's list. */
  to: string | null;
  /** The slug was never one of the event's pages under /tournaments, only of its older ones. */
  olderOnly?: boolean;
}

/**
 * Fitchburg's club pages of December 2026, made from its teams' names before the registry had its clubs: the slugs each
 * club's page at /national-clubs has taken over.
 */
const FITCHBURG_CLUBS: Readonly<Record<string, readonly string[]>> = {
  // Its Fitchburg page was the St. Louis club's until the registry had both.
  'aim-athletes': ['aim-fh'],
  agh: ['agh-black', 'agh-elite', 'agh-red', 'agh-white'],
  allegiance: ['allegiance-blue', 'allegiance-orange', 'allegiance-white'],
  'cape-ann': ['cape-ann-fhc-black', 'cape-ann-fhc-white'],
  'cape-cod': ['cape-cod-blue', 'cape-cod-white'],
  fhcc: ['fhcc-premier'],
  'green-mountain-girls': ['16u-green-mountain-girls-fhc', 'green-mountain-girls-fhc-19u'],
  'hartford-havoc': ['hartford-havoc-moore', 'hartford-havoc-tate', 'hartford-havoc-tepper'],
  'high-styx': ['high-styx-blaze', 'high-styx-heat', 'high-styx-inferno', 'high-styx-lightning', 'high-styx-stampede', 'high-styx-wolfpack'],
  'htc-fhc': ['htc'],
  'long-island': ['long-island-gray', 'long-island-mint'],
  'new-england-stars': ['ne-stars'],
  'north-east-elite': ['nee-black', 'nee-gold', 'nee-red'],
  patriot: ['patriot-1', 'patriot-2', 'patriot-3', 'patriot-4', 'patriot-5'],
  'rye-fha': ['rye-fh-academy'],
  'seacoast-united': ['seacoast'],
  summit: ['kearsarge', 'liberty', 'major', 'monadnock', 'monroe', 'washington'],
};

const FITCHBURG_MOVES: readonly ClubPageMove[] = Object.entries(FITCHBURG_CLUBS).flatMap(([to, slugs]) => slugs.map((from) => ({ festivalKey: 'nitq/fitchburg', from, to: `${CLUB_PAGES}/${to}` })));

/** The single-site NITQ pages' prefix (Dec 18-20, 2026), which were Brighton's. */
const NITQ_SINGLE_SITE = '/nitq';
const NITQ_SINGLE_SITE_KEY = 'nitq/brighton';
/** Brighton's division slugs then. */
const NITQ_SINGLE_SITE_DIVISIONS = ['u16', 'u19'] as const;

const liveEvents = (): TournamentEdition[] => TOURNAMENT_EDITIONS.filter((e) => e.kind === 'event' && e.state === 'live');

/** The older addresses an event's pages had: its own, and Brighton's while /nitq was one site. */
const olderBases = (e: TournamentEdition): string[] => [...(e.legacyPath ? [e.legacyPath] : []), ...(e.festivalKey === NITQ_SINGLE_SITE_KEY ? [NITQ_SINGLE_SITE] : [])];

/**
 * A club's page at one event (DESIGN §74.1), to its one page opened at that event. next.config.ts passes the moves
 * src/store/tournaments/club-page-moves.ts finds; every other club kept its slug, so a rule per address does.
 */
export function clubPageRedirects(moves: readonly ClubPageMove[]): TournamentRedirect[] {
  const out: TournamentRedirect[] = [];
  const seen = new Set<string>();
  for (const move of [...moves, ...FITCHBURG_MOVES]) {
    const e = editionOfFestivalKey(move.festivalKey);
    const destination = move.to === null ? `${e.path}/clubs` : `${move.to}#${editionAnchor(e.path)}`;
    for (const base of [...(move.olderOnly ? [] : [e.path]), ...olderBases(e)]) {
      const source = `${base}/clubs/${move.from}`;
      if (!seen.has(source)) out.push({ source, destination, permanent: true });
      seen.add(source);
    }
  }
  return [
    ...out,
    { source: `${TOURNAMENTS_PATH}/:series/:edition/clubs/:club`, destination: `${CLUB_PAGES}/:club#:series-:edition`, permanent: true },
    ...liveEvents().flatMap((e) => olderBases(e).map((base) => ({ source: `${base}/clubs/:club`, destination: `${CLUB_PAGES}/:club#${editionAnchor(e.path)}`, permanent: true }))),
  ];
}

/**
 * The page each of this site's clubs had at /national-clubs, to its one page (`pages`: '/clubs/htc' by 'htc-ca'). The
 * browser keeps an anchor of the old address, and the page has the same ones.
 */
export function siteClubRedirects(pages: ReadonlyMap<string, string>): TournamentRedirect[] {
  return [...pages].map(([from, destination]) => ({ source: `${CLUB_PAGES}/${from}`, destination, permanent: true }));
}

/** The single-site /nitq pages' addresses (Brighton's, Dec 18-20, 2026), each to Brighton's page now. */
export function nitqLegacyRedirects(): TournamentRedirect[] {
  const to = editionOfFestivalKey(NITQ_SINGLE_SITE_KEY).path;
  return [
    { source: `${NITQ_SINGLE_SITE}/schedule`, destination: `${to}/schedule`, permanent: true },
    { source: `${NITQ_SINGLE_SITE}/clubs`, destination: `${to}/clubs`, permanent: true },
    { source: `${NITQ_SINGLE_SITE}/teams/:team`, destination: `${to}/teams/:team`, permanent: true },
    ...NITQ_SINGLE_SITE_DIVISIONS.map((d) => ({ source: `${NITQ_SINGLE_SITE}/${d}`, destination: `${to}/${d}`, permanent: true })),
  ];
}

/**
 * The teams TourneyMachine renamed in December 2026, while a team's address still followed its name: each old address and
 * the team's now. It keeps its first one since (src/ingest/sources/tourneymachine/pages-event.ts).
 */
const RENAMED_TEAMS: ReadonlyArray<readonly [festivalKey: string, from: string, to: string]> = [
  ['nitq/downingtown', 'u16-delaware-sharks-u-6', 'u16-delaware-sharks'],
  ['nitq/downingtown', 'u19-ppa-heat', 'u19-ppa-1'],
  ['nitq/downingtown', 'u19-ppa-fire', 'u19-ppa-2'],
  ['nitq/downingtown', 'u19-purple', 'u19-uprise-purple'],
  ['nitq/fitchburg', 'u19-cape-ann-fhc-white', 'u19-cape-ann-fhc-silver'],
];

export function renamedTeamRedirects(): TournamentRedirect[] {
  return RENAMED_TEAMS.flatMap(([festivalKey, from, to]) => {
    const e = editionOfFestivalKey(festivalKey);
    return [e.path, ...olderBases(e)].map((base) => ({ source: `${base}/teams/${from}`, destination: `${e.path}/teams/${to}`, permanent: true }));
  });
}

/** The segments under /nitq the single-site rules take, which no NITQ site slug may be (tests check). */
export const NITQ_SINGLE_SITE_SEGMENTS: readonly string[] = ['schedule', 'clubs', 'teams', ...NITQ_SINGLE_SITE_DIVISIONS];

/** The archive's old hub (DESIGN §44), which the tournaments index took over (DESIGN §58.3). */
export const CLUB_RESULTS_PATH = '/club-results';

/** An archive file's id and series, and its division when it has one alone. */
export interface ArchiveEditionKey {
  id: string;
  series: string;
  onlyDivision: string | null;
  /** Its last day was over when the file was read: a league still being played may gain a division. */
  ended: boolean;
}

/** The page an archived edition's only division had, to the edition's own (DESIGN §74.2). */
export function onlyDivisionRedirects(editions: readonly ArchiveEditionKey[]): TournamentRedirect[] {
  return editions.flatMap((e) => {
    const at = archiveAddress(e);
    if (e.onlyDivision === null || editionByParams(at.series, at.edition)) return [];
    return [{ source: `${at.path}/${e.onlyDivision}`, destination: at.path, permanent: e.ended }];
  });
}

/**
 * The archive's old addresses (DESIGN §58.5): '/club-results' to the tournaments index, and for each past-results edition
 * its old page and its divisions' ('/club-results/cal-cup-2026', '/club-results/cal-cup-2026/u14-girls') to the pages
 * under /tournaments. One pair per edition: an edition's series is not its id's text ('national-hockey-festival-2025' is
 * /tournaments/festival/2025), so no one pattern serves them all.
 */
export function clubResultsRedirects(editions: ReadonlyArray<Pick<ArchiveEditionKey, 'id' | 'series' | 'onlyDivision'>>): TournamentRedirect[] {
  return [
    { source: CLUB_RESULTS_PATH, destination: TOURNAMENTS_PATH, permanent: true },
    ...editions.flatMap((e) => {
      const to = archiveAddress(e).path;
      return [
        { source: `${CLUB_RESULTS_PATH}/${e.id}`, destination: to, permanent: true },
        { source: `${CLUB_RESULTS_PATH}/${e.id}/:division`, destination: e.onlyDivision === null ? `${to}/:division` : to, permanent: true },
      ];
    }),
  ];
}

export interface TournamentRedirectInput {
  clubMoves: readonly ClubPageMove[];
  /** This site's clubs' pages, by the slug each had at /national-clubs. */
  siteClubs: ReadonlyMap<string, string>;
  /** The past-results files, whose pages were at /club-results. */
  past: readonly ArchiveEditionKey[];
  /** The ranking-results files. */
  ranking: readonly ArchiveEditionKey[];
}

/** Every tournament redirect, in the order scripts/bundler/print-redirects.ts must list them; [] in another sport's build. */
export function tournamentRedirects(
  enabled: boolean,
  { clubMoves, siteClubs, past, ranking }: TournamentRedirectInput = { clubMoves: [], siteClubs: new Map(), past: [], ranking: [] },
): TournamentRedirect[] {
  if (!enabled) return [];
  const short = TOURNAMENT_EDITIONS.filter((e) => e.shortPath !== null).map((e) => ({
    source: e.shortPath!,
    destination: e.path,
    permanent: false,
  }));
  const deep = liveEvents()
    .filter((e) => e.legacyPath !== null)
    .flatMap((e) => [
      // An old hub that is not also the series' short address (an NITQ site's) is permanent too.
      ...(e.legacyPath !== e.shortPath ? [{ source: e.legacyPath!, destination: e.path, permanent: true }] : []),
      { source: `${e.legacyPath}/:path+`, destination: `${e.path}/:path+`, permanent: true },
    ]);
  return [...clubPageRedirects(clubMoves), ...siteClubRedirects(siteClubs), ...onlyDivisionRedirects([...past, ...ranking]), ...renamedTeamRedirects(), ...nitqLegacyRedirects(), ...short, ...deep, ...clubResultsRedirects(past)];
}
