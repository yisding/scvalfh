/**
 * Owner decision D2 (SPEC §7.9): si.com may backfill MaxPreps — mechanically, never by guesswork.
 *
 *   1. MaxPreps is primary. A MaxPreps final with a score is published as MaxPreps has it, unless rule 4 applies.
 *   2. absent-fixture  — an official fixture MaxPreps has NO contest for (no non-deleted contest of the pair
 *                        within ±14 days, any type/status/tag), past-dated, with a si.com Final of the same pair
 *                        within ±1 day: a new `sblive:<id>` Game is published.
 *   3. score-pending   — a past MaxPreps contest without a score, with a si.com Final of the pair within ±1 day:
 *                        si.com's score is written onto the MaxPreps contest.
 *   4. clearly wrong   — a MaxPreps final that is (a) self-contradictory, (b) more than 7 days from its official
 *                        date while si.com has the game on the official date, or (c) a 0-0 tie in a league with
 *                        no overtime while si.com has a decided Final the same day: si.com's score is published
 *                        and MaxPreps' value is kept as the conflict.
 *   5. plain disagreement — MaxPreps stays (src/ingest/crosscheck/sblive-crosscheck.ts publishes the conflict row).
 *   6. never from si.com: membership, leagueRecord, gameTypeLabel, standings order.
 *   7. junk-row guards: non-`/california/field-hockey/games/` rows, duplicate ids, JV-only/withdrawn sides,
 *                        and every side not resolved BY SI.COM ID are ignored.
 *   8. budget: planBackfill picks the few team pages that cover what the scoreboard did not (cap 8).
 *  10. supersede and carry-forward: carry-forward here; the supersede map (an earlier `sblive:<id>` game → the
 *                        MaxPreps contest now matching its fixture) is built over the run's final games by
 *                        src/ingest/pipeline/steps/assemble-step.ts supersededGamesOf.
 *
 * A level si.com score between two teams of a section that ends a level varsity game with a shootout
 * (SectionConfig.shootout: the Northern Section's EAL, 1 v 1s; the San Diego Section, a shootout, across its
 * three conferences) is never written by rules 3, 4a or 4b: si.com does not say who won the shootout. Rule 3
 * records it as skipped; a decisive si.com score is used as for any league. Rule 4c stays with the leagues whose
 * level games stand (`rules.leagueOvertime === 'none'`: PCAL, MCAL and the Sunset).
 *
 * Every rule requires BOTH sides resolved via 'team-id' or 'school-id' (never 'name'), a si.com status
 * Final, integer scores, and a non-junk row. Pure: no I/O, no clock — `today` is an input.
 */

import { byDateKey } from '../../domain/games/game-order';
import { datesOf, dayDiff, monthDay } from '../../core/dates';
import { shootoutPhrases } from '../../catalog/leagues/shootout-phrases';
import { isSbliveContestId, sbliveContestId } from '../../domain/games/game-id';
import { LEDGER_VIEW, type FixtureMoves } from '../../domain/corrections/ledger';
import type { SectionConfig } from '../../catalog/leagues/config/shape';
import { LEAGUES, getLeague, getSection, leagueOfDivision } from '../../catalog/leagues/leagues';
import {
  isCaliforniaGameRow,
  isIgnoredSbliveSide,
  sblivePairKey,
  type SbliveGame,
  type SbliveSide,
} from '../sources/sblive';
import { isLevelWithWinner, mustHaveWinner } from '../../domain/postseason/tied-final';
import { excessOver } from '../../domain/results/result';
import { postseasonTag } from '../../domain/games/classify';
import { SPORT } from '../../catalog/sports/current';
import { getTeamBySlug } from '../../catalog/teams/teams';
import { unorderedPairKey } from '../../catalog/teams/team-keys';
import type { BackfillProvenance, Decider, Game, GameSide, OfficialFixture, Outcome } from '../../model/game';
import type { BackfillRow, SbliveOnlyRow } from '../../model/run-report';
import type { ContestId, DivisionId, TeamSlug } from '../../model/ids';
import type { Snapshot } from '../../model/snapshot';
import type { Team } from '../../model/team';

// ---------------------------------------------------------------- constants

/** Rule 8: team-games pages per run, beyond the statewide scoreboards. */
export const BACKFILL_TEAM_PAGE_CAP = 8;
/** Rules 2-4: a si.com Final within ±1 day of the date in question (a posted reschedule). */
export const SBLIVE_DATE_TOLERANCE_DAYS = 1;
/** Rule 2 precondition: no MaxPreps contest of the pair within ±14 days of the fixture. */
export const MAXPREPS_PAIR_WINDOW_DAYS = 14;
/** Rule 4b: a pass-3 match more than this many days from its official date. */
export const OFF_SCHEDULE_DAYS = 7;

// ---------------------------------------------------------------- the API (SPEC §7.9)

export interface BackfillInput {
  /** After the official step (classification runs later). */
  games: readonly Game[];
  unmatched: readonly OfficialFixture[];
  /** Deduped, resolved si.com rows (decideBackfill re-applies the junk-row guards itself). */
  sblive: readonly SbliveGame[];
  today: string;
  /** The previous snapshot, read for rule 10 only when `earlier` is not given (earlierFillsOf). */
  previous: Snapshot | null;
  /**
   * The si.com fills the last publication showed, which rule 10 carries (the pipeline reads them from the claims,
   * src/ingest/claims/sources/sblive-claims.ts). Undefined: read off `previous`. Null: none.
   */
  earlier?: EarlierFills | null;
  /** Every si.com request failed this run (or si.com was not read at all): every earlier fill is carried. */
  sbliveFailed: boolean;
  /**
   * Whether this run read the si.com data that decides the item of `pairKey` near `date`: a scoreboard row
   * of the pair, or a team-games page of either side, read successfully. An earlier fill (rules 2-4) whose
   * item this run did not consult (its page failed, was past the cap, or was not planned) is carried
   * (rule 10) instead of being dropped; a consulted item is decided by this run's rows alone. Defaults to
   * "everything was consulted".
   */
  consulted?: (pairKey: string, date: string) => boolean;
  /** The run's fetchedAt, stamped on a rule-2 game's provenance. Defaults to the input games' stamp. */
  fetchedAt?: string;
  /** Where the editor moves a league fixture (playedFixture). Undefined: playedFixture's default, the ledger's own. */
  moves?: FixtureMoves;
}

/** What rule 10 carries: each published game's si.com value (rules 3 and 4) by contest, and the rule-2 games. */
export interface EarlierFills {
  /** Every published game with a si.com fill, by contestId: what the fill published. */
  contests: ReadonlyMap<ContestId, BackfillPublished>;
  /** The published rule-2 games (an `sblive:` id, the absent-fixture rule and an official stamp), in the publication's order. */
  games: readonly Game[];
}

