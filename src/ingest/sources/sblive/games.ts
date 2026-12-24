/**
 * si.com's pages → its rows of games: a team's games page, a day's statewide scoreboard and a league's scoreboard, each
 * side resolved to a registry team (./identity.ts).
 *
 * What the rows are for: a cross-check of MaxPreps' scores (src/ingest/crosscheck/sblive-crosscheck.ts) and, by the
 * mechanical rules of src/ingest/crosscheck/backfill.ts alone, a score MaxPreps lacks or has clearly wrong. Three
 * things on the pages are never used, because they are wrong for 2026-27: which teams make up a division (its "De Anza"
 * holds two El Camino teams), `standing.leagueRecord`, and `gameTypeLabel` (league or not). Held by
 * tests/ingest/sources/sblive/.
 */

import { z } from 'zod';

import { SPORT } from '../../../catalog/sports/current';
import { isWithdrawnSchool } from '../../../catalog/teams/resolve-team';
import { sideJoinKey } from '../../../catalog/teams/team-keys';
import { localDateKey } from '../../../core/dates';
import type { TeamSlug } from '../../../model/ids';
import { resolveSbliveSide, sbliveIdsFrom, type SbliveResolution, type SbliveSideRef } from './identity';
import { LeagueScoreboardPropsSchema, scoreboardGames, ScoreboardPropsSchema, TeamGamesPropsSchema } from './payload';
import { requireBlock } from './react-props';
import { SBLIVE_HOST, sbliveGameUrl, sbliveLeagueScoresUrl, sbliveScoresUrl, sbliveTeamGamesUrl } from './requests';

/** A si.com game id as published in `sblive:<id>` contest ids: digits only, else null. */
export function sbliveGameIdOf(id: unknown): string | null {
  const s = String(id ?? '').trim();
  return /^\d+$/.test(s) ? s : null;
}

/** Called once per payload row a parser had to drop (a non-numeric game id). */
export type SbliveParseWarn = (message: string) => void;

export interface SbliveSide {
  /** si.com's display name, verbatim. */
  name: string;
  /** Numeric si.com TEAM id when the payload exposes one (web path, raw id or team-logo URL). */
  sbliveTeamId: string | null;
  /** Numeric si.com SCHOOL id from a school-logo URL, when present. */
  sbliveSchoolId?: string | null;
  /** Our slug (resolveSbliveSide); null for a school that is not one of our teams or cannot be told apart. */
  slug: TeamSlug | null;
  /** How `slug` was resolved. D2 backfill accepts only 'team-id' and 'school-id' (DATA-SOURCES §5.2). */
  via: SbliveResolution['via'];
  /** Why the side did not resolve, when it did not. */
  refused?: SbliveResolution['refused'];
  score: number | null;
}

export interface SbliveGame {
  sbliveGameId: string;
  /** ISO with offset, exactly as si.com published it. */
  dateIso: string;
  /** YYYY-MM-DD in America/Los_Angeles. */
  dateKey: string;
  /** UNORDERED pair, sorted so the join key is stable; home/away is never taken from here. */
  sides: [SbliveSide, SbliveSide];
  /** statusId 3 === final (`shortStatusText` "F"). */
  isFinal: boolean;
  /** true only when BOTH sides carry a number. */
  isScored: boolean;
  url: string | null;
  /** Kept for the log only. NEVER used to decide isLeague (DATA-SOURCES §1.2 caveat 2). */
  gameTypeLabel: string | null;
  origin: 'team-games' | 'scoreboard';
}

