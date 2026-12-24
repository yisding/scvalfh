/**
 * The working state the built-in steps share within one run: what the feeds and tables gave, the games as the view
 * stands, and the flags the later steps read. The injected official and si.com steps (contract.ts PipelineSteps) never
 * see it: they get the context and their step's input. ./stages.ts creates it and is the only writer of `games`.
 */

import type { Game, OfficialFixture } from '../../model/game';
import type { DivisionId, LeagueId, TeamId, TeamSlug } from '../../model/ids';
import type { CifssCrossCheck, DivisionHealth, DroppedContest, SbliveCrossCheck } from '../../model/run-report';
import type { ReportedRecord } from '../../model/standings';
import type { ScheduleRow } from '../sources/maxpreps/payload';
import type { OfficialStepResult, SecondaryStepResult } from './contract';

export interface DivisionRunInfo {
  meta: DivisionHealth['meta'];
  reportedTable: DivisionHealth['reportedTable'];
  reportedRows: number | null;
}

export interface TeamFeedInfo {
  slug: TeamSlug;
  teamId: TeamId;
  league: LeagueId;
  /** 'skipped' = not in the corpus / no data source; 'not-fetched' = its league is not in this run. */
  status: 'ok' | 'failed' | 'skipped' | 'not-fetched';
  /** Its games were carried from the previous snapshot. */
  carried: boolean;
}

export interface RunState {
  divisions: Map<DivisionId, DivisionRunInfo>;
  /** MaxPreps' reported rows, keyed on schoolId (cross-check only). */
  reported: Map<TeamId, ReportedRecord>;
  feeds: Map<TeamSlug, TeamFeedInfo>;
  /** Raw schedule rows of the feeds read this run, TBA rows split off, registry order. */
  rows: ScheduleRow[];
  /** One per TBA row split off a feed. */
  tbaDropped: DroppedContest[];
  /**
   * The games the run publishes so far: the view (PipelineContext.view) resolved through the last stage, assigned only
   * by ./stages.ts `publish`. The guards, the cifsshome.org cross-check, the standings and assembly read it.
   */
  games: Game[];
  unmatched: OfficialFixture[];
  /** The official step's flags and sets; its fixtures moved into `unmatched`, its decisions into the view and its rows into the claims. */
  official: Omit<OfficialStepResult, 'games' | 'unmatched' | 'fixtures' | 'readDivisions' | 'decisions'>;
  sbliveCrossCheck: SbliveCrossCheck | undefined;
  /** Step 11b's cifsshome.org report (undefined: none this run and none to carry). */
  cifssCrossCheck: CifssCrossCheck | undefined;
  /** The CCS calendar and the published brackets (steps/secondary-step.ts). */
  secondary: Omit<SecondaryStepResult, 'games'>;
  /** DivisionHealth.classification per division (a frozen league's is copied from the previous health). */
  classification: Map<DivisionId, DivisionHealth['classification']>;
}

export function emptyRunState(): RunState {
  return {
    divisions: new Map(),
    reported: new Map(),
    feeds: new Map(),
    rows: [],
    tbaDropped: [],
    games: [],
    unmatched: [],
    official: {
      degradedDivisions: new Set(),
      revisedUpstream: new Set(),
      carriedDivisions: new Set(),
    },
    sbliveCrossCheck: undefined,
    cifssCrossCheck: undefined,
    secondary: { bracketPublished: false },
    classification: new Map(),
  };
}
