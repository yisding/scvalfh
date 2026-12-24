/**
 * A team's season stats with each of its games in them once. MaxPreps adds up every box score a coach enters, so
 *
 *   - a game it lists as two contests, with the stats entered on both, counts twice in every season total. The
 *     corrections ledger names the second contest (src/domain/corrections/shape.ts `maxprepsDuplicates`);
 *   - a contest that is no game of the season (a scrimmage) counts as one. The ledger names it too (`rejected`);
 *   - and a player's season line can leave out a game that the team's own totals count (`withMissedGame`).
 *
 * In each case the contest's box score, which scripts/refresh/fetch-player-stats.ts keeps beside the others, says
 * exactly what to take off or add. A box score entered under the wrong game is box-score-fixes.ts's.
 *
 * Applied as src/store/players/player-stats.ts loads the file, which holds what MaxPreps says: an entry added to the
 * ledger corrects the committed stats without a refetch, and once MaxPreps deletes the contest a refresh stops listing
 * its box score, so nothing is taken off twice. Pure. Held by tests/domain/players/duplicate-games.test.ts.
 */

import { REJECTED_BUT_PLAYED } from '../corrections/box-scores';
import { LEDGER_VIEW, type LedgerView } from '../corrections/ledger';
import type { BoxScore, PlayerStatLine, TeamPlayerStats } from './player-stats-schema';
import { KINDS, TEAM_COUNTS, lineOf, withoutBox, type Counts } from './season-lines';

/**
 * The contest whose failed read leaves a game counted twice with no telling by how much, if there is one: either contest
 * of a pair in `duplicates`, both with stats entered (`games`, the box scores held, and `failed`, the contests whose box
 * score was not read this run). The stats fetch keeps the team's last read whole then.
 */
export function unreadDuplicate(
  games: readonly BoxScore[],
  failed: readonly string[],
  duplicates: LedgerView['duplicates'] = LEDGER_VIEW.duplicates,
): string | null {
  const entered = new Set([...failed, ...games.map((g) => g.contestId)]);
  for (const pair of Object.entries(duplicates)) {
    const unread = pair.find((id) => failed.includes(id));
    if (unread !== undefined && pair.every((id) => entered.has(id))) return unread;
  }
  return null;
}

/**
 * `team` with no box score of a contest in `duplicates` (each second contest → the one kept), and those games' stats
 * counted once. A second contest whose first has no box score holds the game's only stats, which MaxPreps counted
 * once: they are the first one's (a first one with stats entered that could not be read never gets here:
 * `unreadDuplicate`). Season lines that do not hold the box score are left as MaxPreps has them. The same object when no
 * box score is a duplicate's.
 */
export function withoutDuplicateGames(team: TeamPlayerStats, duplicates: LedgerView['duplicates'] = LEDGER_VIEW.duplicates): TeamPlayerStats {
  let out = team;
  for (const box of team.games ?? []) {
    const kept = duplicates[box.contestId];
    if (kept === undefined) continue;
    const games = (out.games ?? []).filter((g) => g.contestId !== box.contestId);
    out = games.some((g) => g.contestId === kept)
      ? { ...out, ...withoutBox(out, box, 'uncounted'), games }
      : { ...out, games: [...games, { ...box, contestId: kept }] };
  }
  return out;
}

/**
 * The contests whose stats are no game's of the season: those the ledger rejects, without a duplicate row (its fixture's
 * stats, `withoutDuplicateGames`) and without a row for a game that was played, only not as MaxPreps lists it
 * (src/domain/corrections/box-scores.ts REJECTED_BUT_PLAYED).
 */
export function uncountedContests(
  { rejected, duplicates }: Pick<LedgerView, 'rejected' | 'duplicates'> = LEDGER_VIEW,
  played: Readonly<Record<string, string>> = REJECTED_BUT_PLAYED,
): ReadonlySet<string> {
  return new Set(Object.keys(rejected).filter((id) => !(id in duplicates) && !(id in played)));
}

/** This build's ledger's (`uncountedContests`): what the stats fetch reads a box score for though no snapshot lists it. */
export const UNCOUNTED_CONTESTS: ReadonlySet<string> = uncountedContests();

