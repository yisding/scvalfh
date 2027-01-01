/**
 * Every league's table, computed from game rows. One body serves them all, driven by src/catalog/leagues/leagues.ts:
 * points, the chain of tiebreaks (keyed by where the tied points bucket starts) and what to do with three or more level
 * teams are configuration, with the by-law beside each rule. SCVAL's by-laws are the reference (the block below the
 * imports has their articles), and its tables are golden-gated byte for byte. docs/LEAGUE-RULES.md, "How the engine
 * reads a tie".
 *
 *   records.ts    a team's record and points over a set of games
 *   tiebreak.ts   teams level on points, put in order by the league's chain (`partition-restart`: SCVAL, PCAL, EAL)
 *   seed-one.ts   the by-laws that seed one team at a time (`seed-one-restart`: BVAL, MCAL), and MCAL's last place
 *   ladder.ts     each row's playoff status, and its words
 *   missing.ts    the league results nobody has reported
 *
 * The EAL breaks no tie at all (`['no-rule']`): a tie for first is co-champions.
 *
 * MaxPreps' own row is kept verbatim on every Standing (cross-check.ts). Its De Anza arithmetic is internally suspect
 * (Homestead and Cupertino both report 0 league goals for), which is why this site computes and publishes the
 * disagreement instead of trusting it.
 */

import type { LeagueConfig, LeagueRules } from '../../catalog/leagues/config/shape';
import { divisionLabel } from '../../catalog/leagues/league-names';
import { tiebreakChainFor } from '../../catalog/leagues/league-rules';
import { LEAGUES } from '../../catalog/leagues/leagues';
import { PLACE_VS_STAGES, UNCOMPUTABLE_STAGES } from '../../catalog/leagues/stages';
import { TEAMS, getTeamById, teamsInDivision } from '../../catalog/teams/teams';
import { listWords, plural, winPct as pctString } from '../../core/words';
import type { Game } from '../../model/game';
import type { DivisionId, TeamId } from '../../model/ids';
import type { ComputedRecord, ReportedRecord, Standing, TiebreakInfo, TiebreakStage } from '../../model/standings';
import type { Team } from '../../model/team';
import { byDateThenId } from '../games/game-order';
import { recordString } from '../games/record-words';
import { compareToReported } from './cross-check';
import { playoffStatusFor } from './ladder';
import { accumulate, divisionGames, emptyTally, toComputed } from './records';
import type { Tally } from './records';
import { seedOne, settledBeforeSeeding } from './seed-one';
import { HALT, nameOf, resolveGroup, settledBeforeWalk } from './tiebreak';
import type { DivisionCtx, Stop } from './tiebreak';

/*
 * SCVAL (SCVAL Field Hockey By-Laws 2026-27) is the reference and is golden-gated byte for byte:
 * Article VI §1: the divisions play a double round robin; DIVISION GAMES ONLY count to the
 *   division record.
 * Article VI §2: 3 points for a win, 1 for a tie. "The division placement/standings will be the
 *   order of team points." A tie at the top means co-champions.
 * Article VI §3: if tied in points, better head-to-head record among the tied teams. "Work to
 *   bring one team out (once one is out start again through the tie breakers)."
 * Article VI §4: then the greater number of wins in division play.
 * Article VI §5: then the least goals given up between the tied teams.
 * Article VI §6: then goal differential between the tied teams.
 * Article VI §7: then a coin flip — which we cannot compute, so those teams SHARE a place and
 *   carry `tiebreak.shared`.
 * Article VII §2: places 1-3 are automatic qualifiers; 4th plays in on Oct 30 for the SCVAL 7th
 *   AQ; the play-in loser and both 5th-place teams go to CCS for at-large consideration.
 */

export interface ComputeOptions {
  /** MaxPreps' reported rows, keyed on schoolId. */
  reported?: ReadonlyMap<TeamId, ReportedRecord>;
}

/** Every division's table, in the config's order of leagues and divisions. */
export function computeStandings(
  games: readonly Game[],
  opts: ComputeOptions = {},
): Standing[] {
  const out: Standing[] = [];
  // Sorted like divisionGames: the overall record's last5 and streak read the order, and the games only si.com has
  // (src/ingest/crosscheck/backfill.ts) are appended to the array, not placed by date.
  const allFinals = games.filter((g) => g.status === 'final').sort(byDateThenId);
  for (const league of LEAGUES) {
    for (const div of league.divisions) {
      out.push(...computeDivision(league, div.id, games, allFinals, opts));
    }
  }
  return out;
}

