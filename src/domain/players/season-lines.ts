/**
 * A box score against its team's season: which season line each of its lines belongs to, and the season without it. What
 * duplicate-games.ts, box-score-fixes.ts and stat-rates.ts work with. Pure, and with no import but types, since
 * stat-rates.ts is read by what draws the pages.
 */

import type { BoxScore, PlayerStatLine, TeamPlayerStats } from './player-stats-schema';

/** A line's counts, or a team's totals, by stat; null for a stat not tracked. */
export type Counts = Record<string, number | null>;

/** The two parts of a stat line. */
export const KINDS = ['field', 'goalkeeping'] as const;

/**
 * Team totals that are the team's own count, not the sum of its players' lines: one game fewer, and the sets as MaxPreps
 * has them (a box score holds the sets each player was in, not the match's).
 */
export const TEAM_COUNTS: ReadonlySet<string> = new Set(['gamesPlayed', 'setsPlayed']);

/** `from` less every count in `off`; null when `from` does not hold them all. */
export function less(from: Counts, off: Readonly<Record<string, number>>): Counts | null {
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
export function lineOf(players: readonly PlayerStatLine[], { name, jersey }: BoxScore['players'][number]): number {
  const named = players.flatMap((p, i) => (p.fullName === name ? [i] : []));
  const at = named.length > 1 ? named.filter((i) => players[i].jersey === jersey) : named;
  return at.length === 1 ? at[0] : -1;
}

/**
 * `team`'s season lines and totals less one game's box score, or null when they do not hold it: a player with no
 * season line, or a count smaller than the game's. All or nothing, so a total is never half corrected.
 *
 * `contest` 'uncounted' also takes the contest itself off the games played: it is no game of its own. A box score lists
 * only the players with a stat, and a coach can enter who played beside it. So a player it does not list loses a game
 * only when their count is the team's own, which says they were in every contest; nothing MaxPreps publishes says which
 * of the others were in this one, and their games stay as it has them. 'played' leaves every games played alone: the
 * game was played, and only its stats are another's.
 */
export function withoutBox(
  team: TeamPlayerStats,
  box: Pick<BoxScore, 'players'>,
  contest: 'uncounted' | 'played',
): Pick<TeamPlayerStats, 'players' | 'totals'> | null {
  const uncounted = contest === 'uncounted';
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
      const left = less(season, uncounted && typeof season.gamesPlayed === 'number' ? { ...counts, gamesPlayed: 1 } : counts);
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
    if (uncounted && typeof contests === 'number') {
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
