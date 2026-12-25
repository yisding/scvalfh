/**
 * The read API for data/<sport>/freshman.json: every registry school's freshman games, read from MaxPreps, with the
 * scores a school's own site gives where MaxPreps has none.
 *
 * The freshman level is the third level, after varsity and the JV. Built by `scripts/refresh/fetch-jv.ts --level
 * freshman` into a file of the JV file's shape, held to its own rules (src/domain/levels/freshman-file.ts). A build with
 * no freshman season id (src/catalog/sports/shape.ts `freshmanSportSeasonId`) has no freshman file, and every function
 * here answers as for a season with no games (`hasFreshmanLevel()` is false).
 *
 * Freshman games are kept apart from varsity and the JV, as the JV is kept apart from varsity: nothing here feeds a
 * standings table, a record, a leader board, a rating or a postseason picture of either level, and the site keeps no
 * freshman tables. A game is listed as MaxPreps files it, but for the rows named one by one in
 * src/domain/levels/jv-corrections.ts (`FRESHMAN_CORRECTIONS`) and the results in src/domain/levels/school-sites/, merged
 * by the JV's rules (src/domain/levels/jv-school-sites.ts). The JV file's other sources (si.com, league schedules) have no
 * freshman level. A game against MaxPreps' "Non Freshman Opponent" names that side in words
 * (src/domain/games/cross-level.ts).
 *
 * `SCVAL_FRESHMAN` swaps in another file through node:fs (Node only; never set it on a Worker).
 */

import { SPORT } from '../../catalog/sports/current';
import { FRESHMAN_SPORT_SEASON_ID } from '../../catalog/sports/current-season';
import { localDateKey } from '../../core/dates';
import { validateData } from '../../core/schema-primitives';
import { withCrossLevelNames } from '../../domain/games/cross-level';
import { byDateThenId } from '../../domain/games/game-order';
import { FreshmanFileSchema, type FreshmanFile } from '../../domain/levels/freshman-file';
import { FRESHMAN_CORRECTIONS, applyJvCorrections, type JvCorrectionResult } from '../../domain/levels/jv-corrections';
import { FRESHMAN_SCHOOL_SITES, mergeJvSchoolSites, type JvSchoolSiteMergeResult } from '../../domain/levels/jv-school-sites';
import type { JvTeam } from '../../domain/levels/level-file-schema';
import { levelGames } from '../../domain/levels/level-games';
import { rehostedSlugs } from '../../domain/levels/level-hosts';
import { withholdImplausibleStarts, withoutUnsetGames, type UnlistedGame } from '../../domain/levels/level-rows';
import { withholdLevelScores } from '../../domain/levels/tied-scores';
import { withWorkingLinks } from '../../domain/links/broken-links';
import type { Game } from '../../model/game';
import type { ContestId, TeamSlug } from '../../model/ids';
import { getBrokenLinks } from '../broken-links';
import { bundledFreshman } from '../bundled/freshman';
import { readOverride } from '../data-file';

/** This build's copy, or null in a build that does not cover the freshman level. */
const bundled: unknown = FRESHMAN_SPORT_SEASON_ID === null ? null : bundledFreshman;

function load(): FreshmanFile | null {
  if (bundled === null) return null;
  return validateData('freshman', FreshmanFileSchema, readOverride('src/store/levels/freshman.ts', 'SCVAL_FRESHMAN', bundled));
}

const file = load();
// A stream or ticket link that does not open its game is not shown (src/domain/links/broken-links.ts). It is dropped
// from the rows as MaxPreps gives them, before the corrections.
const corrections: JvCorrectionResult | null = file && applyJvCorrections(withWorkingLinks(file.games, getBrokenLinks()), FRESHMAN_CORRECTIONS);
const { listed, dropped } = withoutUnsetGames(corrections?.games ?? []);
// A level final in a sport that cannot end level (basketball) is no result: its score is withheld, as on the JV
// pages (src/domain/levels/tied-scores.ts), for a school's own page to fill.
const level = withholdLevelScores(withholdImplausibleStarts(listed).games, SPORT.scoring.allowsTies);
const schoolSites: JvSchoolSiteMergeResult | null =
  file &&
  mergeJvSchoolSites({
    games: level.games,
    sites: FRESHMAN_SCHOOL_SITES,
    today: localDateKey(file.fetchedAt),
    fetchedAt: file.fetchedAt,
  });