function computeDivision(
  league: LeagueConfig,
  division: DivisionId,
  games: readonly Game[],
  allFinals: readonly Game[],
  opts: ComputeOptions,
): Standing[] {
  const { rules } = league;
  const teams = teamsInDivision(division);
  const counted = divisionGames(games, division);

  const tallies = new Map<TeamId, Tally>();
  const overallTallies = new Map<TeamId, Tally>();
  for (const team of teams) {
    const t = emptyTally();
    const o = emptyTally();
    for (const g of counted) accumulate(t, g, team.id);
    for (const g of allFinals) accumulate(o, g, team.id);
    tallies.set(team.id, t);
    overallTallies.set(team.id, o);
  }

  const computed = new Map<TeamId, ComputedRecord>(
    teams.map((team) => [team.id, toComputed(tallies.get(team.id)!, 0, rules.points)]),
  );

  // Order by points, or by the share of league games won where the league's record orders the table
  // (rules.orderBy 'win-pct': SCVAL basketball). Teams with no reported results sort last (DESIGN §8).
  const orderKey = (id: TeamId): number =>
    rules.orderBy === 'win-pct' ? computed.get(id)!.winPct : computed.get(id)!.pts;
  const played = teams.filter((t) => computed.get(t.id)!.gp > 0).map((t) => t.id);
  const unplayed = teams
    .filter((t) => computed.get(t.id)!.gp === 0)
    .map((t) => t.id)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  const byPoints = new Map<number, TeamId[]>();
  for (const id of played) {
    const pts = orderKey(id);
    const bucket = byPoints.get(pts);
    if (bucket) bucket.push(id);
    else byPoints.set(pts, [id]);
  }

  // Points buckets, top-down, with the place each one starts at.
  const buckets: Array<{ group: TeamId[]; start: number; chain: readonly TiebreakStage[] }> = [];
  let start = 1;
  for (const pts of [...byPoints.keys()].sort((a, b) => b - a)) {
    const group = byPoints.get(pts)!;
    buckets.push({ group, start, chain: tiebreakChainFor(division, start) });
    start += group.length;
  }

  const resolvedBy = new Map<TeamId, TiebreakStage>();
  const resolved: Array<TeamId[][] | null> = buckets.map(() => null);
  const ctx: DivisionCtx = {
    division,
    league,
    rules,
    games: counted,
    computed,
    resolvedBy,
    placedBelowOf: (i) => resolved.slice(i + 1).flatMap((r) => r ?? []),
    levelWith: new Map(),
    stopped: new Map(),
  };

  const resolveBucket = (i: number): void => {
    const { group, start: bucketStart, chain } = buckets[i];
    if (group.length === 1) {
      resolvedBy.set(group[0], 'points');
      resolved[i] = [[group[0]]];
      return;
    }
    const above = resolved.slice(0, i).flatMap((r) => (r ?? []).flat());
    // 'record-vs-placed' reads every lower bucket, one not resolved yet only as far as its order is certain; the other
    // place-relative stages read only the lower places already settled.
    const settled = rules.multiTeam === 'partition-restart' ? settledBeforeWalk : settledBeforeSeeding;
    const below = chain.includes('record-vs-placed')
      ? buckets.slice(i + 1).flatMap((b, k) => resolved[i + 1 + k] ?? settled(b.group, b.chain, ctx))
      : ctx.placedBelowOf(i);
    if (rules.multiTeam === 'partition-restart') {
      resolved[i] = resolveGroup(group, chain, above, below, ctx);
    } else {
      resolved[i] = seedOne(group, bucketStart, above, { ...ctx, bucketStart, below, lastSpot: null, fifth: null });
    }
  };

  // Two passes: buckets whose chain reads other places go last, so the places they read are settled. SCVAL's chain
  // reads none, so every bucket of it is in the first.
  const pass2 = (i: number): boolean =>
    buckets[i].group.length > 1 && buckets[i].chain.some((s) => PLACE_VS_STAGES.has(s));
  buckets.forEach((_, i) => {
    if (!pass2(i)) resolveBucket(i);
  });
  buckets.forEach((_, i) => {
    if (pass2(i)) resolveBucket(i);
  });

  const clusters: TeamId[][] = resolved.flatMap((r) => r ?? []);

  // Standard competition ranking: a shared place consumes its own slots.
  let place = 0;
  const order: Array<{ id: TeamId; place: number; cluster: TeamId[] }> = [];
  for (const cluster of clusters) {
    place += 1;
    for (const id of cluster) order.push({ id, place, cluster });
    place += cluster.length - 1;
  }
  for (const id of unplayed) {
    place += 1;
    order.push({ id, place, cluster: [id] });
    resolvedBy.set(id, 'points');
  }

  const rows: Standing[] = [];
  for (const entry of order) {
    const team = getTeamById(entry.id)!;
    const record = toComputed(tallies.get(entry.id)!, entry.place, rules.points);
    const overall = toComputed(overallTallies.get(entry.id)!, entry.place, rules.points);
    const reported = opts.reported?.get(entry.id) ?? null;
    const shared = entry.cluster.length > 1;
    const stage = resolvedBy.get(entry.id) ?? 'points';
    const tiebreak: TiebreakInfo = {
      resolvedBy: stage,
      note: tiebreakNote(team, record, stage, entry.cluster, rules, ctx.stopped?.get(entry.id) ?? null),
      tiedWith: shared ? entry.cluster.filter((id) => id !== entry.id) : [],
      shared,
    };
    const { mismatch, detail } = compareToReported(record, overall, reported);
    rows.push({
      teamId: entry.id,
      slug: team.slug,
      division,
      computed: record,
      overall,
      reported,
      mismatch,
      ...(detail ? { mismatchDetail: detail } : {}),
      tiebreak,
      playoffStatus: playoffStatusFor(division, entry.place),
      hasReportedResults: record.gp > 0,
    });
  }
  return rows;
}

