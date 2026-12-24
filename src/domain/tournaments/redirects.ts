/**
 * The tournament pages' old and short addresses (DESIGN §57.3), as next.config.ts `redirects()` rules, field hockey's
 * build alone (`enabled`, as the other sport-specific rules are):
 *
 * - a series' short address ('/festival', '/shootingstar', '/winterescape', '/sunshine', '/nitq') is a TEMPORARY
 *   redirect (307) to the series' current edition, so next year's edition can take the name;
 * - an old deep link ('/festival/schedule', '/nitq/brighton/u16') is a PERMANENT redirect (308) to the same page of
 *   the edition it was ('/tournaments/festival/2026/schedule', '/tournaments/nitq-brighton/2027/u16'); an NITQ
 *   site's old hub ('/nitq/brighton') too;
 * - the single-site /nitq pages' addresses before the season hub (Dec 18-20, 2026: Brighton's alone, DESIGN §49.8:
 *   '/nitq/schedule', '/nitq/clubs/…', '/nitq/teams/…', '/nitq/u16', '/nitq/u19') are permanent redirects straight to
 *   Brighton's new addresses, in one hop;
 * - a club whose slug was renamed (clubRenameRedirects below) has its old club page, at the old address, a permanent
 *   redirect to its new one, in one hop;
 * - the archive's old addresses (DESIGN §58.5: '/club-results', each past edition's page and its divisions') are
 *   permanent redirects to the tournaments index and the edition's pages under /tournaments, in one hop.
 *
 * Rules are tried in order and the first match wins, so the most specific come first: the club renames, then the
 * single-site NITQ addresses, then the short addresses (exact), then the deep links, then the archive's (no source
 * of theirs is another rule's). No moved route has an OG image of
 * its own (each takes the root card), so there is no image to redirect.
 *
 * Pure: it reads src/domain/tournaments/editions.ts alone (the archive's editions are passed in). Vercel allows 1,024
 * redirects in a config; tests/domain/tournaments/tournaments-redirects.test.ts counts next.config.ts' total and fails
 * well before that.
 */

import { TOURNAMENTS_PATH, TOURNAMENT_EDITIONS, archiveAddress, editionOfFestivalKey, type TournamentEdition } from './editions';

export interface TournamentRedirect {
  source: string;
  destination: string;
  permanent: boolean;
}

/**
 * A club slug renamed on the event pages (the club registry's `aliases`): `from` was the slug, `to` is the one now.
 * `festivalKeys` names the events whose pages had the old slug ('festival', 'nitq/brighton'); without it every
 * live-family edition gets the rule, which costs one or two redirects an edition.
 */
export interface ClubSlugRename {
  from: string;
  to: string;
  festivalKeys?: readonly string[];
}

/** The single-site NITQ pages' prefix (Dec 18-20, 2026), which were Brighton's. */
const NITQ_SINGLE_SITE = '/nitq';
const NITQ_SINGLE_SITE_KEY = 'nitq/brighton';
/** Brighton's division slugs then. */
const NITQ_SINGLE_SITE_DIVISIONS = ['u16', 'u19'] as const;

const liveEvents = (): TournamentEdition[] => TOURNAMENT_EDITIONS.filter((e) => e.kind === 'event' && e.state === 'live');

/**
 * Renamed club slugs (DESIGN §57.3): each rename's old club page, at the address the edition had before /tournaments
 * (the only address the old slug ever had), is a permanent redirect to the new club page, in one hop. next.config.ts
 * passes the list src/store/tournaments/tournaments.ts tournamentClubRenames makes from the club registry's `aliases`.
 */
export function clubRenameRedirects(renames: readonly ClubSlugRename[]): TournamentRedirect[] {
  const out: TournamentRedirect[] = [];
  for (const r of renames) {
    if (r.from === r.to) continue;
    const editions = r.festivalKeys ? r.festivalKeys.map((k) => editionOfFestivalKey(k)) : liveEvents();
    for (const e of editions) {
      const destination = `${e.path}/clubs/${r.to}`;
      if (e.legacyPath) out.push({ source: `${e.legacyPath}/clubs/${r.from}`, destination, permanent: true });
      if (e.festivalKey === NITQ_SINGLE_SITE_KEY) out.push({ source: `${NITQ_SINGLE_SITE}/clubs/${r.from}`, destination, permanent: true });
    }
  }
  return out;
}

/** The single-site /nitq pages' addresses (Brighton's, Dec 18-20, 2026), each to Brighton's page now. */
export function nitqLegacyRedirects(enabled: boolean): TournamentRedirect[] {
  if (!enabled) return [];
  const to = editionOfFestivalKey(NITQ_SINGLE_SITE_KEY).path;
  return [
    { source: `${NITQ_SINGLE_SITE}/schedule`, destination: `${to}/schedule`, permanent: true },
    { source: `${NITQ_SINGLE_SITE}/clubs`, destination: `${to}/clubs`, permanent: true },
    { source: `${NITQ_SINGLE_SITE}/clubs/:club`, destination: `${to}/clubs/:club`, permanent: true },
    { source: `${NITQ_SINGLE_SITE}/teams/:team`, destination: `${to}/teams/:team`, permanent: true },
    ...NITQ_SINGLE_SITE_DIVISIONS.map((d) => ({ source: `${NITQ_SINGLE_SITE}/${d}`, destination: `${to}/${d}`, permanent: true })),
  ];
}

/** The segments under /nitq the single-site rules take, which no NITQ site slug may be (tests check). */
export const NITQ_SINGLE_SITE_SEGMENTS: readonly string[] = ['schedule', 'clubs', 'teams', ...NITQ_SINGLE_SITE_DIVISIONS];

/** The archive's old hub (DESIGN §44), which the tournaments index took over (DESIGN §58.3). */
export const CLUB_RESULTS_PATH = '/club-results';

/**
 * The archive's old addresses (DESIGN §58.5), permanent, in one hop: '/club-results' to the tournaments index, and for
 * each past-results edition its old page and its divisions' ('/club-results/cal-cup-2026', '/club-results/cal-cup-2026/
 * u14-girls') to the edition's address under /tournaments. One pair per edition: an edition's series is not its id's
 * text ('national-hockey-festival-2025' is /tournaments/festival/2025), so no one pattern serves them all.
 * scripts/bundler/print-redirects.ts passes the files' ids and series, read in Node at config time
 * (src/store/tournaments/past-results.ts readPastEditionKeys).
 */
export function clubResultsRedirects(enabled: boolean, editions: ReadonlyArray<{ id: string; series: string }>): TournamentRedirect[] {
  if (!enabled) return [];
  return [
    { source: CLUB_RESULTS_PATH, destination: TOURNAMENTS_PATH, permanent: true },
    ...editions.flatMap((e) => {
      const to = archiveAddress(e).path;
      return [
        { source: `${CLUB_RESULTS_PATH}/${e.id}`, destination: to, permanent: true },
        { source: `${CLUB_RESULTS_PATH}/${e.id}/:division`, destination: `${to}/:division`, permanent: true },
      ];
    }),
  ];
}

/** Every tournament redirect, in the order scripts/bundler/print-redirects.ts must list them. */
export function tournamentRedirects(
  enabled: boolean,
  clubRenames: readonly ClubSlugRename[] = [],
  pastEditions: ReadonlyArray<{ id: string; series: string }> = [],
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
  return [...clubRenameRedirects(clubRenames), ...nitqLegacyRedirects(true), ...short, ...deep, ...clubResultsRedirects(true, pastEditions)];
}
