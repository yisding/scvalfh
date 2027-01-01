/**
 * The order of an age group's standings (DESIGN §41.12): the NCVA's own lines, each finish and league score as given
 * (441.75 stays 441.75). Where any line carries a league point, the lines keep the file's order and each its place,
 * because that order is by points. Where none does (the 17 and 18 Championship), the NCVA's list follows the first
 * round's pools, so the lines are ordered by each team's finish in the last round it played. No points total and no
 * other tiebreak is recomputed.
 */

import type { NcvaRound, NcvaStanding } from './ncva-event-schema';

/**
 * How an age group's standings are ordered. `points`: the NCVA's order and places, by league points, as given.
 * `last-finish`: no line carries a league point, so by each team's finish in the last round it played, `round` being
 * the latest round any team finished in (null when no line has a finish), and `pointsFrom` the round the points start
 * with, in an age group that has still to play one (null in a Championship, which has none).
 */
export type StandingsOrder = { kind: 'points' } | { kind: 'last-finish'; round: NcvaRound | null; pointsFrom: NcvaRound | null };

/** Whether any of an age group's standings lines carries a league point: a non-zero total, or a round's score. */
export function standingsHavePoints(lines: readonly NcvaStanding[]): boolean {
  return lines.some((s) => (s.score !== null && s.score !== 0) || s.rounds.some((x) => x.score !== null));
}

/**
 * An age group's standings lines, best first (DESIGN §41.12).
 *
 * Where any line carries a league point, the NCVA orders and places the lines by points: they stay as given. Where none
 * does, every total is 0 and the NCVA lists the teams in the first round's pools' order (the 2026 17 and 18
 * Championship: Pool 1's seeds 1, 24 and 25, then Pool 2's 2, 23 and 26, ...), which ranks no one. Each finish, though,
 * is on one scale for the whole age group (the 18 Championship's last round places its four Championship brackets 1 to
 * 36 and its Challenger brackets 37 to 55), so the lines are ordered by each team's finish in the last round it has one
 * in; on a tie, the team whose finish is in the later round first, then by the round before, and so on. A line with no
 * finish goes last with no place. Lines still tied keep the file's order and share a place (1, 2, 2, 4).
 */
export function orderStandings(lines: readonly NcvaStanding[], rounds: readonly NcvaRound[]): { standings: NcvaStanding[]; order: StandingsOrder } {
  if (standingsHavePoints(lines)) return { standings: [...lines], order: { kind: 'points' } };
  const orderOf = new Map(rounds.map((r) => [r.id, r.order]));
  const finishes = (s: NcvaStanding) =>
    s.rounds
      .filter((x) => x.finish !== null)
      .map((x) => ({ order: orderOf.get(x.roundId) ?? 0, finish: x.finish! }))
      .sort((a, b) => b.order - a.order);
  const keyed = lines.map((line, i) => ({ line, i, k: finishes(line) }));
  const compare = (a: (typeof keyed)[number], b: (typeof keyed)[number]): number => {
    for (let j = 0; ; j++) {
      const x = a.k[j];
      const y = b.k[j];
      if (!x || !y) return x ? -1 : y ? 1 : 0;
      if (x.finish !== y.finish) return x.finish - y.finish;
      if (x.order !== y.order) return y.order - x.order;
    }
  };
  const sorted = [...keyed].sort((a, b) => compare(a, b) || a.i - b.i);
  const standings: NcvaStanding[] = [];
  sorted.forEach((x, n) => {
    const prev = sorted[n - 1];
    const place = x.k.length === 0 ? null : prev && compare(prev, x) === 0 ? standings[n - 1].place : n + 1;
    standings.push({ ...x.line, place });
  });
  const latest = Math.max(-Infinity, ...keyed.flatMap((x) => x.k.map((f) => f.order)));
  return {
    standings,
    order: { kind: 'last-finish', round: rounds.find((r) => r.order === latest) ?? null, pointsFrom: rounds.find((r) => r.standingsRound) ?? null },
  };
}