/** Notes, rendered verbatim. SCVAL's strings are pinned by the goldens. */
function tiebreakNote(
  team: Team,
  record: ComputedRecord,
  stage: TiebreakStage,
  cluster: readonly TeamId[],
  rules: LeagueRules,
  stop: Stop | null,
): string {
  const { citations, points } = rules;
  // A league ordered on its league record (rules.orderBy 'win-pct') has no points to name: its notes give
  // the record and its percentage instead.
  const byRecord = rules.orderBy === 'win-pct';
  const orderWords = byRecord ? 'league record' : 'team points';
  const level = byRecord
    ? `Level at ${recordString(record)} (${pctString(record.winPct)})`
    : `Tied on ${plural(record.pts, 'point')}`;
  if (record.gp === 0) {
    // A 'site' league's team with no counted game may simply have none yet (a Sunset team plays only the
    // games MaxPreps marks as league games; Metro South Bay's first is Oct 7), so its note says the games
    // are not counted, never that results are missing.
    const none =
      rules.orderScope === 'site'
        ? `No ${rules.gamesWord} games counted for ${team.name} yet`
        : `No ${rules.gamesWord} results reported for ${team.name}`;
    return `${none}, so it is listed last; ${divisionLabel(team.division)} order is the order of ${orderWords} (${citations.order}).`;
  }
  if (stage === 'points') {
    // For a 'site' league (the Sunset, the San Diego leagues) `order` says no league document orders the
    // table: '3 points (3 per win, 1 per tie) — placed on points alone, no league document orders the
    // table; this site orders it by its own 3-1-0 points.' Never 'as the rules require'.
    if (byRecord) {
      return `${recordString(record)} in ${rules.gamesWord} games (${pctString(record.winPct)}) — placed on its league record alone, ${citations.order}.`;
    }
    return `${plural(record.pts, 'point')} (${points.win} per win, ${points.tie} per tie) — placed on points alone, ${citations.order}.`;
  }
  const others = cluster.filter((id) => id !== team.id).map(nameOf);
  const tiedWith = others.length ? ` with ${listWords(others)}` : '';
  if (stage === 'play-in') {
    return `${level}${tiedWith} for the last tournament place — ${citations.stages['play-in'] ?? ''}. We show them level.`;
  }
  // A chain that stopped before its last step has not tried "every criterion": the note says what stopped it.
  if (UNCOMPUTABLE_STAGES.has(stage) && stop === HALT) {
    return `${level}${tiedWith}; not separable yet, because the tied teams have not all played the opponents the next step compares them on. We show them level.`;
  }
  if (UNCOMPUTABLE_STAGES.has(stage) && stop !== null) {
    return `${level}${tiedWith}; not separable, because they fared differently against teams level with each other on ${orderWords} — ${citations.stages[stage] ?? ''}. We show them level.`;
  }
  if (UNCOMPUTABLE_STAGES.has(stage)) {
    return `${level}${tiedWith}${others.length > 1 ? ',' : ''} and unresolved by every criterion — ${citations.stages[stage] ?? ''}. We show them level.`;
  }
  return `${level}; separated by ${citations.stages[stage] ?? stage}.`;
}

/** Sort helper for the UI: place, then name. */
export function sortStandings(rows: readonly Standing[]): Standing[] {
  return [...rows].sort(
    (a, b) =>
      a.computed.place - b.computed.place ||
      nameOf(a.teamId).localeCompare(nameOf(b.teamId)),
  );
}

/** Every registry team must appear exactly once (DESIGN §12.1). */
export function assertFullTable(rows: readonly Standing[]): void {
  if (rows.length !== TEAMS.length) {
    throw new Error(`standings has ${rows.length} rows, expected ${TEAMS.length}`);
  }
  const seen = new Set(rows.map((r) => r.teamId));
  for (const team of TEAMS) {
    if (!seen.has(team.id)) throw new Error(`standings is missing ${team.slug}`);
  }
}
