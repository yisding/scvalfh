/**
 * How si.com's high-school stats (formerly SBLive / Scorebook Live) are asked: the address of each page read, the
 * leagues' slugs, and the HTTP options every read uses. scorebooklive.com redirects here, so redirects must be followed
 * or a 200-byte stub is parsed as the page.
 */

import { LEAGUES } from '../../../catalog/leagues/leagues';
import { SBLIVE_WEB } from '../../../catalog/sports/current-season';
import { CHROME_USER_AGENT, type HttpClientOptions } from '../http';

export const SBLIVE_HOST = 'https://www.si.com';

export function sbliveTeamGamesUrl(sbliveSlug: string): string {
  return `${SBLIVE_WEB}/teams/${sbliveSlug}/games`;
}

/** The statewide daily scoreboard. `date` is YYYY-MM-DD. */
export function sbliveScoresUrl(date: string): string {
  return `${SBLIVE_WEB}/scores?date=${date}`;
}

/**
 * One si.com league's daily scoreboard (`leagueSlug` from `LEAGUES[].sblive.leagueSlugs`): every game a member of
 * the league plays that day, league or not, with no 24-game cut (read 2026-11-21: SCVAL De Anza girls soccer on
 * 2026-12-08, four games, `hasNextPage` false). `date` is YYYY-MM-DD.
 */
export function sbliveLeagueScoresUrl(leagueSlug: string, date: string): string {
  return `${SBLIVE_WEB}/leagues/${leagueSlug}/scores?date=${date}`;
}

/**
 * A si.com game page URL from a payload's `webPath`, or null when the path is not a plain URL path
 * (whitespace, a scheme, a query, anything outside RFC 3986's unreserved set plus `%` and `/`). The result
 * always passes the snapshot schema's httpUrl, so one malformed upstream row can never fail a run.
 */
export function sbliveGameUrl(webPath: string | null | undefined): string | null {
  if (!webPath || !/^\/[A-Za-z0-9._~%/-]+$/.test(webPath)) return null;
  return `${SBLIVE_HOST}/high-school/stats${webPath}`;
}

/**
 * si.com league standings slugs, from config (`LEAGUES[].sblive.leagueSlugs`) — used ONLY to harvest
 * team web paths, never for membership. The harvest (a league's `/leagues/<slug>/standings` page, then
 * `parseStandingsTeamRefs` and `harvestTeamWebPaths`) is a manual research path for recovering
 * registry team ids: the cron never runs it (DATA-SOURCES §5.3).
 */
export const SBLIVE_LEAGUE_SLUGS: readonly string[] = LEAGUES.flatMap((l) => l.sblive.leagueSlugs);

/**
 * The HTTP options every si.com request uses (LiveTransport). A Chrome-like UA is
 * required (si.com answers 403 to any other) and the requests are spaced and serial: a run reads up to 15 statewide
 * scoreboards, 30 league scoreboards and 8 team pages (DATA-SOURCES §5.0).
 */
export const SBLIVE_HTTP_OPTIONS: Readonly<HttpClientOptions> = Object.freeze({
  userAgent: CHROME_USER_AGENT,
  concurrency: 1,
  spacingMs: 1000,
});
