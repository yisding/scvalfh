/**
 * What both kinds of league schedule do with their fixtures (../official-step.ts): match a league's fixtures to the
 * games and record each decision, or put a division's last published annotations back. The corrections ledger's moves
 * are the editor's, passed in; a move that names no fixture of the league is reported.
 */

import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { postseasonTag } from '../../../../domain/games/classify';
import type { Game, OfficialFixture } from '../../../../model/game';
import type { ContestId, DivisionId, LeagueId } from '../../../../model/ids';
import type { StoredOfficial } from '../../../claims/sources/official-claims';
import { carryOfficialFromClaims, recordOfficialDecision } from '../../../claims/sources/official-claims';
import { unknownFixtureMoves } from '../../../crosscheck/backfill/fixture-moves';
import type { MatchResult, OfficialDecision } from '../../../official/match';
import { applyOfficialDecision, decideOfficialMatches, officialDecisionOf } from '../../../official/match';
import type { RunContext } from '../../contract';

/** How many days from its fixture's day a contest may be to count as that fixture, rescheduled (src/ingest/official/match.ts). */
const RESCHEDULE_WINDOW_DAYS = 14;

/**
 * Contests that are never candidates for a league's fixtures (MatchOptions.isExcluded): postseason
 * games, games on/after the league's postseason cut-off (unless listed in leagueGameOverrides), the
 * contests the config names in rules.notFixtures, and any row whose contestType the league excludes.
 */
export function isExcludedFor(league: LeagueConfig): (game: Game) => boolean {
  const { postseasonFrom, leagueGameOverrides, excludeContestTypes, notFixtures = {} } = league.rules;
  return (game) => {
    if (postseasonTag(game) !== null) return true;
    if (game.contestId in notFixtures) return true;
    if (postseasonFrom !== null && game.dateKey >= postseasonFrom && !leagueGameOverrides.includes(game.contestId)) {
      return true;
    }
    const types = game.contestTypes ?? { home: null, away: null };
    return [types.home, types.away].some((t) => t !== null && excludeContestTypes.includes(t));
  };
}

export interface StepState {
  games: Game[];
  unmatched: OfficialFixture[];
  degradedDivisions: Set<DivisionId>;
  revisedUpstream: Set<DivisionId>;
  carriedDivisions: Set<DivisionId>;
  officialStandingsPdfUrl: string | null | undefined;
  /** What the last publication showed, for the divisions not read: the official claims. */
  stored: StoredOfficial;
  /** Every decision taken, per contest, in order. */
  decisions: Map<ContestId, OfficialDecision[]>;
  /** The rows read this run, and their divisions. */
  fixtures: OfficialFixture[];
  readDivisions: Set<DivisionId>;
}

/** Put back the previous run's annotations for one division, from the official claims; true when anything came back. */
export function carryDivision(ctx: RunContext, state: StepState, leagueId: LeagueId, division: DivisionId, withNotes = false): boolean {
  const restored = carryOfficialFromClaims([division], state.stored, state.games);
  ctx.trace?.push({ stage: 'official', kind: 'carry', division, games: state.games, fixtures: restored.fixtures, out: restored.games, carried: restored.carried });
  if (restored.fixtures.length === 0 && restored.carried === 0) return false;
  state.games = restored.games;
  for (const id of new Set(restored.stamped)) {
    const stamp = state.stored.stamps.get(id);
    if (stamp) recordOfficialDecision(state.decisions, id, { stamp, ...(withNotes ? state.stored.notes.get(id) : {}) });
  }
  state.unmatched.push(...restored.fixtures);
  state.carriedDivisions.add(division);
  ctx.warn(
    `official ${division}: carried forward ${restored.fixtures.length} official fixture(s) and ` +
      `${restored.carried} game annotation(s) from the previous snapshot`,
    { league: leagueId, division },
  );
  return true;
}

/**
 * One league's fixtures matched against the step's games (decideOfficialMatches), each decision applied to its game
 * and recorded, as matchOfficialFixtures applies them.
 */
export function matchLeague(ctx: RunContext, league: LeagueConfig, fixtures: readonly OfficialFixture[], state: StepState): void {
  const decided = decideOfficialMatches(state.games, fixtures, {
    matcher: league.rules.matcher,
    isExcluded: isExcludedFor(league),
    rescheduleWindowDays: RESCHEDULE_WINDOW_DAYS,
    today: ctx.today,
  });
  const recorded = new Set<ContestId>();
  state.games = state.games.map((g) => {
    const decision = officialDecisionOf(decided, g.contestId);
    if (decision && !recorded.has(g.contestId)) {
      recorded.add(g.contestId);
      recordOfficialDecision(state.decisions, g.contestId, decision);
    }
    return applyOfficialDecision(g, decision);
  });
  state.unmatched.push(...decided.unmatched);
  logMatch(ctx, league, decided, fixtures);
}

function logMatch(ctx: RunContext, league: LeagueConfig, result: Omit<MatchResult, 'games'>, fixtures: readonly OfficialFixture[]): void {
  const scope = { league: league.id };
  const tag = league.shortName.toLowerCase();
  const total = fixtures.length;
  for (const id of unknownFixtureMoves(fixtures, ctx.editor?.moves)) ctx.warn(`${tag} ledger: ${id} names no official fixture, so it moves nothing`, scope);
  for (const w of result.warnings) ctx.warn(`${tag} fixture: ${w}`, scope);
  for (const d of result.leagueDisagreements) ctx.warn(`${tag} league flag: ${d}`, scope);
  for (const r of result.reasons) ctx.degrade(league.id, 'partial', r, 'official fixture not counted');
  ctx.log(
    `  ${tag}: ${result.matched}/${total} official fixtures matched a contest; ` +
      `${result.unmatched.length} unmatched`,
  );
}