/**
 * `team` with no box score of a contest in `uncounted`, and those stats off its season. Season lines that do not hold the
 * box score are left as MaxPreps has them. The same object when it has none.
 */
export function withoutUncountedContests(team: TeamPlayerStats, uncounted: ReadonlySet<string> = UNCOUNTED_CONTESTS): TeamPlayerStats {
  let out = team;
  for (const box of team.games ?? []) {
    if (!uncounted.has(box.contestId)) continue;
    out = { ...out, ...withoutBox(out, box, 'uncounted'), games: (out.games ?? []).filter((g) => g.contestId !== box.contestId) };
  }
  return out;
}

/** A line's counts, both kinds, as one record: 'field.kills'. */
function countsOf(line: Pick<PlayerStatLine, 'field' | 'goalkeeping'> | BoxScore['players'][number]): Record<string, number> {
  return Object.fromEntries(KINDS.flatMap((kind) => Object.entries((line[kind] ?? {}) as Counts).map(([stat, n]) => [`${kind}.${stat}`, n ?? 0])));
}

/** `into` with every count of `counts` added. */
function add(into: Record<string, number>, counts: Readonly<Record<string, number>>): void {
  for (const [stat, n] of Object.entries(counts)) into[stat] = (into[stat] ?? 0) + n;
}

/** Whether two records of counts hold the same ones, one left out being 0. */
const sameCounts = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>, but: ReadonlySet<string> = new Set()): boolean =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((stat) => but.has(stat) || (a[stat] ?? 0) === (b[stat] ?? 0));

/** What `games` add up to for each season line of `players`, in their order; null when a box score's line has none. */
function sumsByLine(players: readonly PlayerStatLine[], games: readonly BoxScore[]): Array<Record<string, number>> | null {
  const out = players.map(() => ({}) as Record<string, number>);
  for (const line of games.flatMap((g) => g.players)) {
    const at = lineOf(players, line);
    if (at < 0) return null;
    add(out[at], countsOf(line));
  }
  return out;
}

const TEAM_COUNTS_BY_KIND: ReadonlySet<string> = new Set(KINDS.flatMap((kind) => [...TEAM_COUNTS].map((stat) => `${kind}.${stat}`)));

/**
 * `team` with the one game its players' season lines leave out added to them. MaxPreps can publish a season whose team
 * totals are every box score added up and whose player lines are one game behind. That is certain only when all of it
 * agrees: the totals equal the box scores' sums, and one box score, and no other, is exactly what every player is short
 * by in every stat. A season whose totals are behind too is an older read of it, and stays. The totals are not
 * changed. The same object in every other case, and for lines that count games played, where nothing says whether that
 * count is behind as well.
 */
export function withMissedGame(team: TeamPlayerStats): TeamPlayerStats {
  const { players, games = [] } = team;
  if (games.length === 0 || players.some((p) => KINDS.some((kind) => typeof p[kind]?.gamesPlayed === 'number'))) return team;
  const inBoxes = sumsByLine(players, games);
  if (!inBoxes || inBoxes.every((sums, at) => sameCounts(sums, countsOf(players[at])))) return team;
  const all: Record<string, number> = {};
  for (const sums of inBoxes) add(all, sums);
  if (!sameCounts(all, countsOf(team.totals as Pick<PlayerStatLine, 'field' | 'goalkeeping'>), TEAM_COUNTS_BY_KIND)) return team;
  const missed = games.filter((box) =>
    sumsByLine(players, games.filter((g) => g !== box))!.every((sums, at) => sameCounts(sums, countsOf(players[at]))),
  );
  if (missed.length !== 1) return team;
  const lines = [...players];
  for (const line of missed[0].players) {
    const at = lineOf(lines, line);
    const player = { ...lines[at] };
    for (const kind of KINDS) {
      if (!line[kind]) continue;
      if (!player[kind]) return team;
      const season: Record<string, number> = { ...(player[kind] as Record<string, number>) };
      add(season, line[kind] as Record<string, number>);
      Object.assign(player, { [kind]: season });
    }
    lines[at] = player;
  }
  return { ...team, players: lines };
}
