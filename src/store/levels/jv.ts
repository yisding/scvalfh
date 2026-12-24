/**
 * The read API for data/field-hockey/jv.json — every registry school's JV games (MaxPreps, corrected by
 * src/domain/levels/jv-corrections.ts and supplemented by si.com: src/domain/levels/jv-merge.ts, then by the school athletics
 * sites transcribed in src/domain/levels/jv-school-sites.ts).
 *
 * Built by `scripts/refresh/fetch-jv.ts`. Imported so the build bundles it, for the reason src/store/players/rosters.ts
 * gives: a Worker has no project filesystem. Validated and merged once at module scope, so a bad
 * file fails at import time rather than half-way through a render. `SCVAL_JV` swaps in another
 * file through node:fs (Node only; never set it on a Worker).
 *
 * "Today" for the merge is the file's own fetchedAt in America/Los_Angeles, never the wall clock,
 * so a given commit builds the same pages whenever it is built.
 *
 * JV games stay apart from varsity: nothing here feeds a varsity standings table, a leader board,
 * a rating or a postseason picture. The JV tables are their own (src/domain/levels/jv-standings.ts): a JV game is
 * a league game when its varsity counterpart is, read from the snapshot (src/store/season/snapshot.ts), and the
 * games this module serves carry that classification as `countsFor`.
 */