function toScore(text: string | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function makeSide(ref: SbliveSideRef & { name: string }, score: number | null): SbliveSide {
  const { teamId, schoolId } = sbliveIdsFrom(ref);
  const r = resolveSbliveSide(ref);
  return {
    name: ref.name,
    sbliveTeamId: teamId,
    sbliveSchoolId: schoolId,
    slug: r.slug,
    via: r.via,
    ...(r.refused ? { refused: r.refused } : {}),
    score,
  };
}

/** Sorted so `pairKey` is order-independent. */
function orderSides(a: SbliveSide, b: SbliveSide): [SbliveSide, SbliveSide] {
  const ka = a.slug ?? a.name.toLowerCase();
  const kb = b.slug ?? b.name.toLowerCase();
  return ka <= kb ? [a, b] : [b, a];
}

/** The unordered-pair half of the cross-check join key. */
export function sblivePairKey(sides: readonly SbliveSide[]): string {
  return sides.map(sideJoinKey).sort().join('~');
}

export function sbliveGameKey(game: Pick<SbliveGame, 'dateKey' | 'sides'>): string {
  return `${game.dateKey}|${sblivePairKey(game.sides)}`;
}

/** Parse a team `/games` page. Featured side is the team whose page it is. */
export function parseTeamGamesPage(html: string, url = sbliveTeamGamesUrl(''), warn?: SbliveParseWarn): SbliveGame[] {
  const props = TeamGamesPropsSchema.parse(requireBlock(html, 'teams/Games', url));
  const team = props.query.team;
  const out: SbliveGame[] = [];
  for (const node of team.games.nodes) {
    const featuredName = node.featured.team?.name ?? team.name ?? null;
    if (!featuredName) continue;
    const gameId = sbliveGameIdOf(node.id);
    if (gameId === null) {
      warn?.(`si.com row with a non-numeric game id ${JSON.stringify(String(node.id))} ignored (${url})`);
      continue;
    }
    const mine = makeSide(
      {
        name: featuredName,
        webPath: node.featured.team?.webPath ?? team.webPath ?? null,
        rawId: node.featured.team?.id ?? team.id,
        image: node.featured.team?.image ?? team.image ?? null,
      },
      toScore(node.featured.scoreText),
    );
    const theirs = makeSide(
      {
        name: node.opponent.team.name,
        webPath: node.opponent.team.webPath,
        rawId: node.opponent.team.id,
        image: node.opponent.team.image,
      },
      toScore(node.opponent.scoreText),
    );
    const sides = orderSides(mine, theirs);
    out.push({
      sbliveGameId: gameId,
      dateIso: node.date,
      dateKey: localDateKey(node.date),
      sides,
      isFinal: node.statusId === 3,
      isScored: sides[0].score !== null && sides[1].score !== null,
      url: sbliveGameUrl(node.webPath),
      gameTypeLabel: node.gameTypeLabel ?? null,
      origin: 'team-games',
    });
  }
  return out;
}

/**
 * Parse the statewide `?date=` scoreboard. Its `gameTeams[]` carry a name, a score and a logo URL
 * but no webPath and no isHome, which is exactly why the cross-check joins on an UNORDERED pair and
 * why identity comes from the logo URL's si.com team or school id (DATA-SOURCES §5.2).
 */
export function parseScoresPage(html: string, url = sbliveScoresUrl(''), warn?: SbliveParseWarn): SbliveGame[] {
  return parseScoresDay(html, url, warn).games;
}

/** The statewide scoreboard's rows, and whether si.com cut the day short (its 24-game page: see below). */
export function parseScoresDay(
  html: string,
  url = sbliveScoresUrl(''),
  warn?: SbliveParseWarn,
): { games: SbliveGame[]; truncated: boolean } {
  const props = ScoreboardPropsSchema.parse(requireBlock(html, 'games/GenderSportIndex', url));
  return scoreboardDayRows(props.query.scoreboardDate.games, url, warn);
}

/**
 * Parse one si.com league's scoreboard for `date` (`sbliveLeagueScoresUrl`): the statewide page's rows, under
 * `query.organization` of an `organizations/Scores` block. A page for another league than `leagueSlug` (si.com
 * renumbering one, as it moved 2579-scval-deanza to 3912-scval-de-anza) is refused, never read as this one's.
 *
 * A league with no game on `date` is served its nearest earlier day with games instead, with a 200 and that day's
 * own `scoreboardDate.date` (read 2026-11-21: 3913-scval-el-camino asked for 2026-11-18 served 2026-02-25, last
 * season). Such a page says the league played nothing that day, so it gives no rows, never the other day's.
 */
export function parseLeagueScoresPage(
  html: string,
  leagueSlug: string,
  date: string,
  url = sbliveLeagueScoresUrl(leagueSlug, date),
  warn?: SbliveParseWarn,
): SbliveGame[] {
  const props = LeagueScoreboardPropsSchema.parse(requireBlock(html, 'organizations/Scores', url));
  const org = props.query.organization;
  // Held to the slug it names, and a page that names none is no page of this league's either.
  if (org.slug !== leagueSlug) {
    throw new Error(`si.com league scoreboard is for ${org.slug ?? 'no league slug'}, not ${leagueSlug} (${url})`);
  }
  if (org.scoreboardDate.date !== date) return [];
  return scoreboardDayRows(org.scoreboardDate.games, url, warn).games.filter((g) => g.dateKey === date);
}

function scoreboardDayRows(
  games: z.output<typeof scoreboardGames>,
  url: string,
  warn?: SbliveParseWarn,
): { games: SbliveGame[]; truncated: boolean } {
  // Pagination (checked 2026-10-06): the page server-renders the day's first 24 games
  // (`pageInfo: { endCursor: 'MjQ', hasNextPage: true }`, totalCount 29 that day) and the browser loads
  // the rest through si.com's own GraphQL client. The URL takes no page or cursor parameter (`&after=`,
  // `&page=2` and `&cursor=` all return the same first 24), so a later page cannot be read from here.
  // With the Southern California teams a busy day passes 24, so a truncated day is said, never silently
  // taken for the whole day: it only lowers coverage (the run reads that day's league scoreboards, and an uncovered
  // game is planned for a team page or waits for a later run; src/ingest/crosscheck/backfill/sblive-rows.ts scoreboardCoverage is
  // positive-only), never a conclusion. A league page is never cut (DATA-SOURCES §1.2 caveat 10).
  const total = games.totalCount ?? null;
  const truncated = Boolean(games.pageInfo?.hasNextPage) || (total !== null && total > games.nodes.length);
  if (truncated) {
    warn?.(
      `si.com scoreboard lists ${games.nodes.length} of ${total ?? 'more'} games; the rest load in the browser and are not read (${url})`,
    );
  }
  const out: SbliveGame[] = [];
  for (const node of games.nodes) {
    if (node.gameTeams.length !== 2) continue;
    const gameId = sbliveGameIdOf(node.id);
    if (gameId === null) {
      warn?.(`si.com row with a non-numeric game id ${JSON.stringify(String(node.id))} ignored (${url})`);
      continue;
    }
    const [a, b] = node.gameTeams.map((gt) =>
      makeSide(
        { name: gt.team.name, webPath: gt.team.webPath, rawId: gt.team.id, image: gt.team.image },
        toScore(gt.scoreText),
      ),
    );
    const sides = orderSides(a, b);
    out.push({
      sbliveGameId: gameId,
      dateIso: node.date,
      dateKey: localDateKey(node.date),
      sides,
      isFinal: node.statusId === 3,
      isScored: sides[0].score !== null && sides[1].score !== null,
      url: sbliveGameUrl(node.webPath),
      gameTypeLabel: null,
      origin: 'scoreboard',
    });
  }
  return { games: out, truncated };
}

/** Dedupe on the (date, unordered pair) key, preferring the row that actually carries scores. */
export function dedupeSbliveGames(games: readonly SbliveGame[]): SbliveGame[] {
  const best = new Map<string, SbliveGame>();
  for (const g of games) {
    const key = sbliveGameKey(g);
    const prior = best.get(key);
    const rank = (x: SbliveGame) => (x.isScored ? 2 : 0) + (x.isFinal ? 1 : 0);
    if (!prior || rank(g) > rank(prior)) best.set(key, g);
  }
  return [...best.values()].sort((a, b) =>
    a.dateKey === b.dateKey ? sblivePairKey(a.sides).localeCompare(sblivePairKey(b.sides)) : a.dateKey.localeCompare(b.dateKey),
  );
}

/** A real California field hockey game page. Anything else (e.g. a `/new-york/` duplicate) is junk. */
export const SBLIVE_GAME_PATH_PREFIX = `/california/${SPORT.sblive.slug}/games/`;

/** True when the row links a `/california/field-hockey/games/…` page (D2 rule 7). */
export function isCaliforniaGameRow(game: Pick<SbliveGame, 'url'>): boolean {
  return game.url !== null && game.url.startsWith(`${SBLIVE_HOST}/high-school/stats${SBLIVE_GAME_PATH_PREFIX}`);
}

/** A side of a JV-only or withdrawn team (DATA_QUALITY.sbliveIgnoredTeamIds or a league's withdrawnNames). */
export function isIgnoredSbliveSide(side: Pick<SbliveSide, 'refused' | 'name'>): boolean {
  return side.refused === 'ignored-team' || isWithdrawnSchool(side.name);
}
