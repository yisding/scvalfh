/**
 * The contests MaxPreps lists that are left out of the season by name: a ghost team's (config
 * `dataQuality.ghostTeamIds`) and those the corrections ledger rejects. Each is recorded with its reason, and a
 * rejected id MaxPreps no longer lists is given back as unused. Held by tests/ingest/claims/exclusions.test.ts.
 */

import type { DataQualityConfig } from '../../catalog/leagues/config/shape';
import type { Game } from '../../model/game';
import type { ContestId } from '../../model/ids';
import type { DroppedContest } from '../../model/run-report';

export function droppedRow(
  game: Game,
  reason: DroppedContest['reason'],
  note: string,
): DroppedContest {
  return {
    contestId: game.contestId,
    reason,
    note,
    dateKey: game.dateKey,
    teams: [game.home.name, game.away.name],
  };
}

/** What `applyExclusions` drops: the ghost teams' contests and the ledger's rejected and duplicate rows. */
export interface Exclusions {
  ghostTeamIds: DataQualityConfig['ghostTeamIds'];
  rejected: Readonly<Record<ContestId, string>>;
}

/**
 * Drop every contest with a side in `ex.ghostTeamIds` ('ghost-team') and every contest in `ex.rejected`
 * ('excluded-by-config': the ledger's rows that are no game, and its fixtures' duplicate rows,
 * src/domain/corrections/ledger.ts LEDGER_VIEW.rejected); a contest that is both is recorded once, as 'ghost-team'.
 * DATA-SOURCES §5.4 names them and says why.
 * `unused` lists the rejected ids that no longer appear among `games`, in the ledger's order; the caller logs
 * each once as `exclusion no longer needed: <id>`. Order is kept.
 */
export function applyExclusions(
  games: readonly Game[],
  ex: Exclusions,
): { games: Game[]; dropped: DroppedContest[]; unused: ContestId[] } {
  const ghosts = new Map(Object.entries(ex.ghostTeamIds));
  const excluded = new Map(Object.entries(ex.rejected));
  const kept: Game[] = [];
  const dropped: DroppedContest[] = [];
  const seen = new Set<ContestId>();
  for (const game of games) {
    seen.add(game.contestId);
    const ghostId = [game.home.teamId, game.away.teamId].find(
      (id): id is string => id !== null && ghosts.has(id),
    );
    if (ghostId !== undefined) {
      dropped.push(droppedRow(game, 'ghost-team', ghosts.get(ghostId) as string));
      continue;
    }
    const why = excluded.get(game.contestId);
    if (why !== undefined) {
      dropped.push(droppedRow(game, 'excluded-by-config', why));
      continue;
    }
    kept.push(game);
  }
  const unused = [...excluded.keys()].filter((id) => !seen.has(id));
  return { games: kept, dropped, unused };
}