import bundledFieldHockey from '../../../data/field-hockey/jv.json';
import bundledBasketball from '../../../data/basketball/jv.json';
import bundledVolleyball from '../../../data/volleyball/jv.json';
import bundledSoccer from '../../../data/soccer/jv.json';
import bundledValSoccer from '../../../data/val-soccer/jv.json';
import { getOfficialFixtures } from '../season/games';
import { getSnapshot } from '../season/snapshot';
import { readOverride } from '../data-file';
import { validateData } from '../../core/schema-primitives';
import { byDateThenId } from '../../domain/games/game-order';
import { localDateKey } from '../../core/dates';
import { withCrossLevelNames } from '../../domain/games/cross-level';
import { LEDGER_VIEW } from '../../domain/corrections/ledger';
import { assignGameSlugs } from '../../domain/games/game-urls';
import { JV_CORRECTIONS, applyJvCorrections, type JvCorrectionResult } from '../../domain/levels/jv-corrections';
import { jvCopiedScoreNote, withholdCopiedScores, type JvCopiedScore } from '../../domain/levels/jv-copied-scores';
import { levelScoreNote, withholdLevelScores, type LevelScore } from '../../domain/levels/tied-scores';
import { mergeJv, type JvMergeResult } from '../../domain/levels/jv-merge';
import { jvSlotsOf, mergeJvOfficial, type JvOfficialMergeResult, type JvSlot } from '../../domain/levels/jv-official';
import { mergeJvAdded, type JvAddedMergeResult } from '../../domain/levels/jv-added';
import { mergeJvSchoolSites, type JvSchoolSiteMergeResult } from '../../domain/levels/jv-school-sites';
import { JvFileSchema, type JvFile, type JvTeam } from '../../domain/levels/jv-schema';
import {
  classifyJvGames,
  computeJvStandings,
  jvVarsityTwins,
  withJvClassification,
  type JvClassification,
  type JvDivisionTable,
} from '../../domain/levels/jv-standings';
import type { BoxScore } from '../../domain/players/player-stats-schema';
import type { GameStatsEntry } from '../players/player-stats';
import { SPORT } from '../../catalog/sports/current';
import type { ContestId, DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { Game } from '../../model/game';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

function load(): JvFile {
  return validateData('jv', JvFileSchema, readOverride('src/store/levels/jv.ts', 'SCVAL_JV', bundled));
}

const file = load();
const corrections: JvCorrectionResult = applyJvCorrections(file.games);
// A MaxPreps JV final level on the scoreboard in a sport that cannot end level (basketball, volleyball) loses its
// score here, as a copied score does below, so the sources merged after fill it where they have the game
// (src/domain/levels/tied-scores.ts).
const level = withholdLevelScores(corrections.games, SPORT.scoring.allowsTies);
// A MaxPreps JV final scored exactly like the same day's varsity game loses its score here, so the sources merged
// below fill it where they have the game (src/domain/levels/jv-copied-scores.ts).
const copied = withholdCopiedScores(level.games, getSnapshot().games);
const merged: JvMergeResult = mergeJv({
  games: copied.games,
  sblive: file.sblive,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
  scoring: SPORT.scoring,
});
const schoolSites: JvSchoolSiteMergeResult = mergeJvSchoolSites({
  games: merged.games,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
});
const SCHOOL_SITE_DIFFERS = new Map(schoolSites.differs.map((d) => [d.contestId, d.note]));
// The league's own JV schedule, where its document has one: lists a JV game no source has yet (src/domain/levels/jv-official.ts).
const JV_SLOTS: readonly JvSlot[] = jvSlotsOf(getSnapshot().games, getOfficialFixtures());
const official: JvOfficialMergeResult = mergeJvOfficial({
  games: schoolSites.games,
  slots: JV_SLOTS,
  fetchedAt: file.fetchedAt,
});
// The JV game of a varsity game no feed lists, where the source gives one (src/domain/levels/jv-added.ts).
const reported: JvAddedMergeResult = mergeJvAdded({
  games: official.games,
  added: LEDGER_VIEW.listed,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
});
const classes: ReadonlyMap<ContestId, JvClassification> = classifyJvGames(
  reported.games,
  getSnapshot().games,
  getOfficialFixtures(),
  JV_CORRECTIONS.leagueGames,
  { claims: official.claims, divisions: new Set(JV_SLOTS.map((s) => s.division)) },
);
// A game against MaxPreps' "Non JV Opponent" names that side in words (src/domain/games/cross-level.ts), before its slug is made.
const games: Game[] = withCrossLevelNames(withJvClassification(reported.games, classes));
/** The divisions whose schedule schedules the JV round: a bundle carries a JV slot on every fixture or on none. */
const JV_SCHEDULED_DIVISIONS: ReadonlySet<DivisionId> = new Set(JV_SLOTS.map((s) => s.division));
const tables: JvDivisionTable[] = computeJvStandings(games, classes, localDateKey(file.fetchedAt), JV_SCHEDULED_DIVISIONS);
const TEAM_BY_SLUG = new Map<string, JvTeam>(file.teams.map((t) => [t.slug, t]));

// Every JV game's page, `/jv/game/<slug>`: the slug a varsity game of the same facts would have (src/domain/games/game-slug.ts),
// `-2` on the second game of a same-day pair, by start time then contest id (src/domain/games/game-urls.ts rule 1, with no history:
// the JV file stores no slugs, so a JV game moved to another day is at its new date's URL and the old one is gone).
const JV_SLUG_BY_ID: ReadonlyMap<ContestId, string> = assignGameSlugs(games, () => undefined);
const JV_GAME_BY_SLUG = new Map<string, Game>(games.map((g) => [JV_SLUG_BY_ID.get(g.contestId) as string, g]));
const TWINS = jvVarsityTwins(games, getSnapshot().games);

export function getJvFile(): JvFile {
  return file;
}

/** The merge's outcome, before classification: every published JV game and what si.com changed. */
export function getJvMerge(): JvMergeResult {
  return merged;
}

/** What the league's own JV schedule added, timed and matched (src/domain/levels/jv-official.ts), after the other merges. */
export function getJvOfficialMerge(): JvOfficialMergeResult {
  return official;
}

/** Every JV game the site lists, classified, oldest first. */
export function getJvGames(): Game[] {
  return [...games].sort(byDateThenId);
}

/** Whether a division's official schedule schedules its JV round (its fixtures carry JV slots). */
export function isJvScheduledDivision(division: DivisionId): boolean {
  return JV_SCHEDULED_DIVISIONS.has(division);
}

/** MaxPreps JV rows left out or re-pointed by src/domain/levels/jv-corrections.ts, before the merge. */
export function getJvCorrections(): JvCorrectionResult {
  return corrections;
}

/** What the school athletics sites (src/domain/levels/jv-school-sites.ts) filled, added and disagreed with, after the si.com merge. */
export function getJvSchoolSiteMerge(): JvSchoolSiteMergeResult {
  return schoolSites;
}

/** The sentence under a JV final a school's own page scores differently, or null. */
export function getJvSchoolSiteDiffersNote(contestId: ContestId): string | null {
  return SCHOOL_SITE_DIFFERS.get(contestId) ?? null;
}

/** The MaxPreps JV finals scored exactly like their varsity game, withheld before the merge (src/domain/levels/jv-copied-scores.ts). */
export function getJvCopiedScores(): ReadonlyMap<ContestId, JvCopiedScore> {
  return copied.withheld;
}

/** The sentence beside a JV game whose MaxPreps score was its varsity game's: what MaxPreps had and what is shown. */
export function getJvCopiedScoreNote(game: Game): string | null {
  const entry = copied.withheld.get(game.contestId);
  return entry ? jvCopiedScoreNote(game, entry) : null;
}

/** The MaxPreps JV finals level on the scoreboard in a sport with no ties, withheld before the merge (src/domain/levels/tied-scores.ts). */
export function getJvLevelScores(): ReadonlyMap<ContestId, LevelScore> {
  return level.withheld;
}

/** The sentence beside a JV game whose MaxPreps final was level in a sport with no ties: what MaxPreps had and what is shown. */
export function getJvLevelScoreNote(game: Game): string | null {
  const entry = level.withheld.get(game.contestId);
  return entry ? levelScoreNote(game, entry, SPORT.noun) : null;
}

/** contest id → school slug → that JV team's box score for the game (JvTeam.boxScores). */
const JV_BOX_SCORES = new Map<string, Map<string, BoxScore>>();
for (const t of file.teams) {
  for (const box of t.boxScores ?? []) {
    const bySlug = JV_BOX_SCORES.get(box.contestId) ?? new Map<string, BoxScore>();
    bySlug.set(t.slug, box);
    JV_BOX_SCORES.set(box.contestId, bySlug);
  }
}

/**
 * One side of one JV game's box score, as its coach entered it on MaxPreps, in the varsity game page's shape
 * (src/store/players/player-stats.ts getGameStatsEntry), for the JV game page's Game stats section. `unread` when there is
 * none and none can be claimed absent: the school's per-game JV stats table was not read in the latest run (or
 * never was), or this game's box score could not be read. JV games have no note credits.
 */
export function getJvGameStatsEntry(contestId: ContestId, slug: TeamSlug): GameStatsEntry {
  const box = JV_BOX_SCORES.get(contestId)?.get(slug);
  if (box) return { box, unread: false, credits: [] };
  const team = TEAM_BY_SLUG.get(slug);
  const unread = team?.stats?.status !== 'ok' || (team.unreadBoxScores ?? []).includes(contestId);
  return { box, unread, credits: [] };
}


/** One school's JV entry (its two sources' status and pages); undefined only for a non-registry slug. */
export function getJvTeam(slug: TeamSlug): JvTeam | undefined {
  return TEAM_BY_SLUG.get(slug);
}

/** A school's JV games, classified, oldest first. */
export function getJvGamesForTeam(slug: TeamSlug): Game[] {
  return games.filter((g) => g.home.slug === slug || g.away.slug === slug).sort(byDateThenId);
}

/**
 * A JV team outside the registry's games, by its MaxPreps id, classified, oldest first: York's
 * (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS), which Santa Catalina's page lists, since York plays its JV slot.
 */
export function getJvGamesForOutsideTeam(maxprepsTeamId: string): Game[] {
  return games
    .filter((g) => g.home.teamId === maxprepsTeamId || g.away.teamId === maxprepsTeamId)
    .sort(byDateThenId);
}

/** Every JV game on one date (YYYY-MM-DD), classified, by time. */
export function getJvGamesOn(dateKey: string): Game[] {
  return games.filter((g) => g.dateKey === dateKey);
}

/** How one JV game was classified (src/domain/levels/jv-standings.ts). */
export function getJvClassification(contestId: ContestId): JvClassification | undefined {
  return classes.get(contestId);
}

/** One division's JV table. */
export function getJvTable(division: DivisionId): JvDivisionTable | undefined {
  return tables.find((t) => t.division === division);
}

/** A league's JV tables, in division order. */
export function getJvTables(league: LeagueId): JvDivisionTable[] {
  return tables.filter((t) => t.league === league);
}

/** A JV game's URL segment (`/jv/game/<slug>`); undefined only for a contest id that is not a listed JV game. */
export function getJvGameSlug(contestId: ContestId): string | undefined {
  return JV_SLUG_BY_ID.get(contestId);
}

/** `/jv/game/<slug>`: the one way a JV game's page is linked. Undefined only for a contest that is not listed. */
export function jvGameHref(game: Pick<Game, 'contestId'>): string | undefined {
  const slug = JV_SLUG_BY_ID.get(game.contestId);
  return slug === undefined ? undefined : `/jv/game/${slug}`;
}

/** The JV game at a slug, classified; undefined for any other segment. */
export function getJvGameBySlug(slug: string): Game | undefined {
  return JV_GAME_BY_SLUG.get(slug);
}

/** Every JV game's slug, in date order: the /jv/game/[id] pages' params. */
export function getJvGameSlugs(): string[] {
  return getJvGames().map((g) => JV_SLUG_BY_ID.get(g.contestId) as string);
}

/** The varsity game a JV game is played beside (src/domain/levels/jv-standings.ts jvVarsityTwins), or undefined. */
export function getJvVarsityGame(contestId: ContestId): Game | undefined {
  return TWINS.varsityOf.get(contestId);
}

/** The one JV game played beside a varsity game, or undefined (none, or more than one). */
export function getJvGameForVarsity(varsityContestId: ContestId): Game | undefined {
  const id = TWINS.jvOf.get(varsityContestId);
  return id === undefined ? undefined : games.find((g) => g.contestId === id);
}

/** When the JV file was read (ISO UTC). */
export function getJvFetchedAt(): string {
  return file.fetchedAt;
}
