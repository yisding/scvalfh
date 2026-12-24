/**
 * A team's season stats with each game counted once. MaxPreps adds up every box score a coach enters, so a game it
 * lists as two contests, with the stats entered on both, counts twice in every season total. The corrections ledger
 * names the second contest (src/domain/corrections/shape.ts `maxprepsDuplicates`), and its box score, which
 * scripts/refresh/fetch-player-stats.ts keeps beside the first one's, says exactly what to take back off.
 *
 * Applied as src/store/players/player-stats.ts loads the file, which holds what MaxPreps says: an entry added to the
 * ledger corrects the committed stats without a refetch, and once MaxPreps deletes the second contest a refresh stops
 * listing its box score, so nothing is taken off twice. Pure. Held by tests/domain/players/duplicate-games.test.ts.
 */

import { LEDGER_VIEW, type LedgerView } from '../corrections/ledger';
import type { BoxScore, PlayerStatLine, TeamPlayerStats } from './player-stats-schema';

type Counts = Record<string, number | null>;

const KINDS = ['field', 'goalkeeping'] as const;

/**
 * Team totals that are the team's own count, not the sum of its players' lines: one game fewer, and the sets as MaxPreps
 * has them (a box score holds the sets each player was in, not the match's).
 */
const TEAM_COUNTS: ReadonlySet<string> = new Set(['gamesPlayed', 'setsPlayed']);

/** `from` less every count in `off`; null when `from` does not hold them all. */
function less(from: Counts, off: Readonly<Record<string, number>>): Counts | null {
  const out = { ...from };
  for (const [stat, n] of Object.entries(off)) {
    if (n === 0) continue;
    const left = (out[stat] ?? 0) - n;
    if (left < 0) return null;
    out[stat] = left;
  }
  return out;
}

/** The season line a box score's line belongs to: the one of its name, by its number when two share the name. */
function lineOf(players: readonly PlayerStatLine[], { name, jersey }: BoxScore['players'][number]): number {
  const named = players.flatMap((p, i) => (p.fullName === name ? [i] : []));
  const at = named.length > 1 ? named.filter((i) => players[i].jersey === jersey) : named;
  return at.length === 1 ? at[0] : -1;
}

/**
 * `team`'s season lines and totals less one game's box score, or null when they do not hold it: a player with no
 * season line, or a count smaller than the game's. All or nothing, so a total is never half corrected.
 *
 * A box score lists only the players with a stat, and a coach can enter who played beside it. So a player it does not
 * list loses a game only when their count is the team's own, which says they were in every contest; nothing MaxPreps
 * publishes says which of the others were in this one, and their games stay as it has them.
 */
function withoutBox(team: TeamPlayerStats, box: BoxScore): Pick<TeamPlayerStats, 'players' | 'totals'> | null {
  const players = [...team.players];
  const sums = { field: {} as Record<string, number>, goalkeeping: {} as Record<string, number> };
  for (const line of box.players) {
    const at = lineOf(players, line);
    if (at < 0) return null;
    const player = { ...players[at] };
    for (const kind of KINDS) {
      const counts = line[kind] as Record<string, number> | null;
      if (!counts) continue;
      const season = player[kind] as Counts | null;
      if (!season) return null;
      // A box score has no games-played column: being in it is the game.
      const left = less(season, typeof season.gamesPlayed === 'number' ? { ...counts, gamesPlayed: 1 } : counts);
      if (!left) return null;
      Object.assign(player, { [kind]: left });
      for (const [stat, n] of Object.entries(counts)) sums[kind][stat] = (sums[kind][stat] ?? 0) + n;
    }
    players[at] = player;
  }
  const totals = { ...team.totals };
  for (const kind of KINDS) {
    const was = team.totals[kind] as Counts;
    const off: Record<string, number> = Object.fromEntries(Object.entries(sums[kind]).filter(([stat]) => !TEAM_COUNTS.has(stat)));
    const contests = was.gamesPlayed;
    if (typeof contests === 'number') {
      off.gamesPlayed = 1;
      players.forEach((p, i) => {
        const line = p[kind] as Counts | null;
        if (p === team.players[i] && line?.gamesPlayed === contests) players[i] = { ...p, [kind]: { ...line, gamesPlayed: contests - 1 } };
      });
    }
    const left = less(was, off);
    if (!left) return null;
    Object.assign(totals, { [kind]: left });
  }
  return { players, totals };
}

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
      ? { ...out, ...withoutBox(out, box), games }
      : { ...out, games: [...games, { ...box, contestId: kept }] };
  }
  return out;
}
