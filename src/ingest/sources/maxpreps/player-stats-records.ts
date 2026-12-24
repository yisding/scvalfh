/**
 * One line per player from the records a stats sheet lists, and that line's counts against the team's own totals.
 * MaxPreps can hold two athlete records under one career; each is read as its own record first and only then merged.
 */

import type { FieldStatKey, FieldStats, GoalieStatKey, GoalieStats } from '../../../domain/players/player-stats-schema';
import { APPEARANCES_KEY, BASKETBALL } from './player-stats-columns';

export interface StatsSheetPlayer {
  /** The `?careerid=` key from the Name cell's link: the join to the roster. */
  careerId: string | null;
  careerUrl: string | null;
  /** As the stats sheet prints it: "K. Tsiagkas". */
  shortName: string;
  jersey: string | null;
  /** Null when the player is in no Field Stats subgroup. */
  field: FieldStats | null;
  /** Null when the player is in no Goaltending Stats subgroup. */
  goalkeeping: GoalieStats | null;
}

/**
 * One line per player from the records the tables listed, in first-seen order. MaxPreps can hold
 * two athlete records under one career (Huntington Beach's Valentina D'Angelo, 2026-10-01: a second
 * record created mid-season, 24 games played on one and 2 on the other), and its team totals count
 * both, so the records' counts are ADDED. Games played is the exception: the two records' games can
 * overlap (Huntington Beach had played 25 games, and 24 + 2 is 26), so it is the larger of the two,
 * which never exceeds the games the player really played. Each merge is named in `warnings`.
 */
export function mergeDuplicateRecords(
  records: ReadonlyArray<readonly [string, StatsSheetPlayer]>,
  warnings: string[],
): StatsSheetPlayer[] {
  const merged = new Map<string, StatsSheetPlayer>();
  const count = new Map<string, number>();
  for (const [key, record] of records) {
    count.set(key, (count.get(key) ?? 0) + 1);
    const into = merged.get(key);
    if (!into) {
      merged.set(key, { ...record, field: record.field && { ...record.field }, goalkeeping: record.goalkeeping && { ...record.goalkeeping } });
      continue;
    }
    into.field = mergeLines(into.field, record.field);
    into.goalkeeping = mergeLines(into.goalkeeping, record.goalkeeping);
  }
  for (const [key, n] of count) {
    if (n > 1) {
      warnings.push(`${merged.get(key)!.shortName}: MaxPreps lists ${n} records for one player; their counts are added, games played is the larger`);
    }
  }
  return [...merged.values()];
}

function mergeLines<T extends Record<string, number | null>>(a: T | null, b: T | null): T | null {
  if (!a) return b && { ...b };
  if (!b) return a;
  const out = { ...a } as Record<string, number | null>;
  for (const [stat, value] of Object.entries(b)) {
    const was = out[stat] ?? null;
    if (value === null) continue;
    out[stat] = was === null ? value : stat === APPEARANCES_KEY ? Math.max(was, value) : was + value;
  }
  return out as T;
}

/** Counts that add up across players; games, minutes and overtime minutes do not, so are not compared. */
const ADDITIVE_FIELD = new Set<FieldStatKey>([
  'goals', 'assists', 'points', 'shots', 'shotsOnGoal', 'gameWinningGoals', 'steals',
  // basketball's counts
  'fieldGoalsMade', 'fieldGoalAttempts', 'threePointsMade', 'threePointAttempts', 'freeThrowsMade',
  'freeThrowAttempts', 'offensiveRebounds', 'defensiveRebounds', 'rebounds', 'blocks', 'turnovers', 'personalFouls',
]);

const ADDITIVE_GOALIE = new Set<GoalieStatKey>([
  'opponentShotsOnGoal', 'saves', 'goalsAgainst', 'shutouts', 'wins', 'losses', 'ties',
]);

/**
 * Hold the tracked stats to the rows. A stat is tracked when the team's total is above zero, but
 * MaxPreps sometimes serves a total with no player holding any of it (Hollister's minutes: team 60,
 * every player 0). Those per-player zeros are not real zeros, so the stat is dropped for the team
 * (untracked, null for everyone) with a warning, rather than shown as 0 for every player. And when
 * the rows add up to MORE than the team total for a count, the figures are MaxPreps' own and are
 * kept as published, but the disagreement is recorded in `warnings`.
 *
 * Generic over the rows so scripts can apply the same rule to an already-built file.
 */
export function reconcileTotals<
  T extends {
    tracked: { field: FieldStatKey[]; goalkeeping: GoalieStatKey[] };
    totals: {
      field: Partial<Record<FieldStatKey, number>>;
      goalkeeping: Partial<Record<GoalieStatKey, number>>;
    };
    players: Array<{
      field: Record<string, number | null> | null;
      goalkeeping: Record<string, number | null> | null;
    }>;
    warnings: string[];
  },
>(page: T): T {
  const warnings = [...page.warnings];
  const kinds = [
    { kind: 'field', additive: ADDITIVE_FIELD as ReadonlySet<string>, label: BASKETBALL ? 'player' : 'field' },
    { kind: 'goalkeeping', additive: ADDITIVE_GOALIE as ReadonlySet<string>, label: 'goalkeeping' },
  ] as const;
  const tracked = { field: [...page.tracked.field], goalkeeping: [...page.tracked.goalkeeping] };
  const totals = { field: { ...page.totals.field }, goalkeeping: { ...page.totals.goalkeeping } };
  const players = page.players.map((p) => ({
    ...p,
    field: p.field ? { ...p.field } : null,
    goalkeeping: p.goalkeeping ? { ...p.goalkeeping } : null,
  }));

  for (const { kind, additive, label } of kinds) {
    const keys = tracked[kind] as string[];
    const sums = totals[kind] as Record<string, number>;
    for (const key of [...keys]) {
      const cells = players
        .map((p) => p[kind]?.[key])
        .filter((v): v is number => typeof v === 'number');
      const total = sums[key];
      const sum = cells.reduce((a, b) => a + b, 0);
      if (!cells.some((v) => v > 0)) {
        keys.splice(keys.indexOf(key), 1);
        delete sums[key];
        for (const p of players) if (p[kind]) p[kind]![key] = null;
        warnings.push(
          `${label} ${key}: team total is ${total} but no player has any; not shown rather than as zeros`,
        );
      } else if (additive.has(key) && sum > total) {
        warnings.push(
          `${label} ${key}: players add up to ${sum}, above MaxPreps' team total of ${total}; both as published`,
        );
      }
    }
  }
  return { ...page, tracked, totals, players, warnings };
}
