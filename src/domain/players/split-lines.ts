/**
 * One stat line for one player. MaxPreps can hold two records of a player (a new number, a second career page), each
 * with its own part of the season, and the roster says they are one: its row holds both athlete ids
 * (src/domain/players/roster-row.ts). Their season lines are added up, and so are their lines in a box score, each of
 * which has the kept record's name and number, whichever record the coach entered the game under: a line is matched to
 * its season line by those.
 *
 * A player is in a game once: games played is the sum less one for each box score that lists more than one of the
 * records. (The parser, which has no box scores, takes the larger of two records of one career instead:
 * src/ingest/sources/maxpreps/player-stats-records.ts mergeDuplicateRecords.) The team's totals already count both.
 * Applied by src/store/players/player-stats.ts, where the roster is known. Pure. Held by
 * tests/domain/players/split-lines.test.ts.
 */

import type { BoxScore, BoxScoreLine, PlayerStatLine, TeamPlayerStats } from './player-stats-schema';
import type { MergedPlayer } from './roster-row';
import { KINDS, lineOf, type Counts } from './season-lines';

/** The counts added up, a stat null only where every one is; null when there are none. */
function sum(all: ReadonlyArray<object | null>): Counts | null {
  const some = all.filter((counts): counts is Counts => counts !== null);
  if (some.length === 0) return null;
  const out: Counts = {};
  for (const counts of some) {
    for (const [stat, n] of Object.entries(counts)) out[stat] = n === null ? (out[stat] ?? null) : (out[stat] ?? 0) + n;
  }
  return out;
}

/** `team` with one line for each player whose lines `rowOf` gives the same roster row. The same object when none share one. */
export function withoutSplitLines(
  team: TeamPlayerStats,
  rowOf: (athleteId: string) => Pick<MergedPlayer, 'key' | 'athleteId'> | undefined,
): TeamPlayerStats {
  const byRow = new Map<string, number[]>();
  /** Each split line's place among the season's → the place of the line kept for its player. */
  const keptFor = new Map<number, number>();
  team.players.forEach((p, i) => {
    const row = p.athleteId === null ? undefined : rowOf(p.athleteId);
    if (row) byRow.set(row.key, [...(byRow.get(row.key) ?? []), i]);
  });
  for (const lines of byRow.values()) {
    if (lines.length < 2) continue;
    // The player is the record the roster row is read from.
    const kept = lines.find((i) => rowOf(team.players[i].athleteId!)!.athleteId === team.players[i].athleteId) ?? lines[0];
    for (const i of lines) keptFor.set(i, kept);
  }
  if (keptFor.size === 0) return team;

  /** How many of a kept line's box-score lines are a second one in the same game. */
  const again = new Map<number, number>();
  const games = team.games?.map((box): BoxScore => {
    const players: BoxScoreLine[] = [];
    const first = new Map<number, number>();
    for (const line of box.players) {
      const kept = keptFor.get(lineOf(team.players, line));
      if (kept === undefined) {
        players.push(line);
        continue;
      }
      const { fullName: name, jersey } = team.players[kept];
      const at = first.get(kept);
      if (at === undefined) {
        first.set(kept, players.length);
        players.push({ ...line, name, jersey });
        continue;
      }
      const other = players[at];
      players[at] = { name, jersey, field: sum([other.field, line.field]), goalkeeping: sum([other.goalkeeping, line.goalkeeping]) } as BoxScoreLine;
      again.set(kept, (again.get(kept) ?? 0) + 1);
    }
    return first.size === 0 ? box : { ...box, players };
  });

  const players = team.players.flatMap((p, i): PlayerStatLine[] => {
    const kept = keptFor.get(i);
    if (kept === undefined) return [p];
    if (kept !== i) return [];
    const lines = team.players.filter((_, at) => keptFor.get(at) === i);
    const line = { ...p };
    for (const kind of KINDS) {
      const counts = sum(lines.map((l) => l[kind]));
      if (counts && typeof counts.gamesPlayed === 'number') counts.gamesPlayed -= again.get(i) ?? 0;
      Object.assign(line, { [kind]: counts });
    }
    return [line];
  });
  return { ...team, players, ...(games ? { games } : {}) };
}