export interface EligibleItem {
  kind: 'absent-fixture' | 'score-pending' | 'clearly-wrong';
  /** `slugA~slugB`, sorted — the same key `sblivePairKey` gives two resolved sides. */
  pairKey: string;
  /** The date si.com must have the game on (±1 day): the fixture date, the contest date, or (4b) the official date. */
  date: string;
  fixture: OfficialFixture | null;
  contestId: string | null;
}

export interface BackfillPlan {
  eligible: EligibleItem[];
  /** Team-games pages to read, greedy set-cover order. */
  teamPagesNeeded: TeamSlug[];
  /** Eligible items neither the scoreboard nor the chosen pages cover (past the cap, or no si.com page known). They wait for the next run. */
  deferred: EligibleItem[];
}

export interface BackfillResult {
  games: Game[];
  /** Fixtures still unmatched after rule-2 fills. */
  unmatched: OfficialFixture[];
  /** Every si.com value published this run (rules 2-4), fresh or carried. */
  rows: BackfillRow[];
  /** si.com Finals D2 looked at and did NOT publish, with the reason. */
  skipped: SbliveOnlyRow[];
  warnings: string[];
  /** Rule 10: the games whose si.com value was carried from the last publication rather than read this run. */
  carried: ContestId[];
}

// ---------------------------------------------------------------- dates and keys

function within(a: string, b: string, days: number): boolean {
  return Math.abs(dayDiff(a, b)) <= days;
}

function gamePair(g: Pick<Game, 'home' | 'away'>): string | null {
  return g.home.slug && g.away.slug && g.home.slug !== g.away.slug ? unorderedPairKey(g.home.slug, g.away.slug) : null;
}

function fixturePair(f: OfficialFixture): string | null {
  return f.homeSlug && f.awaySlug && f.homeSlug !== f.awaySlug ? unorderedPairKey(f.homeSlug, f.awaySlug) : null;
}

/**
 * When and where a fixture was played: the official date and sides, unless the ledger has a fixture linked to it
 * (src/domain/corrections/ledger.ts LEDGER_VIEW.moves: a league game played on another date, maybe at the other school). Rule 2 searches MaxPreps and si.com on this date.
 */
export function playedFixture(
  f: OfficialFixture,
  moves: FixtureMoves = LEDGER_VIEW.moves,
): { dateKey: string; homeSlug: TeamSlug | null; awaySlug: TeamSlug | null; source: string | null } {
  const move = moves[f.id];
  if (!move) return { dateKey: f.dateKey, homeSlug: f.homeSlug, awaySlug: f.awaySlug, source: null };
  const swapped = move.home === f.awaySlug;
  return {
    dateKey: move.dateKey,
    homeSlug: swapped ? f.awaySlug : f.homeSlug,
    awaySlug: swapped ? f.homeSlug : f.awaySlug,
    source: move.source,
  };
}

/**
 * The league fixtures the ledger moves (`moves`, default src/domain/corrections/ledger.ts LEDGER_VIEW.moves), in the divisions
 * these fixtures were read for, that are none of them: a mistyped id (date or slug) passes assertLedger's shape check
 * but would never move anything. The official step warns of each (src/ingest/pipeline/steps/official-step.ts).
 */
export function unknownFixtureMoves(
  fixtures: readonly OfficialFixture[],
  moves: Readonly<Record<string, unknown>> = LEDGER_VIEW.moves,
): string[] {
  const ids = new Set(fixtures.map((f) => f.id));
  const divisions = new Set(fixtures.map((f) => f.division));
  return Object.keys(moves).filter((id) => divisions.has(id.split(':')[0] as DivisionId) && !ids.has(id));
}

// ---------------------------------------------------------------- si.com rows

/** A side resolved by si.com team or school id — the only identity D2 accepts. */
export function isIdResolved(side: Pick<SbliveSide, 'slug' | 'via'>): boolean {
  return side.slug !== null && (side.via === 'team-id' || side.via === 'school-id');
}

function bothIdResolved(g: SbliveGame): boolean {
  return isIdResolved(g.sides[0]) && isIdResolved(g.sides[1]) && g.sides[0].slug !== g.sides[1].slug;
}

function bothSlugged(g: SbliveGame): boolean {
  return g.sides[0].slug !== null && g.sides[1].slug !== null && g.sides[0].slug !== g.sides[1].slug;
}

const isScoredFinal = (g: SbliveGame) =>
  g.isFinal && g.isScored && g.sides.every((s) => s.score !== null && Number.isInteger(s.score) && s.score >= 0);

function rowRank(g: SbliveGame): number {
  return (g.isScored ? 8 : 0) + (g.isFinal ? 4 : 0) + g.sides.filter(isIdResolved).length;
}

/** Order-independent score signature of a row (by side key). */
function scoreSignature(g: SbliveGame): string {
  return g.sides
    .map((s) => `${s.slug ?? s.name.toLowerCase()}=${s.score ?? '-'}`)
    .sort()
    .join('|');
}

export interface CleanedSbliveRows {
  rows: SbliveGame[];
  /** Rows whose game page is not a `/california/field-hockey/games/` path. */
  junkPath: SbliveGame[];
  /** Rows with a JV-only or withdrawn side. */
  ignored: SbliveGame[];
  /** How many rows the sbliveGameId and (date, pair) collapses removed. */
  collapsed: number;
}

/**
 * D2 rule 7, in order: drop non-`/california/field-hockey/games/` rows; collapse duplicates on
 * sbliveGameId (keeping the scored, then final, then better-resolved row); drop rows with a JV-only or
 * withdrawn side; then collapse on (date, unordered pair) keeping the scored row. Two SCORED rows of
 * one (date, pair) with DIFFERENT scores are both kept, so a fill can see the conflict and refuse.
 */
export function cleanSbliveRows(input: readonly SbliveGame[]): CleanedSbliveRows {
  const junkPath: SbliveGame[] = [];
  const ignored: SbliveGame[] = [];
  const byId = new Map<string, SbliveGame>();
  let collapsed = 0;
  for (const g of input) {
    if (!isCaliforniaGameRow(g)) {
      junkPath.push(g);
      continue;
    }
    const prior = byId.get(g.sbliveGameId);
    if (prior) collapsed += 1;
    if (!prior || rowRank(g) > rowRank(prior)) byId.set(g.sbliveGameId, g);
  }
  const groups = new Map<string, SbliveGame[]>();
  for (const g of byId.values()) {
    if (g.sides.some(isIgnoredSbliveSide)) {
      ignored.push(g);
      continue;
    }
    const key = `${g.dateKey}|${sblivePairKey(g.sides)}`;
    const list = groups.get(key);
    if (list) list.push(g);
    else groups.set(key, [g]);
  }
  const rows: SbliveGame[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => rowRank(b) - rowRank(a) || a.sbliveGameId.localeCompare(b.sbliveGameId));
    const scored = sorted.filter((g) => g.isScored);
    if (scored.length === 0) {
      rows.push(sorted[0]);
      collapsed += sorted.length - 1;
      continue;
    }
    const seen = new Set<string>();
    for (const g of scored) {
      const sig = scoreSignature(g);
      if (seen.has(sig)) continue;
      seen.add(sig);
      rows.push(g);
    }
    collapsed += sorted.length - seen.size;
  }
  rows.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.sbliveGameId.localeCompare(b.sbliveGameId));
  return { rows, junkPath, ignored, collapsed };
}

