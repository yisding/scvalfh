/**
 * The pipeline contract: resource keys and their corpus paths (`resourcePath`), transports, run arguments, the run
 * context, the step signatures every pipeline module codes against, and three error classes. No I/O.
 */

import type { Game, OfficialFixture } from '../../model/game';
import type { CcsDivisionName, ContestId, DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { CcsCalendarEvent, TournamentBracket } from '../../model/postseason';
import type { DroppedContest, LeagueRunState, SbliveCrossCheck, SourceStatus } from '../../model/run-report';
import type { SeasonWindow } from '../../model/season';
import type { Snapshot } from '../../model/snapshot';
import type { EditorView } from '../claims/editor';
import type { SbliveStageDecisions } from '../claims/sources/sblive-claims';
import type { ClaimStore } from '../claims/store';
import type { ClaimsFile, StageTrace } from '../claims/types';
import type { OfficialDecision } from '../official/match';
import type { CifssSectionKey } from '../../catalog/sports/shape';
import type { RawResponse } from '../sources/http';
import type { SbliveGame } from '../sources/sblive/games';

/** Which budget a request counts against. */
export type RequestHost = 'maxpreps' | 'sblive' | 'official' | 'other';

/** One upstream resource. `resourcePath(key)` is its manifest key and its corpus file stem. */
export type ResourceKey =
  | { kind: 'maxpreps-bootstrap' }
  | { kind: 'maxpreps-league-meta'; division: DivisionId }
  | { kind: 'maxpreps-standings'; division: DivisionId }
  | { kind: 'maxpreps-schedule'; team: TeamSlug }
  | { kind: 'scval-pdf-text'; division: DivisionId }      // pdftotext output of the SCVAL grid PDF
  | { kind: 'scval-standings-index' }
  | { kind: 'official-revision'; division: DivisionId }   // body = lowercase hex sha256 of the upstream document bytes
  /** A bundled BVAL division's live schedule document as plain text (read only when its revision check sees a new document). */
  | { kind: 'official-text'; division: DivisionId }
  | { kind: 'official-changes'; league: LeagueId }        // body = lowercase hex sha256 of the officialChanges cell text
  | { kind: 'sblive-scores'; date: string }               // YYYY-MM-DD
  | { kind: 'sblive-team-games'; team: TeamSlug }
  /** One si.com league's scoreboard (`LEAGUES[].sblive.leagueSlugs`), read for a day the statewide page cut short. */
  | { kind: 'sblive-league-scores'; league: string; date: string } // date YYYY-MM-DD
  | { kind: 'vnn-ics'; team: TeamSlug }
  | { kind: 'ccs-ical' }
  | { kind: 'ccs-bracket' }
  /** One division's page of a MaxPreps tournament (the CIF State championships): `url` is a game feed's `bracket.url`, or the division list's link. */
  | { kind: 'tournament-bracket'; bracketId: string; url: string }
  /** A MaxPreps tournament's list of divisions (its select page): how every CIF State division is found from one. */
  | { kind: 'tournament-divisions'; tournamentId: string; sportSeasonId: string }
  /** One page of a Section's cifsshome.org listing, season start through `through` (YYYY-MM-DD). */
  | { kind: 'cifss-scores'; section: CifssSectionKey; page: number; through: string }
  /** One tab of the San Diego Section's bracket sheet, as CSV (a division id of data/field-hockey/sds-brackets-2026.json). */
  | { kind: 'sds-bracket-sheet'; division: string }
  /**
   * One level's schedule page on the league's TeamSideline site (src/catalog/sports/shape.ts TeamsidelineSportSeason.pages):
   * the primary source of a build MaxPreps does not carry.
   */
  | { kind: 'teamsideline-schedule'; level: 'main' | 'second' };

/**
 * 'maxpreps/bootstrap', 'maxpreps/league-meta/<division>', 'maxpreps/standings/<division>',
 * 'maxpreps/schedule/<slug>', 'scval/pdf-text/<division>', 'scval/standings-index',
 * 'official/revision/<division>', 'official/text/<division>', 'official/changes/<league>', 'sblive/scores/<date>', 'sblive/team-games/<slug>',
 * 'sblive/league-scores/<league slug>/<date>',
 * 'vnn/<slug>', 'ccs/ical', 'ccs/bracket', 'maxpreps/tournament/<bracket id>',
 * 'maxpreps/tournament-divisions/<tournament id>', 'cifss/<section>/<page>', 'sds/bracket-sheet/<division>',
 * 'teamsideline/schedule/<level>'
 */
export function resourcePath(key: ResourceKey): string {
  switch (key.kind) {
    case 'maxpreps-bootstrap':
      return 'maxpreps/bootstrap';
    case 'maxpreps-league-meta':
      return `maxpreps/league-meta/${key.division}`;
    case 'maxpreps-standings':
      return `maxpreps/standings/${key.division}`;
    case 'maxpreps-schedule':
      return `maxpreps/schedule/${key.team}`;
    case 'scval-pdf-text':
      return `scval/pdf-text/${key.division}`;
    case 'scval-standings-index':
      return 'scval/standings-index';
    case 'official-revision':
      return `official/revision/${key.division}`;
    case 'official-text':
      return `official/text/${key.division}`;
    case 'official-changes':
      return `official/changes/${key.league}`;
    case 'sblive-scores':
      return `sblive/scores/${key.date}`;
    case 'sblive-team-games':
      return `sblive/team-games/${key.team}`;
    case 'sblive-league-scores':
      return `sblive/league-scores/${key.league}/${key.date}`;
    case 'vnn-ics':
      return `vnn/${key.team}`;
    case 'ccs-ical':
      return 'ccs/ical';
    case 'ccs-bracket':
      return 'ccs/bracket';
    case 'tournament-bracket':
      return `maxpreps/tournament/${key.bracketId}`;
    case 'tournament-divisions':
      return `maxpreps/tournament-divisions/${key.tournamentId}`;
    case 'cifss-scores':
      return `cifss/${key.section}/${key.page}`;
    case 'sds-bracket-sheet':
      return `sds/bracket-sheet/${key.division}`;
    case 'teamsideline-schedule':
      return `teamsideline/schedule/${key.level}`;
  }
}

export interface Transport {
  readonly mode: 'live' | 'fixture' | 'recording';
  /** Throws FixtureMissing (fixture mode: not in the corpus) or TransportError (network/HTTP). Never returns a 4xx/5xx silently. */
  get(key: ResourceKey): Promise<RawResponse>;
}

/** The corpus has no file for this resource: the step records status 'skipped', error 'not in corpus'. Never an abort. */
export class FixtureMissing extends Error {
  constructor(public readonly key: ResourceKey) { super(`not in corpus: ${resourcePath(key)}`); }
}

export class TransportError extends Error {
  constructor(message: string, public readonly url: string, public readonly httpStatus: number | null) { super(message); }
}

/** The run is rejected: nothing is written and the previous snapshot stays. DATA-SOURCES §5.1 lists what does it. */
export class RunAbort extends Error {}

export interface RunArgs {
  /** Corpus directory (manifest-driven) or null for live. */
  fixtures: string | null;
  /** Variant overlays applied on top of the corpus (tests). */
  variants: string[];
  /** Record every live response into this new corpus directory. */
  capture: string | null;
  out: string;
  dryRun: boolean;
  fetchedAt: string;
  force: boolean;
  /**
   * Restrict the sweep; the other leagues are carried forward with state 'frozen'. Null: the corpus manifest's leagues
   * in fixture mode, all leagues live.
   */
  leagues: LeagueId[] | null;
  /** Skip the finals-regression guard for these leagues for this run only. */
  acceptRegression: LeagueId[];
  /** Start from nothing when the previous snapshot cannot be loaded, where a run stops (run-files.ts readPrevious). */
  discardPrevious: boolean;
  sblive: boolean;
  sbliveFull: boolean;
  official: boolean;
  ccs: boolean;
  vnn: boolean;
  cifss: boolean;
}

export interface RunLog {
  log(line: string): void;
  warn(line: string, scope?: SourceStatus['scope']): void;
}

/** What steps may read and record. ./context.ts implements it (PipelineContext). */
export interface RunContext extends RunLog {
  /**
   * The run's claim store (src/ingest/claims/store.ts). Absent in a context built by hand (a test's), where the official and
   * si.com steps read what the previous snapshot shows instead, as the claims seeded from it would hold.
   */
  readonly claims?: ClaimStore;
  /** The editor's view of the fixture ledger (src/ingest/claims/editor.ts). Absent: the ledger's own. */
  readonly editor?: Pick<EditorView, 'moves'>;
  /**
   * Whether the run was given the claims file alone (no previous snapshot): a league it does not read is then carried
   * from the claims rather than frozen to a previous snapshot's games. Absent: false.
   */
  readonly claimsAlone?: boolean;
  /** The per-stage trace for tests (src/ingest/claims/types.ts StageTrace); null or absent in every real run. */
  readonly trace?: StageTrace[] | null;
  args: RunArgs;
  fetchedAt: string;
  /** localDateKey(fetchedAt) — never Date.now(). */
  today: string;
  /** The previous snapshot (through loadSnapshot, so an older file is brought up to the current config), or null. */
  previous: Snapshot | null;
  transport: Transport;
  /** Append a SourceStatus row; the ledger puts the rows in one order at assembly (./run-ledger.ts). */
  source(row: SourceStatus): void;
  /**
   * Move a league's state only towards worse (fresh → partial → degraded | frozen) and record a
   * reason sentence, plus a short `cause` for the commit summary ("official file invalid").
   */
  degrade(leagueId: LeagueId, state: Exclude<LeagueRunState, 'fresh'>, reason: string, cause?: string): void;
  drop(row: DroppedContest): void;
  /** Leagues this run fetches (args.leagues resolved). */
  leaguesInRun(): readonly LeagueId[];
}

export interface OfficialStepResult {
  games: Game[];
  /** Official fixtures, all leagues, that matched no game. */
  unmatched: OfficialFixture[];
  /** Divisions whose fixture set is missing or invalid this run (classified by contest-type). */
  degradedDivisions: Set<DivisionId>;
  /** Divisions whose upstream document changed after our bundled copy (or whose league's officialChanges cell changed). */
  revisedUpstream: Set<DivisionId>;
  /** Divisions whose official annotations were carried from the previous snapshot this run (DivisionHealth.official.carried). */
  carriedDivisions: Set<DivisionId>;
  /**
   * The SCVAL standings-PDF poll: the PDF's URL, null when the index lists none, undefined when this
   * run did not poll (assemble carries the previous value).
   */
  officialStandingsPdfUrl?: string | null;
  /** Every official row the step read this run (the grids read, the bundled files that validated), kept as claims. A stand-in step reads none. */
  fixtures?: OfficialFixture[];
  /** The divisions whose rows were read this run. */
  readDivisions?: Set<DivisionId>;
  /**
   * Every decision the step took, per contest and in order (src/ingest/official/match.ts OfficialDecision; a carried stamp
   * is a stamp with no notes). Absent (a stand-in step): run.ts reads them off the games the step returned.
   */
  decisions?: ReadonlyMap<ContestId, readonly OfficialDecision[]>;
}
export type OfficialStep = (ctx: RunContext, games: Game[]) => Promise<OfficialStepResult>;

export interface SbliveStepResult {
  games: Game[];
  /** Fixtures still unmatched after rule-2 fills. */
  unmatched: OfficialFixture[];
  sbliveCrossCheck: SbliveCrossCheck | undefined;
  /** The si.com rows read and cleaned this run, kept on the claims of the fills they decide. A stand-in step reads none. */
  rows?: SbliveGame[];
  /** Whether si.com was read this run (some page answered). */
  read?: boolean;
  /**
   * Every decision the step took (src/ingest/claims/sources/sblive-claims.ts SbliveStageDecisions: each game's fill and
   * disagreement, and the rule-2 games in order). Absent (a stand-in step): run.ts reads them off the games the step
   * returned.
   */
  decisions?: SbliveStageDecisions;
}
export type SbliveStep = (ctx: RunContext, input: { games: Game[]; unmatched: OfficialFixture[] }) => Promise<SbliveStepResult>;

export interface SecondaryStepResult {
  games: Game[];
  ccsCalendar?: CcsCalendarEvent[];
  keyDatesConfirmed?: boolean;
  /** Some CCS division's bracket is published (src/ingest/sources/ccs.ts readTournamentPage), or the previous value when carried. */
  bracketPublished: boolean;
  /** The per-division answer, when a recognised page was read or a previous one carried (src/model/postseason.ts CcsPlayoffs). */
  divisionsPublished?: Record<CcsDivisionName, boolean>;
  /** The published brackets read whole, or carried (src/model/postseason.ts CcsPlayoffs.brackets); absent when there is none. */
  brackets?: TournamentBracket[];
}

export interface PipelineSteps { official: OfficialStep; sblive: SbliveStep }

/**
 * The data/field-hockey/snapshot.meta.json object, written by src/ingest/pipeline/steps/assemble-step.ts. Besides the
 * tests, .github/workflows/update-data.yml reads it: `contentHash` (commit only when it changes),
 * `today`, `counts` and `commitSummary` (the commit message), so a field renamed here must be renamed
 * there too; scripts/refresh/data-issues.ts reads `fetchedAt` and the previous run's `leagues` (the issues)
 * through this type.
 */
export interface SnapshotMeta {
  fetchedAt: string;
  /** The snapshot's SHA-256 with every fetchedAt stripped (snapshotContentHash). */
  contentHash: string;
  /** The Pacific date of the run, YYYY-MM-DD. */
  today: string;
  counts: Snapshot['counts'];
  /** The si.com cross-check in numbers; null when the run made none. */
  crossCheck: {
    compared: number;
    agreements: number;
    conflicts: number;
    sbliveOnlyScored: number;
    backfilled: number;
  } | null;
  /** The cifsshome.org cross-check in numbers; null when there is none. */
  cifssCrossCheck: {
    compared: number;
    agreements: number;
    conflicts: number;
    cifssOnlyScored: number;
    notOnMaxPreps: number;
  } | null;
  officialFixturesUnmatched: number | null;
  officialStandingsPdfUrl: string | null;
  window: SeasonWindow;
  sources: Array<{ label: string; status: SourceStatus['status']; rowCount: number | null }>;
  /** How many WARN lines the run logged. */
  warnings: number;
  requests: { maxpreps: number; sblive: number; official: number };
  leagues: Array<{
    id: LeagueId;
    state: LeagueRunState;
    countedFinals: number;
    finalsDelta: number;
    missingPast: number;
    backfilled: number;
    reasons: string[];
  }>;
  /** "SCVAL +2 finals · BVAL +0 · …": the data commit's subject. */
  commitSummary: string;
}

export interface PipelineResult {
  snapshot: Snapshot;
  /** The data/field-hockey/snapshot.meta.json object. */
  meta: SnapshotMeta;
  /** The claims file written beside the snapshot (src/ingest/claims/file.ts claimsPathOf), stamped with the run's fetchedAt. */
  claims: ClaimsFile;
  logLines: string[];
}
