import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import type { StandingsRowData } from './standings-table/types';

/** A table's rows: each standing with its team, in the order src/domain/standings/engine.ts ranked them. */
export function standingsRows(standings: readonly Standing[], teams: readonly Team[]): StandingsRowData[] {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  return standings.flatMap((standing) => {
    const team = teamById.get(standing.teamId);
    return team ? [{ standing, team }] : [];
  });
}