type CandidatePick =
  | { kind: 'none' }
  | { kind: 'conflict'; rows: SbliveGame[] }
  | { kind: 'one'; row: SbliveGame };

/** si.com Finals (id-resolved) of `pairKey` within ±`tolerance` days of `date`, not yet used. */
function pickCandidate(
  finals: readonly SbliveGame[],
  pairKey: string,
  date: string,
  used: ReadonlySet<string>,
  tolerance = SBLIVE_DATE_TOLERANCE_DAYS,
): CandidatePick {
  const rows = finals.filter(
    (g) => !used.has(g.sbliveGameId) && sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, tolerance),
  );
  if (rows.length === 0) return { kind: 'none' };
  const sigs = new Set(rows.map(scoreSignature));
  if (sigs.size > 1) return { kind: 'conflict', rows };
  const best = [...rows].sort(
    (a, b) =>
      Math.abs(dayDiff(a.dateKey, date)) - Math.abs(dayDiff(b.dateKey, date)) ||
      a.dateKey.localeCompare(b.dateKey) ||
      a.sbliveGameId.localeCompare(b.sbliveGameId),
  )[0];
  return { kind: 'one', row: best };
}

/** si.com's score oriented to our home/away slugs. */
function scoreFor(row: SbliveGame, homeSlug: TeamSlug, awaySlug: TeamSlug): { home: number; away: number } | null {
  const home = row.sides.find((s) => s.slug === homeSlug);
  const away = row.sides.find((s) => s.slug === awaySlug);
  if (!home || !away || home === away || home.score === null || away.score === null) return null;
  return { home: home.score, away: away.score };
}

/** A covers-test over scoreboard rows for planBackfill: an id-resolved row of the pair within ±1 day. */
export function scoreboardCoverage(rows: readonly SbliveGame[]): (pairKey: string, date: string) => boolean {
  const resolved = rows.filter((g) => isCaliforniaGameRow(g) && bothIdResolved(g));
  return (pairKey, date) =>
    resolved.some((g) => sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, SBLIVE_DATE_TOLERANCE_DAYS));
}

// ---------------------------------------------------------------- eligibility

function bothScored(g: Game): g is Game & { home: { score: number }; away: { score: number } } {
  return g.home.score !== null && g.away.score !== null;
}

function sameLeagueOf(g: Pick<Game, 'home' | 'away'>): string | null {
  const h = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
  const a = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
  return h && a && h.league === a.league ? h.league : null;
}

/**
 * The section `g`'s two sides are both teams of when it ends a level varsity game with a shootout
 * (SectionConfig.shootout set: the Northern Section, the San Diego Section), else null. Keyed on the section
 * as src/ingest/sources/maxpreps-games.ts keys decider 'SO', so a San Diego game between two conferences is covered too, and with
 * the same tournament exception: a row MaxPreps marks contestType 2 on either side, in a section whose rule
 * does not reach tournaments (`shootout.coversTournaments` false: the SDFHOA procedures cover the regular
 * season and the playoffs, not invitational tournaments), is governed by no shootout rule, so normalize
 * records its level final as a tie and rules 3 and 4 here may use a level si.com score for it.
 */
function shootoutSectionOf(g: Pick<Game, 'home' | 'away' | 'contestTypes'>): SectionConfig | null {
  const h = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
  const a = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
  if (!h || !a || h.section !== a.section) return null;
  const section = getSection(h.section);
  if (!section.shootout) return null;
  const isTournamentRow = g.contestTypes.home === 2 || g.contestTypes.away === 2;
  if (isTournamentRow && !section.shootout.coversTournaments) return null;
  return section;
}

/**
 * Who the D24 skip note names: the section's one covered league when it has just one ('a varsity EAL game',
 * as the note always read), else the section ('a varsity San Diego Section game': its rule covers its three
 * conferences alike). src/site/shared/games/describe-game.ts shootoutGroupName is the same rule for the game page.
 */
function shootoutGroupName(section: SectionConfig): string {
  const leagues = LEAGUES.filter((l) => l.sectionId === section.id);
  return leagues.length === 1 ? leagues[0].shortName : section.name;
}

/** A level si.com score in a shootout section says nothing about who won, so no rule writes it. */
function isUnusableLevelScore(g: Pick<Game, 'home' | 'away' | 'contestTypes'>, s: { home: number; away: number }): boolean {
  return s.home === s.away && shootoutSectionOf(g) !== null;
}

/**
 * MaxPreps' level score with the winner marked, in a game that must have a winner, where si.com's score is that
 * level score with goals added for the marked side (Mission Vista 4, Westview 3 where MaxPreps has 1-1: a 3-2
 * shootout). The flags are then the result, not a contradiction, so rule 4a does not publish si.com's score:
 * MaxPreps' goals in play stand, the cross-check keeps si.com's score on the game (rule 5), and
 * src/domain/results/result.ts reads the tally from it. The postseason tag is not set yet at this step, so it is derived.
 */
function readsAsSettledLevelScore(g: Game, s: { home: number; away: number }): boolean {
  if (g.home.score === null || !isLevelWithWinner(g.home, g.away)) return false;
  if (!mustHaveWinner({ ...g, postseason: g.postseason ?? postseasonTag(g) })) return false;
  return excessOver(g.home.score, s, g.home.result === 'W' ? 'home' : 'away') !== null;
}

/** 4b: matched its fixture only in pass 3, more than 7 days from the official date. */
function offScheduleDate(g: Game): string | null {
  if (!g.official || g.official.pass !== 'rescheduled') return null;
  return Math.abs(dayDiff(g.official.scheduledDate, g.dateKey)) > OFF_SCHEDULE_DAYS ? g.official.scheduledDate : null;
}

/**
 * Rule 4c's published note. PCAL and MCAL have a written rule (no regular-season overtime), so their note says
 * the league's games have none. The Sunset keeps rule 4c (`leagueOvertime` 'none': a level game is recorded
 * as reported) but publishes no rule at all, and its games HAVE been decided in overtime (Great Oak 2-1
 * Temecula Valley, Oct 2), so its note claims no rule: only that si.com has a final score with a winner the same day. A
 * 'site' league (orderScope, lib/league-config/<league>.ts) is exactly one that publishes no rules.
 */