const SCHOOL_SITE_DIFFERS = new Map(schoolSites?.differs.map((d) => [d.contestId, d.note]));
const FRESHMAN = levelGames({
  games: withCrossLevelNames(schoolSites?.games ?? []).sort(byDateThenId),
  teams: file?.teams ?? [],
  withheld: level.withheld,
  gamePath: '/freshman/game',
});

/** The sentence beside a freshman game whose MaxPreps final was level in a sport with no ties (src/domain/levels/tied-scores.ts), or null. */
export function getFreshmanLevelScoreNote(game: Game): string | null {
  return FRESHMAN.levelScoreNote(game);
}

/** What the schools' own sites (src/domain/levels/jv-school-sites.ts) filled, added and disagreed with; null in a build without the level. */
export function getFreshmanSchoolSiteMerge(): JvSchoolSiteMergeResult | null {
  return schoolSites;
}

/** The sentence beside a freshman final a school's own page scores differently, or null. */
export function getFreshmanSchoolSiteDiffersNote(contestId: ContestId): string | null {
  return SCHOOL_SITE_DIFFERS.get(contestId) ?? null;
}

/** Whether this build covers the freshman level at all (girls soccer and boys basketball). */
export function hasFreshmanLevel(): boolean {
  return file !== null;
}

/** The validated freshman file, or null in a build without the level. */
export function getFreshmanFile(): FreshmanFile | null {
  return file;
}

/**
 * The file's rows not listed: those whose opponent or date is not set yet (src/domain/levels/level-rows.ts), and the
 * second copies a correction names.
 */
export function getFreshmanDropped(): readonly UnlistedGame[] {
  return [...dropped, ...(corrections?.excluded ?? [])];
}

/** What src/domain/levels/jv-corrections.ts `FRESHMAN_CORRECTIONS` changed; null in a build without the level. */
export function getFreshmanCorrections(): JvCorrectionResult | null {
  return corrections;
}

/** The address each game listed at the wrong school had → the one it has now (src/store/redirects/jv-games.ts). */
export function getFreshmanRehostedSlugs(): Readonly<Record<string, string>> {
  return rehostedSlugs(FRESHMAN.all(), FRESHMAN.slugOf, FRESHMAN_CORRECTIONS.hostFixes ?? {});
}

/** Every freshman game the site lists, oldest first. */
export function getFreshmanGames(): Game[] {
  return FRESHMAN.all();
}

/** Every date (YYYY-MM-DD) with a freshman game, ascending. */
export function getFreshmanDates(): string[] {
  return [...new Set(FRESHMAN.all().map((g) => g.dateKey))].sort();
}

/** One school's freshman entry (its MaxPreps status and page); undefined in a build without the level. */
export function getFreshmanTeam(slug: TeamSlug): JvTeam | undefined {
  return FRESHMAN.team(slug);
}

/** A school's freshman games, oldest first. */
export function getFreshmanGamesForTeam(slug: TeamSlug): Game[] {
  return FRESHMAN.ofTeam(slug);
}

/** Every freshman game on one date (YYYY-MM-DD), by time. */
export function getFreshmanGamesOn(dateKey: string): Game[] {
  return FRESHMAN.on(dateKey);
}

/** A freshman game's URL segment (`/freshman/game/<slug>`); undefined only for a contest that is not a listed game. */
export function getFreshmanGameSlug(contestId: ContestId): string | undefined {
  return FRESHMAN.slugOf(contestId);
}

/** `/freshman/game/<slug>`: the one way a freshman game's page is linked. Undefined only for a game not listed. */
export function freshmanGameHref(game: Pick<Game, 'contestId'>): string | undefined {
  return FRESHMAN.hrefOf(game);
}

/** The freshman game at a slug; undefined for any other segment. */
export function getFreshmanGameBySlug(slug: string): Game | undefined {
  return FRESHMAN.bySlug(slug);
}

/** Every freshman game's slug, in date order: the /freshman/game/[id] pages' params. */
export function getFreshmanGameSlugs(): string[] {
  return FRESHMAN.slugs();
}

/** When the freshman file was read (ISO UTC); null in a build without the level. */
export function getFreshmanFetchedAt(): string | null {
  return file?.fetchedAt ?? null;
}
