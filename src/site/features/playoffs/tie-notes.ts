/**
 * The footnotes under a table that draws level teams level: one sentence per tied group.
 */

import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';

/** The per-tied-group footnote. `tiebreak.note` already cites the by-law, so it renders verbatim. */
export function sharedGroupNotes(rows: ReadonlyArray<{ team: Team; standing: Standing }>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    if (!row.standing.tiebreak.shared) continue;
    const key = [row.standing.teamId, ...row.standing.tiebreak.tiedWith].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`${row.team.name}: ${row.standing.tiebreak.note}`);
  }
  return out;
}
