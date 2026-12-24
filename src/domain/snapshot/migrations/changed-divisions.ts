/**
 * The standings rows of the divisions an upgrade changed, recounted by the engine with MaxPreps' reported rows carried
 * over; every other division's rows stay byte for byte as written. In config order. ./reclassify.ts and
 * ./recorded-results.ts change games, and this is how both bring the tables after them.
 */

import { LEAGUES } from '../../../catalog/leagues/leagues';
import type { Game } from '../../../model/game';
import type { DivisionId, TeamId } from '../../../model/ids';
import type { Snapshot } from '../../../model/snapshot';
import type { ReportedRecord, Standing } from '../../../model/standings';
import { assertFullTable, computeStandings } from '../../standings/engine';

export function standingsWithRecounted(v2: Snapshot, games: readonly Game[], changed: ReadonlySet<DivisionId>): Standing[] {
  const reported = new Map<TeamId, ReportedRecord>();
  for (const row of v2.standings) if (row.reported) reported.set(row.teamId, row.reported);
  const recomputed = computeStandings(games, { reported });
  const standings: Standing[] = [];
  for (const league of LEAGUES) {
    for (const d of league.divisions) {
      standings.push(...(changed.has(d.id) ? recomputed : v2.standings).filter((r) => r.division === d.id));
    }
  }
  assertFullTable(standings);
  return standings;
}