function phantomTieNote(short: string, noPublishedRules: boolean): string {
  return noPublishedRules
    ? `MaxPreps shows a 0-0 tie, but si.com has a final score with a winner the same day and no published ${short} rule says a game ends level, so si.com’s score is published.`
    : `MaxPreps shows a 0-0 tie, but ${short} league games have no overtime and si.com has a final score with a winner the same day, so si.com’s score is published.`;
}

/**
 * 4c: a 0-0 final with both results T, between two members of a league whose level games stand
 * (`leagueOvertime` 'none': PCAL and MCAL by rule, the Sunset by the absence of one).
 */
function isPhantomTieCandidate(g: Game): boolean {
  if (!SPORT.sblive.replacesZeroZeroTies) return false;
  if (g.status !== 'final' || g.home.score !== 0 || g.away.score !== 0) return false;
  if (g.home.result !== 'T' || g.away.result !== 'T') return false;
  const league = sameLeagueOf(g);
  return league !== null && getLeague(league).rules.leagueOvertime === 'none';
}

/**
 * Rule 2 precondition: MaxPreps contests of the pair within ±`days` of `date` that could be this fixture's
 * game. A contest already matched to a DIFFERENT official fixture (the pair's other leg) is not: it
 * counts, for that fixture. Unstamped contests (and contests excluded by contest type or a postseason
 * cut-off) still block.
 */
function hasPairContestNear(
  games: readonly Game[],
  pairKey: string,
  date: string,
  days: number,
  fixtureId: string,
): Game[] {
  return games.filter(
    (g) =>
      !isSbliveContestId(g.contestId) &&
      gamePair(g) === pairKey &&
      within(g.dateKey, date, days) &&
      !(g.official && g.official.fixtureId !== fixtureId),
  );
}

/** A si.com row that is the same game as an existing MaxPreps contest (reconcile's join: same date, same pair). */
function isMaxprepsGame(games: readonly Game[], row: SbliveGame): boolean {
  const pairKey = sblivePairKey(row.sides);
  return games.some((g) => !isSbliveContestId(g.contestId) && g.dateKey === row.dateKey && gamePair(g) === pairKey);
}

/** Every item D2 could act on this run, whether or not si.com has it. */
export function eligibleItems(
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
  today: string,
  moves: FixtureMoves = LEDGER_VIEW.moves,
): EligibleItem[] {
  const out: EligibleItem[] = [];
  for (const g of games) {
    if (isSbliveContestId(g.contestId)) continue;
    const pairKey = gamePair(g);
    if (!pairKey) continue;
    if (g.status === 'score-pending' && g.dateKey < today) {
      out.push({ kind: 'score-pending', pairKey, date: g.dateKey, fixture: null, contestId: g.contestId });
      continue;
    }
    if (g.status !== 'final' || !bothScored(g)) continue;
    const dates = new Set<string>();
    if (g.provenance.resultConflict) dates.add(g.dateKey);
    const official = offScheduleDate(g);
    if (official) dates.add(official);
    if (isPhantomTieCandidate(g)) dates.add(g.dateKey);
    for (const date of dates) out.push({ kind: 'clearly-wrong', pairKey, date, fixture: null, contestId: g.contestId });
  }
  for (const f of unmatched) {
    const pairKey = fixturePair(f);
    const date = playedFixture(f, moves).dateKey;
    if (!pairKey || date >= today) continue;
    if (hasPairContestNear(games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id).length) continue;
    out.push({ kind: 'absent-fixture', pairKey, date, fixture: f, contestId: null });
  }
  return out;
}

/**
 * Rule 8: eligible items not covered by the scoreboard rows → a greedy set cover of team-games pages
 * (the page covering most uncovered (pair, date) items first, ties by slug), at most `cap` pages.
 * Only teams with a recorded si.com page are candidates.
 */
