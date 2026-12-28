/**
 * The read API for data/<sport>/jv.json — every registry school's JV games: MaxPreps', then what each other source
 * fills or adds, in the order of the merge below.
 *
 * Built by `scripts/refresh/fetch-jv.ts`. Validated and merged once at module scope, so a bad file fails at import time
 * rather than half-way through a render. `SCVAL_JV` swaps in another file through node:fs (Node only; never set it on
 * a Worker).
 *
 * "Today" for the merge is the file's own fetchedAt in America/Los_Angeles, never the wall clock,
 * so a given commit builds the same pages whenever it is built.
 *
 * JV games stay apart from varsity: nothing here feeds a varsity standings table, a leader board,
 * a rating or a postseason picture. The JV tables are their own (src/domain/levels/jv-standings.ts): a JV game is
 * a league game when its varsity counterpart is, read from the snapshot (src/store/season/snapshot.ts), and the
 * games this module serves carry that classification as `countsFor`.
 */

import { bundledJv } from '../bundled/jv';
import { getBrokenLinks } from '../broken-links';
import { getOfficialFixtures } from '../season/games';
import { getSnapshot } from '../season/snapshot';
import { readOverride } from '../data-file';
import { validateData } from '../../core/schema-primitives';
import { localDateKey } from '../../core/dates';
import { withCrossLevelNames } from '../../domain/games/cross-level';
import { LEDGER_VIEW } from '../../domain/corrections/ledger';
import { JV_CORRECTIONS, applyJvCorrections, applyNotJvSides, type JvCorrectionResult, type JvNotJvResult } from '../../domain/levels/jv-corrections';
import { jvCopiedScoreNote, restoreCommonScores, withholdCopiedScores, type JvCopiedScore } from '../../domain/levels/jv-copied-scores';
import { levelGames } from '../../domain/levels/level-games';
import { rehostedSlugs } from '../../domain/levels/level-hosts';
import { jvLineNamer } from '../../domain/levels/jv-box-names';
import { copySlugs, withholdImplausibleStarts, withoutPlaceholderCopies, withoutUnsetGames, type UnlistedGame } from '../../domain/levels/level-rows';
import { withholdLevelScores, type LevelScore } from '../../domain/levels/tied-scores';
import { withWorkingLinks } from '../../domain/links/broken-links';
import { mergeJv, type JvMergeResult } from '../../domain/levels/jv-merge';
import { jvSlotsOf, mergeJvOfficial, type JvOfficialMergeResult, type JvSlot } from '../../domain/levels/jv-official';
import { mergeJvAdded, type JvAddedMergeResult } from '../../domain/levels/jv-added';
import { mergeJvSchoolSites, type JvSchoolSiteMergeResult } from '../../domain/levels/jv-school-sites';
import { JvFileSchema, type JvFile, type JvTeam } from '../../domain/levels/level-file-schema';
import {
  classifyJvGames,
  computeJvStandings,
  jvVarsityTwins,
  withJvClassification,
  type JvClassification,
  type JvDivisionTable,
} from '../../domain/levels/jv-standings';
import { withJvBoxScoreFixes } from '../../domain/players/box-score-fixes';
import type { BoxScore } from '../../domain/players/player-stats-schema';
import { boxEvidenceFrom } from '../../domain/results/box-evidence';
import type { GameStatsEntry } from '../players/player-stats';
import { getEnrichedTeamRoster, getJvSquad } from '../players/rosters';
import { SPORT } from '../../catalog/sports/current';
import type { ContestId, DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { Game } from '../../model/game';

/** `<slug>|<contest id>` of each box score that was another game's and is left out (src/domain/players/box-score-fixes.ts). */
const MISFILED = new Set<string>();

function load(): JvFile {
  const read = validateData('jv', JvFileSchema, readOverride('src/store/levels/jv.ts', 'SCVAL_JV', bundledJv));
  const teams = read.teams.map((t) => {
    const { team, misfiled } = withJvBoxScoreFixes(t);
    for (const contestId of misfiled) MISFILED.add(`${t.slug}|${contestId}`);
    return team;
  });
  return { ...read, teams };
}

// ---------------------------------------------------------------- the merge, source by source

const file = load();
// A stream or ticket link that does not open its game is not shown (src/domain/links/broken-links.ts).
const corrections: JvCorrectionResult = applyJvCorrections(withWorkingLinks(file.games, getBrokenLinks()));
// A row with no opponent or no date yet is no game, and a start no school game has is not shown
// (src/domain/levels/level-rows.ts).
const { listed, dropped: unset } = withoutUnsetGames(corrections.games);
const starts = withholdImplausibleStarts(listed);
// A MaxPreps JV final level on the scoreboard in a sport that cannot end level (basketball, volleyball) loses its
// score here, as a copied score does below, so the sources merged after fill it where they have the game
// (src/domain/levels/tied-scores.ts).
const level = withholdLevelScores(starts.games, SPORT.scoring.allowsTies);
// A MaxPreps JV final scored exactly like the same day's varsity game loses its score here, unless the JV team's own
// box score adds up to it, so the sources merged below fill it where they have the game
// (src/domain/levels/jv-copied-scores.ts).
const copied = withholdCopiedScores(
  level.games,
  getSnapshot().games,
  boxEvidenceFrom({ teams: file.teams.map((t) => ({ slug: t.slug, games: t.boxScores ?? [] })) }),
);
const merged: JvMergeResult = mergeJv({
  games: copied.games,
  sblive: file.sblive,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
  scoring: SPORT.scoring,
  excluded: JV_CORRECTIONS.excludedSbliveGameIds,
});
const schoolSites: JvSchoolSiteMergeResult = mergeJvSchoolSites({
  games: merged.games,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
});
// No source below brings a score: a withheld one that many JV games end with is MaxPreps' again.
const scored: Game[] = restoreCommonScores(schoolSites.games, copied.withheld);
// A game a school's other team played is no longer its JV's, once the merges above have matched it by school and before
// the league's schedule claims a game for the school (src/domain/levels/jv-corrections.ts).
const notJv: JvNotJvResult = applyNotJvSides(scored);
const SCHOOL_SITE_DIFFERS = new Map(schoolSites.differs.map((d) => [d.contestId, d.note]));
// The league's own JV schedule, where its document has one: lists a JV game no source has yet (src/domain/levels/jv-official.ts).
const JV_SLOTS: readonly JvSlot[] = jvSlotsOf(getSnapshot().games, getOfficialFixtures());
const official: JvOfficialMergeResult = mergeJvOfficial({
  games: notJv.games,
  slots: JV_SLOTS,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
});
// The JV game of a varsity game no feed lists, where the source gives one (src/domain/levels/jv-added.ts).
const reported: JvAddedMergeResult = mergeJvAdded({
  games: official.games,
  added: LEDGER_VIEW.listed,
  today: localDateKey(file.fetchedAt),
  fetchedAt: file.fetchedAt,
});
// A game listed against "Non JV Opponent" and against the opponent's name is one game: every named row is in by now
// (src/domain/levels/level-rows.ts).
const copies = withoutPlaceholderCopies(reported.games);
const classes: ReadonlyMap<ContestId, JvClassification> = classifyJvGames(
  copies.listed,
  getSnapshot().games,
  getOfficialFixtures(),
  JV_CORRECTIONS.leagueGames,
  { claims: official.claims, divisions: new Set(JV_SLOTS.map((s) => s.division)) },
);
// A game against MaxPreps' "Non JV Opponent" names that side in words (src/domain/games/cross-level.ts), before its slug is made.
const games: Game[] = withCrossLevelNames(withJvClassification(copies.listed, classes));
/** The divisions whose schedule schedules the JV round: a bundle carries a JV slot on every fixture or on none. */
const JV_SCHEDULED_DIVISIONS: ReadonlySet<DivisionId> = new Set(JV_SLOTS.map((s) => s.division));
const tables: JvDivisionTable[] = computeJvStandings(games, classes, localDateKey(file.fetchedAt), JV_SCHEDULED_DIVISIONS);
const JV = levelGames({ games, teams: file.teams, withheld: level.withheld, gamePath: '/jv/game' });
const TWINS = jvVarsityTwins(games, getSnapshot().games);

// ---------------------------------------------------------------- what the merge did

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

/** Whether a division's official schedule schedules its JV round (its fixtures carry JV slots). */
export function isJvScheduledDivision(division: DivisionId): boolean {
  return JV_SCHEDULED_DIVISIONS.has(division);
}

/** MaxPreps JV rows left out, re-pointed or given another host by src/domain/levels/jv-corrections.ts, before the merge. */
export function getJvCorrections(): JvCorrectionResult {
  return corrections;
}

/** Games whose side is not the JV team of the school MaxPreps names (src/domain/levels/jv-corrections.ts), after the merges. */
export function getJvNotJvSides(): JvNotJvResult {
  return notJv;
}

/** The rows not listed by rule, not by a correction (src/domain/levels/level-rows.ts): no opponent or date yet, and second copies. */
export function getJvUnlisted(): { unset: readonly UnlistedGame[]; copies: ReadonlyArray<UnlistedGame & { copyOf: ContestId }> } {
  return { unset, copies: copies.dropped };
}

/** MaxPreps' start (HH:MM) of each game whose start no school game has, which the pages show as not known. */
export function getJvWithheldStarts(): ReadonlyMap<ContestId, string> {
  return starts.withheld;
}

/** What the school athletics sites (src/domain/levels/jv-school-sites.ts) filled, added and disagreed with, after the si.com merge. */
export function getJvSchoolSiteMerge(): JvSchoolSiteMergeResult {
  return schoolSites;
}

/** The sentence under a JV final a school's own page scores differently, or null. */
export function getJvSchoolSiteDiffersNote(contestId: ContestId): string | null {
  return SCHOOL_SITE_DIFFERS.get(contestId) ?? null;
}

/**
 * The MaxPreps JV finals scored exactly like their varsity game, withheld before the merge; a common score no source
 * filled is shown again (src/domain/levels/jv-copied-scores.ts).
 */
export function getJvCopiedScores(): ReadonlyMap<ContestId, JvCopiedScore> {
  return copied.withheld;
}

/** The sentence beside a JV game whose MaxPreps score is its varsity game's: what MaxPreps had and what is shown. */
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
  return JV.levelScoreNote(game);
}

