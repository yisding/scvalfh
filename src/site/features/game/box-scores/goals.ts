/**
 * A side's box score in a sport that counts goals (`Sport.stats.model` 'goals'): scoring and goalkeeping. Points (2 per
 * goal, 1 per assist) and game-winning goals are left out: in one game they repeat the goals beside them.
 */

import { plural } from '../../../../core/words';
import type { BoxScoreLine, FieldStatKey, GoalieStatKey } from '../../../../domain/players/player-stats-schema';
import type { StatColumn, StatRow, StatTable } from '../../../shared/players/stat-table';
import type { Entries } from './entries';

/** The field stats a box score can show, in column order. */
export const FIELD_COLUMNS: Array<StatColumn & { key: FieldStatKey }> = [
  { key: 'goals', label: 'G', title: 'Goals' },
  { key: 'assists', label: 'A', title: 'Assists' },
  { key: 'shots', label: 'Sh', title: 'Shots' },
  { key: 'shotsOnGoal', label: 'SOG', title: 'Shots on goal' },
  { key: 'steals', label: 'Stl', title: 'Steals' },
];

/** The goalkeeping stats a box score can show, in column order. */
export const GOALIE_COLUMNS: Array<StatColumn & { key: GoalieStatKey }> = [
  { key: 'saves', label: 'Sv', title: 'Saves' },
  { key: 'goalsAgainst', label: 'GA', title: 'Goals against' },
  { key: 'opponentShotsOnGoal', label: 'SA', title: 'Shots on goal against' },
  { key: 'minutes', label: 'Min', title: 'Minutes' },
];

/** The side's scoring: only the players with a tracked stat above zero, most goals first. */
export function scoringTable(box: Entries): StatTable | null {
  const tracked = new Set<string>(box.tracked.field);
  const columns = FIELD_COLUMNS.filter((c) => tracked.has(c.key));
  if (!columns.length) return null;
  const rows: StatRow[] = box.players
    .map((p, i) => ({ p, i, values: columns.map((c) => p.field?.[c.key] ?? null) }))
    .filter(({ values }) => values.some((v) => v !== null && v > 0))
    .sort((a, b) => {
      // Most goals, then assists, then the rest of the columns in order; MaxPreps' order breaks ties.
      for (let c = 0; c < columns.length; c += 1) {
        const d = (b.values[c] ?? 0) - (a.values[c] ?? 0);
        if (d !== 0) return d;
      }
      return a.i - b.i;
    })
    .map(({ p, i, values }) => ({ key: `${i}`, name: p.name, jersey: p.jersey, values, noted: p.noted.field }));
  return rows.length ? { columns, rows } : null;
}

/** Longest in goal first: minutes, then saves, then goals against (the team page's byTimeInGoal). */
function byTimeInGoal(a: BoxScoreLine, b: BoxScoreLine): number {
  const n = (p: BoxScoreLine, k: GoalieStatKey) => p.goalkeeping?.[k] ?? -1;
  return n(b, 'minutes') - n(a, 'minutes') || n(b, 'saves') - n(a, 'saves') || n(b, 'goalsAgainst') - n(a, 'goalsAgainst');
}

/**
 * Every player in MaxPreps' goalkeeping table with a number: coaches list field players there too, with a save each.
 */
export function goalieTable(box: Entries): StatTable | null {
  const tracked = new Set<string>(box.tracked.goalkeeping);
  const columns = GOALIE_COLUMNS.filter((c) => tracked.has(c.key));
  if (!columns.length) return null;
  const rows: StatRow[] = box.players
    .map((p, i) => ({ p, i, values: columns.map((c) => p.goalkeeping?.[c.key] ?? null) }))
    .filter(({ values }) => values.some((v) => v !== null))
    .sort((a, b) => byTimeInGoal(a.p, b.p) || a.i - b.i)
    .map(({ p, i, values }) => ({ key: `${i}`, name: p.name, jersey: p.jersey, values, noted: p.noted.goalkeeping }));
  return rows.length ? { columns, rows } : null;
}

/** The note under a side whose entered goals are not its score, or null. */
export function goalsNote(box: Entries, score: number | null): string | null {
  if (score === null) return null;
  const credited = box.players.reduce((n, p) => n + (p.field?.goals ?? 0), 0);
  if (credited === score) return null;
  const goals = score === 1 ? 'the goal' : `the ${score} goals`;
  if (credited === 0) return `No scorer is entered for ${goals}.`;
  if (credited < score) return `Scorers are entered for ${credited} of ${goals}.`;
  return `The entries credit ${plural(credited, 'goal')}, more than the ${score} on the scoreboard.`;
}
