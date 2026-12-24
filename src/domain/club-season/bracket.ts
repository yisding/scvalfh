/**
 * A bracket, drawn from the matches' tracking labels (DATA-SOURCES §1.18). A match whose seat comes from another match
 * of the same bracket ("…B1M1*W") sits one column to the right of it, so the columns are the bracket's rounds as
 * played. A seat filled from a pool, an earlier round or another bracket is an entry, and says where from.
 */

import { byStart } from './league-index';
import type { LeagueIndex } from './league-index';
import type { NcvaMatch, NcvaPool, NcvaRound } from './ncva-event-schema';
import { readSeatSource } from './pool-table';

/**
 * A bracket match's number within its bracket ('…B1M5' → 5), or null for a one-match bracket labelled as the bracket.
 */
export function matchNumber(match: Pick<NcvaMatch, 'label'>, pool: Pick<NcvaPool, 'label'>): number | null {
  if (!match.label.startsWith(pool.label)) return null;
  const m = /^M(\d+)$/.exec(match.label.slice(pool.label.length));
  return m ? Number(m[1]) : null;
}

/**
 * A bracket's matches in columns, as drawn from the tracking labels: a match one of whose seats is the winner or loser
 * of another match OF THIS BRACKET sits one column right of the latest such match; every other match (both seats from
 * pools, earlier rounds or other brackets, a bye's seed waiting a column) is in the first. Within a column, by start,
 * then label. A bracket with no match gives [].
 */
export function bracketColumns(matches: readonly NcvaMatch[]): NcvaMatch[][] {
  const byLabel = new Map(matches.map((m) => [m.label, m]));
  const depth = new Map<number, number>();
  const visiting = new Set<number>();
  const depthOf = (m: NcvaMatch): number => {
    const known = depth.get(m.id);
    if (known !== undefined) return known;
    if (visiting.has(m.id)) return 1; // a cycle in the labels (none in any file): draw the match first, never loop
    visiting.add(m.id);
    let d = 1;
    for (const seat of [m.one, m.two]) {
      if (seat.from === null) continue;
      const src = readSeatSource(seat.from);
      const feeder = src.kind === 'match' ? byLabel.get(src.label) : undefined;
      if (feeder && feeder.id !== m.id) d = Math.max(d, depthOf(feeder) + 1);
    }
    visiting.delete(m.id);
    depth.set(m.id, d);
    return d;
  };
  const columns: NcvaMatch[][] = [];
  for (const m of matches) {
    const d = depthOf(m);
    (columns[d - 1] ??= []).push(m);
  }
  return columns.filter((c) => c !== undefined).map((c) => c.sort(byStart));
}

/**
 * The round a tracking label belongs to: its pool's or match's, or, for a label that names nothing in the file, the
 * round whose labels it starts like ('16R1G…': the 16s' round abbreviated R1). Undefined when none can be told.
 */
export function sourceRound(league: LeagueIndex, label: string): NcvaRound | undefined {
  const pool = league.poolByLabel.get(label) ?? league.pool.get(league.matchByLabel.get(label)?.poolId ?? -1);
  if (pool) return league.round.get(league.group.get(pool.groupId)!.roundId);
  for (const r of league.file.rounds) {
    const ag = league.ageGroup.get(r.ageGroupId);
    if (ag && r.abbreviation !== '' && label.startsWith(`${ag.abbreviation}${r.abbreviation}G`)) return r;
  }
  return undefined;
}

/**
 * The shape of every tracking label of a file ('16R1G1P1M1', '13R1G3X1M1', '1817R4G1BA', '1817R4G1F1A'): an age group,
 * a round, a group, then the pool's or bracket's own letters and digits. For a scan of text
 * (scripts/checks/assert-vinext-prerender.ts scans the Worker bundle), not preceded by a digit;
 * tests/data/ncva-club-season-data.test.ts holds every label of every committed file to it.
 */
export const LABEL_SHAPE = /(?<![0-9])[0-9]{2,4}R[0-9]+G[0-9]+[A-Z][A-Z0-9]*/g;