export function planBackfill(
  input: Omit<BackfillInput, 'sblive' | 'previous' | 'earlier' | 'sbliveFailed'>,
  scoreboardCovers: (pairKey: string, date: string) => boolean,
  cap: number = BACKFILL_TEAM_PAGE_CAP,
): BackfillPlan {
  const eligible = eligibleItems(input.games, input.unmatched, input.today, input.moves);
  const uncovered = eligible.filter((i) => !scoreboardCovers(i.pairKey, i.date));
  const remaining = new Map<string, EligibleItem[]>();
  for (const i of uncovered) {
    const key = `${i.pairKey}|${i.date}`;
    const list = remaining.get(key);
    if (list) list.push(i);
    else remaining.set(key, [i]);
  }
  const fetchable = (slug: string) => Boolean(getTeamBySlug(slug)?.external.sbliveGamesUrl);
  const pages: TeamSlug[] = [];
  while (remaining.size > 0 && pages.length < cap) {
    const counts = new Map<string, number>();
    for (const key of remaining.keys()) {
      for (const slug of key.split('|')[0].split('~')) {
        if (fetchable(slug)) counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
    const best = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (!best) break;
    pages.push(best[0]);
    for (const key of [...remaining.keys()]) {
      if (key.split('|')[0].split('~').includes(best[0])) remaining.delete(key);
    }
  }
  return { eligible, teamPagesNeeded: pages, deferred: [...remaining.values()].flat() };
}

// ---------------------------------------------------------------- building published values

function outcome(mine: number, theirs: number): Outcome {
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

function labelOf(g: Pick<Game, 'home' | 'away'>): string {
  return `${g.away.name} at ${g.home.name}`;
}

function scorePairText(g: { home: number; away: number }): string {
  return `${g.away}-${g.home}`;
}

/** The published si.com value of a game D2 touched, as a /about row. */
export function backfillRowOf(g: Game): BackfillRow | null {
  const b = g.provenance.backfill;
  if (!b || g.home.score === null || g.away.score === null || !g.urls.sblive) return null;
  return {
    contestId: g.contestId,
    dateKey: g.dateKey,
    label: labelOf(g),
    rule: b.rule,
    sblive: { home: g.home.score, away: g.away.score },
    maxpreps: b.maxpreps,
    sbliveUrl: g.urls.sblive,
    maxprepsUrl: g.urls.maxpreps,
    note: b.note,
  };
}

function sideOf(team: Team, score: number, other: number): GameSide {
  return { teamId: team.id, slug: team.slug, name: team.name, score, result: outcome(score, other) };
}

function absentFixtureGame(
  f: OfficialFixture,
  home: Team,
  away: Team,
  row: SbliveGame,
  score: { home: number; away: number },
  fetchedAt: string,
  moves: FixtureMoves | undefined,
): Game {
  const dates = datesOf(row);
  const short = leagueOfDivision(f.division).shortName;
  const moved = playedFixture(f, moves).source;
  const note = `MaxPreps has no contest for this ${short} fixture (official date ${monthDay(f.dateKey)}), so the score is si.com’s.${moved ? ` ${moved}` : ''}`;
  const backfill: BackfillProvenance = { rule: 'absent-fixture', sbliveGameId: row.sbliveGameId, maxpreps: null, note };
  return {
    contestId: sbliveContestId(row.sbliveGameId),
    dateLocal: dates.dateLocal,
    dateUtc: dates.dateUtc,
    dateKey: dates.dateKey,
    isDateTba: false,
    isTimeTba: dates.isTimeTba,
    home: sideOf(home, score.home, score.away),
    away: sideOf(away, score.away, score.home),
    site: 'home',
    status: 'final',
    isLeague: true,
    leagueDivision: f.division,
    contestTypes: { home: null, away: null },
    countsFor: null,
    postseason: null,
    otPeriods: 0,
    isOt: false,
    isForfeit: false,
    forfeitBy: null,
    decider: 'REG',
    shootout: null,
    venue: { text: null },
    official: {
      scheduledDate: f.dateKey,
      division: f.division,
      source: f.source,
      fixtureId: f.id,
      pass: dates.dateKey === f.dateKey ? 'same-date' : 'rescheduled',
    },
    urls: { maxpreps: null, sblive: row.url ?? undefined, nfhsStream: null, goFan: null },
    provenance: { scores: 'sblive', schedule: 'sblive', backfill, fetchedAt },
  };
}

/** The decider of a final decided in play, from MaxPreps' overtime count (src/ingest/sources/maxpreps-games.ts). */
function overtimeDecider(otPeriods: number): Decider {
  return otPeriods >= 2 ? '2OT' : otPeriods === 1 ? 'OT' : 'REG';
}

/** Rules 3 and 4: si.com's score written onto the MaxPreps contest (contestId kept). */
function overrideGame(
  g: Game,
  row: SbliveGame,
  score: { home: number; away: number },
  rule: BackfillProvenance['rule'],
  note: string,
): Game {
  const maxpreps = bothScored(g) ? { home: g.home.score, away: g.away.score } : null;
  const backfill: BackfillProvenance = { rule, sbliveGameId: row.sbliveGameId, maxpreps, note };
  const { scoreConflict: _dropped, ...provenance } = g.provenance;
  void _dropped;
  return {
    ...g,
    home: { ...g.home, score: score.home, result: outcome(score.home, score.away) },
    away: { ...g.away, score: score.away, result: outcome(score.away, score.home) },
    status: 'final',
    ...(rule === 'score-pending' ? { otPeriods: 0, isOt: false, isForfeit: false, forfeitBy: null, decider: 'REG' as const } : {}),
    ...(rule !== 'score-pending' && g.decider === null ? { decider: 'REG' as const } : {}),
    // 'SO' with no tally is MaxPreps' level score flagged W/L (a shootout win). si.com's decisive score
    // says the game was decided in play, so the decider is MaxPreps' overtime count, as normalize sets it.
    ...(rule !== 'score-pending' && g.decider === 'SO' && score.home !== score.away
      ? { decider: overtimeDecider(g.otPeriods), shootout: null }
      : {}),
    urls: { ...g.urls, sblive: row.url ?? g.urls.sblive },
    provenance: {
      ...provenance,
      scores: 'sblive',
      backfill,
      // Rule 4: MaxPreps' overridden value and the reason (Game.provenance.scoreConflict carries "the other value").
      ...(maxpreps ? { scoreConflict: { sblive: maxpreps, note: `${note} MaxPreps reported ${scorePairText(maxpreps)} (${g.away.name}–${g.home.name}).` } } : {}),
    },
  };
}

function skippedRow(
  contestId: string,
  dateKey: string,
  label: string,
  score: { home: number; away: number },
  sbliveUrl: string | null,
  maxprepsUrl: string | null,
  status: SbliveOnlyRow['status'],
  note: string,
): SbliveOnlyRow {
  return { contestId, dateKey, label, sblive: score, aligned: true, sbliveUrl, maxprepsUrl, status, note };
}

/** Why a MaxPreps contest of a fixture's pair does not count (rule 2's "MaxPreps has this game" row). */
function notCountedReason(c: Game, f: OfficialFixture): string {
  const league = leagueOfDivision(f.division);
  const excluded = [c.contestTypes.home, c.contestTypes.away].find(
    (t) => t !== null && league.rules.excludeContestTypes.includes(t),
  );
  if (excluded !== undefined && excluded !== null) return `MaxPreps marks it contestType ${excluded}`;
  if (league.rules.postseasonFrom && c.dateKey >= league.rules.postseasonFrom) {
    return `MaxPreps dates it ${monthDay(c.dateKey)}, on or after ${league.shortName}’s ${monthDay(league.rules.postseasonFrom)} postseason cut-off`;
  }
  if (c.status !== 'final') return 'MaxPreps has not posted a result for it';
  return `it did not match the official ${monthDay(f.dateKey)} fixture`;
}

// ---------------------------------------------------------------- decideBackfill and applyBackfillDecision

const CONFLICT_NOTE = 'si.com has two different scores for this game.';
const NAME_ONLY_NOTE = 'Resolved by name only.';
const OUTSIDE_NOTE = 'Outside ±1 day of the official date.';

/** What a rule-10 carry re-applies to a MaxPreps contest: the si.com value the last publication showed. */
export interface BackfillPublished extends Pick<Game, 'decider' | 'otPeriods' | 'isOt' | 'isForfeit' | 'forfeitBy'> {
  home: Pick<GameSide, 'score' | 'result'>;
  away: Pick<GameSide, 'score' | 'result'>;
  sbliveUrl: Game['urls']['sblive'];
  backfill: BackfillProvenance;
  scoreConflict?: Game['provenance']['scoreConflict'];
}

/** What a published game with a si.com fill shows of it: the value rule 10 carries. */
export function backfillPublishedOf(g: Game & { provenance: { backfill: BackfillProvenance } }): BackfillPublished {
  return {
    home: { score: g.home.score, result: g.home.result },
    away: { score: g.away.score, result: g.away.result },
    decider: g.decider,
    otPeriods: g.otPeriods,
    isOt: g.isOt,
    isForfeit: g.isForfeit,
    forfeitBy: g.forfeitBy,
    sbliveUrl: g.urls.sblive,
    backfill: g.provenance.backfill,
    scoreConflict: g.provenance.scoreConflict,
  };
}

/** Whether `g` is a rule-2 game rule 10 can carry: an `sblive:` id, the absent-fixture rule and an official stamp. */
export function isCarriableRule2Game(g: Game): boolean {
  return isSbliveContestId(g.contestId) && g.provenance.backfill?.rule === 'absent-fixture' && g.official !== undefined;
}

/** The fills a previous snapshot shows (rule 10's input when no claims are at hand); null with no previous snapshot. */
export function earlierFillsOf(previous: Pick<Snapshot, 'games'> | null): EarlierFills | null {
  if (!previous) return null;
  const contests = new Map<ContestId, BackfillPublished>();
  for (const g of previous.games) {
    if (g.provenance.backfill) contests.set(g.contestId, backfillPublishedOf(g as Game & { provenance: { backfill: BackfillProvenance } }));
  }
  return { contests, games: previous.games.filter(isCarriableRule2Game) };
}

/**
 * D2's decision for one existing game: si.com's score written by rule 3 or 4 (`override`), or an earlier
 * fill re-applied by rule 10 (`carried`). A game has at most one, because a carry never touches a game that
 * already has a fill.
 */
export type BackfillDecision =
  | {
      kind: 'override';
      rule: Exclude<BackfillProvenance['rule'], 'absent-fixture'>;
      row: SbliveGame;
      score: { home: number; away: number };
      note: string;
    }
  | { kind: 'carried'; published: BackfillPublished };

/** A rule-2 game appended after the existing games: a fresh si.com fill, or the game as last published, carried. */
export interface BackfillCreate {
  kind: 'create';
  game: Game;
  /** The official fixture the game publishes, removed from `unmatched`. */
  fixture: OfficialFixture;
  carried: boolean;
}

export interface BackfillDecisions extends Omit<BackfillResult, 'games'> {
  /**
   * The decision for each existing game that D2 changes, by contestId. Contest ids are unique in the input
   * (normalize dedupes on contestId), so one key names one game.
   */
  byContestId: ReadonlyMap<ContestId, BackfillDecision>;
  /** The rule-2 games, in the order they are appended: this run's fills first, then the carried ones. */
  created: BackfillCreate[];
  /** The fixtures the rule-2 games consumed, in `created` order. */
  consumed: OfficialFixture[];
}

/** A per-game decision applied: a new game for a decision, the same object for none. */
export function applyBackfillDecision(g: Game, d: BackfillDecision | undefined): Game {
  if (!d) return g;
  if (d.kind === 'override') return overrideGame(g, d.row, d.score, d.rule, d.note);
  const p = d.published;
  const { scoreConflict: _dropped, ...provenance } = g.provenance;
  void _dropped;
  return {
    ...g,
    home: { ...g.home, score: p.home.score, result: p.home.result },
    away: { ...g.away, score: p.away.score, result: p.away.result },
    status: 'final' as const,
    decider: p.decider,
    otPeriods: p.otPeriods,
    isOt: p.isOt,
    isForfeit: p.isForfeit,
    forfeitBy: p.forfeitBy,
    urls: { ...g.urls, sblive: p.sbliveUrl },
    provenance: {
      ...provenance,
      scores: 'sblive' as const,
      backfill: p.backfill,
      ...(p.scoreConflict ? { scoreConflict: p.scoreConflict } : {}),
    },
  };
}

/**
 * D2 rules 2-5 and 10 as decisions: what applyBackfill does to each existing game, the games it appends,
 * and its report. The cross-game state (the `used` set of si.com rows, rule 2's view of the input games)
 * lives here, so applyBackfillDecision needs only the game. Pure: the input is not mutated.
 */
export function decideBackfill(input: BackfillInput): BackfillDecisions {
  const warnings: string[] = [];
  const skipped: SbliveOnlyRow[] = [];
  const used = new Set<string>();
  const moves = input.moves;
  const earlier = input.earlier !== undefined ? input.earlier : earlierFillsOf(input.previous);
  const fetchedAt =
    input.fetchedAt ?? input.games.find((g) => g.provenance.fetchedAt)?.provenance.fetchedAt ?? `${input.today}T00:00:00.000Z`;

  const cleaned = cleanSbliveRows(input.sblive);
  const finals = cleaned.rows.filter((g) => isScoredFinal(g) && bothIdResolved(g));
  /** Finals of two registry teams where at least one side resolved only by name. */
  const nameOnly = cleaned.rows.filter((g) => isScoredFinal(g) && bothSlugged(g) && !bothIdResolved(g));
  const nameOnlyNear = (pairKey: string, date: string) =>
    nameOnly.find((g) => sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, SBLIVE_DATE_TOLERANCE_DAYS));

  const decisions = new Map<ContestId, BackfillDecision>();
  const created: BackfillCreate[] = [];
  // The view each rule reads: the input games with the decisions so far applied, plus the games appended so far.
  let games: Game[] = input.games.map((g) => g);
  let unmatched: OfficialFixture[] = [...input.unmatched];
  const touched = new Set<string>();
  const carriedIds: ContestId[] = [];

  /** Rule 10's decisions joined to the others; a carried rule-2 game is appended after every fresh one. */
  const takeCarry = (carried: CarryDecisions) => {
    for (const [id, d] of carried.decisions) decisions.set(id, d);
    games = [...games.map((g) => applyBackfillDecision(g, carried.decisions.get(g.contestId))), ...carried.created.map((c) => c.game)];
    created.push(...carried.created);
    unmatched = carried.unmatched;
    carriedIds.push(...carried.touched);
  };

  if (input.sbliveFailed) {
    const carried = decideCarry(games, unmatched, earlier, input.today, () => true, moves);
    takeCarry(carried);
    for (const id of carried.touched) touched.add(id);
    if (carried.touched.length) {
      warnings.push(
        `si.com was not read this run; re-applied ${carried.touched.length} earlier si.com ${carried.touched.length === 1 ? 'score' : 'scores'} still eligible`,
      );
    }
  } else {
    const override = (
      row: SbliveGame,
      score: { home: number; away: number },
      rule: Exclude<BackfillProvenance['rule'], 'absent-fixture'>,
      note: string,
    ): BackfillDecision => ({ kind: 'override', rule, row, score, note });

    // ---- rules 3 and 4: MaxPreps contests
    const decideContest = (g: Game): BackfillDecision | null => {
      if (isSbliveContestId(g.contestId)) return null;
      const pairKey = gamePair(g);
      if (!pairKey || !g.home.slug || !g.away.slug) return null;
      const label = labelOf(g);

      // rule 3: score pending
      if (g.status === 'score-pending') {
        if (g.dateKey >= input.today) return null;
        const pick = pickCandidate(finals, pairKey, g.dateKey, used);
        if (pick.kind === 'none') {
          const loose = nameOnlyNear(pairKey, g.dateKey);
          const s = loose ? scoreFor(loose, g.home.slug, g.away.slug) : null;
          if (loose && s) skipped.push(skippedRow(g.contestId, g.dateKey, label, s, loose.url, g.urls.maxpreps, g.status, NAME_ONLY_NOTE));
          return null;
        }
        if (pick.kind === 'conflict') {
          warnings.push(`si.com has ${pick.rows.length} different scores for ${label} near ${g.dateKey}; not filled`);
          const s = scoreFor(pick.rows[0], g.home.slug, g.away.slug);
          if (s) skipped.push(skippedRow(g.contestId, g.dateKey, label, s, pick.rows[0].url, g.urls.maxpreps, g.status, CONFLICT_NOTE));
          return null;
        }
        const s = scoreFor(pick.row, g.home.slug, g.away.slug);
        if (!s || !pick.row.url) return null;
        const shootout = shootoutSectionOf(g);
        if (shootout?.shootout && s.home === s.away) {
          // '…a varsity EAL game is decided on 1 v 1s and si.com does not say who won them…' (unchanged for the
          // EAL); '…a varsity San Diego Section game is decided by a shootout and si.com does not say who won it…'.
          // The rule's words, whatever the section's inference, with 'outside a tournament' where the rule does
          // not reach tournaments (the SDFHOA procedures), so the note never says a tournament game cannot end
          // level. A tournament row in such a section never reaches this branch (shootoutSectionOf), so its
          // level si.com score is written as a tie, as normalize records a level MaxPreps final of it.
          const { decidedOn, pronoun } = shootoutPhrases(shootout.shootout.words);
          const scope = shootout.shootout.coversTournaments ? '' : ' outside a tournament';
          skipped.push(
            skippedRow(g.contestId, g.dateKey, label, s, pick.row.url, g.urls.maxpreps, g.status, `si.com has a level score, but a varsity ${shootoutGroupName(shootout)} game${scope} is ${decidedOn} and si.com does not say who won ${pronoun}, so it is not used.`),
          );
          return null;
        }
        const otherFinal = input.games.find(
          (o) => o !== g && o.contestId !== g.contestId && o.status === 'final' && bothScored(o) && gamePair(o) === pairKey && within(o.dateKey, g.dateKey, SBLIVE_DATE_TOLERANCE_DAYS),
        );
        if (otherFinal) {
          skipped.push(
            skippedRow(g.contestId, g.dateKey, label, s, pick.row.url, g.urls.maxpreps, g.status, `MaxPreps already has a final score for this pair within a day (${otherFinal.contestId}).`),
          );
          return null;
        }
        used.add(pick.row.sbliveGameId);
        touched.add(g.contestId);
        return override(pick.row, s, 'score-pending', 'MaxPreps lists this game without a score, so the score is si.com’s.');
      }

      // rule 4: clearly wrong MaxPreps final
      if (g.status !== 'final' || !bothScored(g)) return null;
      const mp = { home: g.home.score, away: g.away.score };
      const differs = (s: { home: number; away: number }) => s.home !== mp.home || s.away !== mp.away;

      if (g.provenance.resultConflict) {
        const pick = pickCandidate(finals, pairKey, g.dateKey, used);
        if (pick.kind === 'conflict') warnings.push(`si.com has ${pick.rows.length} different scores for ${label} near ${g.dateKey}; rule 4a not applied`);
        if (pick.kind === 'one') {
          const s = scoreFor(pick.row, g.home.slug, g.away.slug);
          if (s && pick.row.url && differs(s) && !isUnusableLevelScore(g, s) && !readsAsSettledLevelScore(g, s)) {
            used.add(pick.row.sbliveGameId);
            touched.add(g.contestId);
            return override(pick.row, s, 'contradictory-result', 'MaxPreps’ score contradicts its own result flags, so si.com’s score is published.');
          }
        }
      }
      const official = offScheduleDate(g);
      if (official) {
        const pick = pickCandidate(finals, pairKey, official, used);
        if (pick.kind === 'conflict') warnings.push(`si.com has ${pick.rows.length} different scores for ${label} near ${official}; rule 4b not applied`);
        if (pick.kind === 'one') {
          const s = scoreFor(pick.row, g.home.slug, g.away.slug);
          if (s && pick.row.url && differs(s) && !isUnusableLevelScore(g, s)) {
            used.add(pick.row.sbliveGameId);
            touched.add(g.contestId);
            return override(
              pick.row,
              s,
              'off-schedule-date',
              `MaxPreps dates this game ${monthDay(g.dateKey)}, more than ${OFF_SCHEDULE_DAYS} days from its official date of ${monthDay(official)}, and si.com has it final on ${monthDay(pick.row.dateKey)}, so si.com’s score is published.`,
            );
          }
        }
      }
      if (isPhantomTieCandidate(g)) {
        const pick = pickCandidate(finals, pairKey, g.dateKey, used, 0);
        if (pick.kind === 'conflict') warnings.push(`si.com has ${pick.rows.length} different scores for ${label} on ${g.dateKey}; rule 4c not applied`);
        if (pick.kind === 'one') {
          const s = scoreFor(pick.row, g.home.slug, g.away.slug);
          if (s && pick.row.url && s.home !== s.away) {
            const league = getLeague(sameLeagueOf(g)!);
            used.add(pick.row.sbliveGameId);
            touched.add(g.contestId);
            return override(pick.row, s, 'phantom-tie', phantomTieNote(league.shortName, league.rules.orderScope === 'site'));
          }
        }
      }
      return null;
    };
    // The games are decided in input order, because the `used` set gives a si.com row to the first game that takes it.
    games = games.map((g) => {
      const d = decideContest(g);
      if (!d) return g;
      decisions.set(g.contestId, d);
      return applyBackfillDecision(g, d);
    });

    // ---- rule 2: absent fixtures
    const rule2Finals = finals.filter((row) => !isMaxprepsGame(input.games, row));
    const stillUnmatched: OfficialFixture[] = [];
    const added: BackfillCreate[] = [];
    for (const f of unmatched) {
      const pairKey = fixturePair(f);
      const played = playedFixture(f, moves);
      const date = played.dateKey;
      if (!pairKey || date >= input.today || !played.homeSlug || !played.awaySlug) {
        stillUnmatched.push(f);
        continue;
      }
      const home = getTeamBySlug(played.homeSlug);
      const away = getTeamBySlug(played.awaySlug);
      if (!home || !away) {
        stillUnmatched.push(f);
        continue;
      }
      const label = `${away.name} at ${home.name}`;
      const near = hasPairContestNear(input.games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id);
      if (near.length) {
        const pick = pickCandidate(finals, pairKey, date, used);
        // MaxPreps has the pair within ±14 days: never fill; say why its contest does not count.
        stillUnmatched.push(f);
        if (pick.kind === 'none') continue;
        const row = pick.kind === 'one' ? pick.row : pick.rows[0];
        const c = [...near].sort(
          (a, b) => Math.abs(dayDiff(a.dateKey, date)) - Math.abs(dayDiff(b.dateKey, date)) || a.contestId.localeCompare(b.contestId),
        )[0];
        if (touched.has(c.contestId)) continue;
        const s = scoreFor(row, played.homeSlug, played.awaySlug);
        if (!s) continue;
        skipped.push(
          skippedRow(c.contestId, c.dateKey, label, s, row.url, c.urls.maxpreps, c.status, `MaxPreps has this game (${c.contestId}) but it is not counted: ${notCountedReason(c, f)}.`),
        );
        continue;
      }
      // Never a si.com row that is the same game as a MaxPreps contest (the pair's other leg, days away).
      const pick = pickCandidate(rule2Finals, pairKey, date, used);
      if (pick.kind === 'conflict') {
        stillUnmatched.push(f);
        warnings.push(`si.com has ${pick.rows.length} different scores for the ${date} fixture ${label}; not filled`);
        const s = scoreFor(pick.rows[0], played.homeSlug, played.awaySlug);
        if (s) skipped.push(skippedRow(sbliveContestId(pick.rows[0].sbliveGameId), date, label, s, pick.rows[0].url, null, 'scheduled', CONFLICT_NOTE));
        continue;
      }
      if (pick.kind === 'none') {
        stillUnmatched.push(f);
        const loose = nameOnlyNear(pairKey, date);
        const outside = loose
          ? null
          : rule2Finals.find((g) => !used.has(g.sbliveGameId) && sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, OFF_SCHEDULE_DAYS));
        const row = loose ?? outside;
        const s = row ? scoreFor(row, played.homeSlug, played.awaySlug) : null;
        if (row && s) {
          skipped.push(skippedRow(sbliveContestId(row.sbliveGameId), row.dateKey, label, s, row.url, null, 'scheduled', loose ? NAME_ONLY_NOTE : OUTSIDE_NOTE));
        }
        continue;
      }
      const s = scoreFor(pick.row, played.homeSlug, played.awaySlug);
      if (!s || !pick.row.url) {
        stillUnmatched.push(f);
        continue;
      }
      used.add(pick.row.sbliveGameId);
      added.push({ kind: 'create', game: absentFixtureGame(f, home, away, pick.row, s, fetchedAt, moves), fixture: f, carried: false });
    }
    unmatched = stillUnmatched;
    games = [...games, ...added.map((c) => c.game)];
    created.push(...added);

    // ---- rule 10: an earlier fill whose item this run did not consult (its page failed, was past the
    // team-page cap, or was not read) is carried while still eligible, never silently dropped.
    const consulted = input.consulted ?? (() => true);
    const freshlyFilled = new Set([...touched, ...added.map((c) => c.game.contestId)]);
    const carried = decideCarry(
      games,
      unmatched,
      earlier,
      input.today,
      (pairKey, date, contestId) => !freshlyFilled.has(contestId) && !consulted(pairKey, date),
      moves,
    );
    takeCarry(carried);
    if (carried.touched.length) {
      warnings.push(
        `re-applied ${carried.touched.length} earlier si.com ${carried.touched.length === 1 ? 'score' : 'scores'} still eligible that si.com was not read for this run`,
      );
    }
  }

  const rows = games
    .map(backfillRowOf)
    .filter((r): r is BackfillRow => r !== null)
    .sort(byDateKey);

  // A row D2 published never also appears as "not published".
  const published = new Set(rows.map((r) => r.contestId));
  const skippedOut = dedupeSkipped(skipped.filter((r) => !published.has(r.contestId)));

  return {
    byContestId: decisions,
    created,
    consumed: created.map((c) => c.fixture),
    unmatched,
    rows,
    skipped: skippedOut,
    warnings,
    carried: [...carriedIds].sort(),
  };
}

function dedupeSkipped(rows: readonly SbliveOnlyRow[]): SbliveOnlyRow[] {
  const byId = new Map<string, SbliveOnlyRow>();
  for (const r of rows) if (!byId.has(r.contestId)) byId.set(r.contestId, r);
  return [...byId.values()].sort(byDateKey);
}

// ---------------------------------------------------------------- carry-forward (every si.com request failed)

interface CarryDecisions {
  /** Rules 3 and 4 carried: a `carried` decision per MaxPreps contest. */
  decisions: Map<ContestId, BackfillDecision>;
  /** Rule 2 carried: the published games, in the publication's order. */
  created: BackfillCreate[];
  unmatched: OfficialFixture[];
  touched: string[];
}

/**
 * Rule 10 carry-forward: the earlier si.com fills that are still eligible and that `carry` accepts (by the
 * item's pair, date and contest id) are re-applied: rules 3/4 onto the same MaxPreps contest, rule 2 as the
 * same `sblive:<id>` game.
 */
function decideCarry(
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
  earlier: EarlierFills | null,
  today: string,
  carry: (pairKey: string, date: string, contestId: string) => boolean,
  moves: FixtureMoves | undefined,
): CarryDecisions {
  const decisions = new Map<ContestId, BackfillDecision>();
  if (!earlier) return { decisions, created: [], unmatched: [...unmatched], touched: [] };
  const touched: string[] = [];

  // Rules 3 and 4: the same contest, still in the state the earlier override answered.
  for (const g of games) {
    const prev = earlier.contests.get(g.contestId);
    const b = prev?.backfill;
    if (!prev || !b || isSbliveContestId(g.contestId) || prev.home.score === null || prev.away.score === null) continue;
    if (g.provenance.backfill) continue;
    const pairKey = gamePair(g);
    const itemDate = b.rule === 'off-schedule-date' ? (offScheduleDate(g) ?? g.dateKey) : g.dateKey;
    if (!pairKey || !carry(pairKey, itemDate, g.contestId)) continue;
    const stillEligible =
      b.rule === 'score-pending'
        ? g.status === 'score-pending' && g.dateKey < today
        : g.status === 'final' && b.maxpreps !== null && g.home.score === b.maxpreps.home && g.away.score === b.maxpreps.away;
    if (!stillEligible) continue;
    touched.push(g.contestId);
    decisions.set(g.contestId, { kind: 'carried', published: prev });
  }

  // Rule 2: the fixture is still unmatched, past-dated and absent from MaxPreps.
  const byFixtureId = new Map(unmatched.map((f) => [f.id, f]));
  const have = new Set(games.map((g) => g.contestId));
  const created: BackfillCreate[] = [];
  const filled = new Set<string>();
  for (const prev of earlier.games) {
    if (!isCarriableRule2Game(prev) || !prev.official) continue;
    if (have.has(prev.contestId)) continue;
    const f = byFixtureId.get(prev.official.fixtureId);
    const pairKey = f ? fixturePair(f) : null;
    const date = f ? playedFixture(f, moves).dateKey : null;
    if (!f || !pairKey || !date || date >= today || filled.has(f.id)) continue;
    if (!carry(pairKey, date, prev.contestId)) continue;
    if (hasPairContestNear(games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id).length) continue;
    filled.add(f.id);
    touched.push(prev.contestId);
    created.push({ kind: 'create', game: prev, fixture: f, carried: true });
  }
  return { decisions, created, unmatched: unmatched.filter((f) => !filled.has(f.id)), touched };
}