/**
 * The sentence beside a JV game whose MaxPreps final is only part of the game's (src/domain/levels/jv-corrections.ts
 * scoresWithheld), or null: why it is not shown, and what is.
 */
export function getJvPartScoreNote(game: Game): string | null {
  const entry = corrections.withheld.find((w) => w.game.contestId === game.contestId);
  if (!entry) return null;
  if (game.status !== 'final') return `${entry.source}, so no score is shown.`;
  return `${entry.source}; ${game.provenance.scores === 'school-site' ? 'the school’s own result' : 'si.com’s score'} is shown.`;
}

/** The address each game listed at the wrong school had → the one it has now (src/store/redirects/jv-games.ts). */
export function getJvRehostedSlugs(): Readonly<Record<string, string>> {
  return rehostedSlugs(games, JV.slugOf, JV_CORRECTIONS.hostFixes ?? {});
}

/** The address of each second copy that is not listed, and that of the game it repeats (src/domain/levels/level-rows.ts). */
export function getJvCopySlugs(): Readonly<Record<string, string>> {
  return copySlugs(copies.dropped, JV.slugOf);
}

// ---------------------------------------------------------------- the games, as the pages ask for them

/**
 * contest id → school slug → that JV team's box score for the game (JvTeam.boxScores), each line under the name the
 * rosters show (src/domain/levels/jv-box-names.ts).
 */
