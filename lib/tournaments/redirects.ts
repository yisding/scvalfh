/**
 * The tournament pages' old and short addresses (DESIGN §56.3), as next.config.ts `redirects()` rules, field hockey's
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
 * - a club whose slug was renamed (clubRenameRedirects, the hook below) has its old club page, at the old address
 *   and the new, a permanent redirect to its new one, in one hop.
 *
 * Rules are tried in order and the first match wins, so the most specific come first: the club renames, then the
 * single-site NITQ addresses, then the short addresses (exact), then the deep links. No moved route has an OG image of
 * its own (each takes the root card), so there is no image to redirect.
 *
 * Pure: it reads lib/tournaments/registry.ts alone. Vercel allows 1,024 redirects in a config;
 * tests/tournaments-redirects.test.ts counts next.config.ts' total and fails well before that.
 */

import { TOURNAMENT_EDITIONS, editionOfFestivalKey, type TournamentEdition } from './registry';

export interface TournamentRedirect {
  source: string;
  destination: string;
  permanent: boolean;
}

/**
 * A club slug renamed on the event pages (the club registry's `aliases`): `from` was the slug, `to` is the one now.
 * `festivalKeys` names the events whose pages had the old slug ('festival', 'nitq/brighton'); without it every
 * live-family edition gets the rule pair, which costs two to three redirects an edition.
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
 * THE HOOK for renamed club slugs (DESIGN §56.3): each rename's old club page, at the edition's address and at the
 * address the edition had before /tournaments, is a permanent redirect to the new club page, in one hop. Fill the list
 * next.config.ts passes (TOURNAMENT_CLUB_RENAMES) from the club registry's `aliases`.
 */
export function clubRenameRedirects(renames: readonly ClubSlugRename[]): TournamentRedirect[] {
  const out: TournamentRedirect[] = [];
  for (const r of renames) {
    if (r.from === r.to) continue;
    const editions = r.festivalKeys ? r.festivalKeys.map((k) => editionOfFestivalKey(k)) : liveEvents();
    for (const e of editions) {
      const destination = `${e.path}/clubs/${r.to}`;
      out.push({ source: `${e.path}/clubs/${r.from}`, destination, permanent: true });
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

/** Every tournament redirect, in the order next.config.ts must list them. */
export function tournamentRedirects(enabled: boolean, clubRenames: readonly ClubSlugRename[] = []): TournamentRedirect[] {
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
  return [...clubRenameRedirects(clubRenames), ...nitqLegacyRedirects(true), ...short, ...deep];
}
