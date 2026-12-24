/**
 * One read of every registry team, for the scripts that keep a file of one row a team (fetch-rosters, fetch-player-stats):
 * which teams are read, what a team that could not be read keeps, and how the run is reported league by league.
 *
 * Every line printed here, and its place among the others, is part of the scripts' contract with the scheduled jobs.
 */

import { TEAMS } from '../../src/catalog/teams/teams';
import { formatLeagueSummary, inScope, runExitCode, summarizeByLeague, type PreviousRows } from '../../src/ingest/team-files/team-scope';
import type { LeagueId } from '../../src/model/ids';
import type { Team } from '../../src/model/team';

interface TeamRow {
  slug: string;
  status: string;
  error: string | null;
}

/** What a run holds of the file it updates. */
export interface SweepScope<Row> {
  /** The leagues of the run; null for all. */
  leagues: readonly LeagueId[] | null;
  previous: Pick<PreviousRows<Row, unknown>, 'rows' | 'dropped'> | null;
  /** The teams whose previous row did not validate: nothing of theirs is carried (droppedTeams). */
  dropped: ReadonlySet<string>;
}

/** How a script makes a team's row; `Base` is what every row of the team holds, whatever the run finds. */
export interface TeamReader<Row, Base> {
  base: (team: Team) => Base;
  /** A team no run has covered yet. */
  pending: (team: Team) => Row;
  /** The team's row as its source gives it; throws when it cannot be read. */
  read: (team: Team, base: Base) => Promise<Row>;
  /** A team that could not be read and has nothing to carry. */
  failed: (base: Base, error: string) => Row;
}

/**
 * Every registry team's row, in registry order. A team outside the run keeps its previous row as it was. One that fails
 * costs no other team: it keeps any row that was once read, an empty one included ("the source lists nobody" stays that,
 * and is not "could not be read"), under this run's `base` and as `carried-forward`.
 */
export function sweepTeams<Row extends TeamRow, Base extends Partial<Row>>(scope: SweepScope<Row>, reader: TeamReader<Row, Base>): Promise<Row[]> {
  return Promise.all(
    TEAMS.map(async (team) => {
      const prior = scope.previous?.rows.get(team.slug);
      if (!inScope(team, scope.leagues)) return prior ?? reader.pending(team);
      const base = reader.base(team);
      try {
        return await reader.read(team, base);
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        const lost = scope.dropped.has(team.slug) ? ' (its previous row was dropped: nothing to carry forward)' : '';
        console.warn(`WARN ${team.slug}: ${error}${lost}`);
        if (prior && prior.status !== 'error' && prior.status !== 'pending') return { ...prior, ...base, status: 'carried-forward', error };
        return reader.failed(base, error);
      }
    }),
  );
}

export interface SweepOutcome {
  /** "2 team(s) failed this run", for the end of the script's counts line. */
  failures: string;
  /** 1 when a covered team failed, or a team outside the run lost its previous row (runExitCode). */
  exitCode: 0 | 1;
}

/** Prints one line a league, and says how the run went. */
export function reportLeagues<Row extends TeamRow>(rows: readonly Row[], scope: SweepScope<Row>): SweepOutcome {
  const byLeague = summarizeByLeague(rows, scope.leagues, scope.dropped);
  console.log('');
  for (const league of byLeague) console.log(formatLeagueSummary(league));
  const failed = byLeague.reduce((n, l) => n + l.failed, 0);
  const lost = byLeague.reduce((n, l) => n + l.dropped.length, 0);
  return {
    failures: `${failed} team(s) failed this run` + (lost ? ` · ${lost} team(s) outside it now pending: previous row dropped` : ''),
    exitCode: runExitCode(byLeague, scope.previous?.dropped ?? []),
  };
}