const JV_BOX_SCORES = new Map<string, Map<string, BoxScore>>();
for (const t of file.teams) {
  if (!t.boxScores?.length) continue;
  const nameOf = jvLineNamer([getJvSquad(t.slug)?.players ?? [], getEnrichedTeamRoster(t.slug)?.players ?? []]);
  for (const box of t.boxScores) {
    const bySlug = JV_BOX_SCORES.get(box.contestId) ?? new Map<string, BoxScore>();
    bySlug.set(t.slug, { ...box, players: box.players.map((l) => ({ ...l, name: nameOf(l) })) });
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
  const team = JV.team(slug);
  const unread = team?.stats?.status !== 'ok' || (team.unreadBoxScores ?? []).includes(contestId);
  return { box, unread, ...(MISFILED.has(`${slug}|${contestId}`) ? { misfiled: true as const } : {}), credits: [] };
}

/** One school's JV entry (its two sources' status and pages); undefined only for a non-registry slug. */
export function getJvTeam(slug: TeamSlug): JvTeam | undefined {
  return JV.team(slug);
}

/** Every JV game the site lists, classified, oldest first. */
export function getJvGames(): Game[] {
  return JV.all();
}

/** A school's JV games, classified, oldest first. */
export function getJvGamesForTeam(slug: TeamSlug): Game[] {
  return JV.ofTeam(slug);
}

/**
 * A JV team outside the registry's games, by its MaxPreps id, classified, oldest first: York's
 * (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS), which Santa Catalina's page lists, since York plays its JV slot.
 */
export function getJvGamesForOutsideTeam(maxprepsTeamId: string): Game[] {
  return JV.where((g) => g.home.teamId === maxprepsTeamId || g.away.teamId === maxprepsTeamId);
}

/** Every JV game on one date (YYYY-MM-DD), classified, by time. */
export function getJvGamesOn(dateKey: string): Game[] {
  return JV.on(dateKey);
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
  return JV.slugOf(contestId);
}

/** `/jv/game/<slug>`: the one way a JV game's page is linked. Undefined only for a contest that is not listed. */
export function jvGameHref(game: Pick<Game, 'contestId'>): string | undefined {
  return JV.hrefOf(game);
}

/** The JV game at a slug, classified; undefined for any other segment. */
export function getJvGameBySlug(slug: string): Game | undefined {
  return JV.bySlug(slug);
}

/** Every JV game's slug, in date order: the /jv/game/[id] pages' params. */
export function getJvGameSlugs(): string[] {
  return JV.slugs();
}

/** The varsity game a JV game is played beside (src/domain/levels/jv-standings.ts jvVarsityTwins), or undefined. */
export function getJvVarsityGame(contestId: ContestId): Game | undefined {
  return TWINS.varsityOf.get(contestId);
}

/** The one JV game played beside a varsity game, or undefined (none, or more than one). */
export function getJvGameForVarsity(varsityContestId: ContestId): Game | undefined {
  const id = TWINS.jvOf.get(varsityContestId);
  return id === undefined ? undefined : JV.byId(id);
}

/** When the JV file was read (ISO UTC). */
export function getJvFetchedAt(): string {
  return file.fetchedAt;
}
