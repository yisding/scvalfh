/**
 * What a step may read and record while a run is in progress: the RunContext of contract.ts, implemented. It holds the run's
 * arguments, transport and previous snapshot, the three run ledgers (./run-ledger.ts), the log, and the claim store with the
 * view over it, each built on first use.
 *
 * No clock: `today` is localDateKey(fetchedAt), never Date.now(), so a corpus run gives the same bytes on any day.
 */

import { LEAGUES } from '../../catalog/leagues/leagues';
import { localDateKey } from '../../core/dates';
import type { FixtureLedger } from '../../domain/corrections/shape';
import type { LeagueId } from '../../model/ids';
import type { DroppedContest, LeagueRunState, SourceStatus } from '../../model/run-report';
import type { Snapshot } from '../../model/snapshot';
import { ledgerEditor, type EditorView } from '../claims/editor';
import { claimsFromSnapshot } from '../claims/from-snapshot';
import { ClaimStore } from '../claims/store';
import type { ClaimsFile, EditorClaim, FixtureId, MaxprepsClaim, StageTrace } from '../claims/types';
import { RunView } from '../claims/view';
import type { RunArgs, RunContext, Transport } from './contract';
import { DroppedLedger, LeagueLedger, SourceLedger } from './run-ledger';
import { MeteredTransport } from './transport';

export interface LogSink {
  log(line: string): void;
  warn(line: string): void;
}

/** console.log / console.warn. */
export const CONSOLE_SINK: LogSink = {
  log: (line) => console.log(line),
  warn: (line) => console.warn(line),
};

export const SILENT_SINK: LogSink = { log: () => {}, warn: () => {} };

export interface RunContextInit {
  args: RunArgs;
  transport: Transport;
  previous: Snapshot | null;
  sink?: LogSink;
  /**
   * The claims file beside the previous snapshot, already checked against it (./cli.ts prepareRun). When
   * undefined, the claims are seeded from `previous` (src/ingest/claims/from-snapshot.ts). With no previous snapshot, a
   * claims file given here is the run's only record of the last publication (claimsAlone); prepareRun gives none.
   */
  claims?: ClaimsFile | null;
  /** The fixture ledger the editor's claims are read from (src/ingest/claims/editor.ts); left out, this build's sport's. */
  ledger?: FixtureLedger;
}

/** The pipeline core's RunContext: what steps may read and record. */
export class PipelineContext implements RunContext {
  readonly args: RunArgs;
  readonly fetchedAt: string;
  readonly today: string;
  readonly previous: Snapshot | null;
  readonly transport: Transport;
  readonly sources = new SourceLedger();
  readonly leagues = new LeagueLedger();
  readonly dropped = new DroppedLedger();
  readonly logLines: string[] = [];
  /** The fixture ledger as the editor's claims (src/ingest/claims/editor.ts), and the slices the steps read from them. */
  readonly editorClaims: readonly EditorClaim[];
  readonly editor: EditorView;
  /** The per-stage trace for tests (src/ingest/claims/types.ts StageTrace), with SCVAL_STAGE_TRACE=1; null otherwise. */
  readonly trace: StageTrace[] | null;
  /**
   * Whether the run was given a claims file and no previous snapshot: the claims are then its only record of the last
   * publication, and a league it does not read is carried from them (the official step, the guards, the cifsshome.org
   * evidence) where a run with a previous snapshot freezes it to that snapshot's games.
   */
  readonly claimsAlone: boolean;
  private readonly sink: LogSink;
  private readonly inRun: readonly LeagueId[];
  private readonly claimsInit: ClaimsFile | null | undefined;
  private store: ClaimStore | null = null;
  private storedMaxpreps: ReadonlyMap<string, { id: FixtureId; claim: MaxprepsClaim }> | null = null;
  private storedFixtures: ReadonlySet<FixtureId> = new Set();
  private storedAt: string | null = null;
  private runView: RunView | null = null;

  constructor(init: RunContextInit) {
    this.args = init.args;
    this.fetchedAt = init.args.fetchedAt;
    this.today = localDateKey(init.args.fetchedAt);
    this.previous = init.previous;
    this.transport = init.transport;
    this.sink = init.sink ?? CONSOLE_SINK;
    const wanted = init.args.leagues;
    // Config order, whatever order the flag listed them in.
    this.inRun = LEAGUES.map((l) => l.id).filter((id) => wanted === null || wanted.includes(id));
    const editor = ledgerEditor(init.args.fetchedAt, init.ledger);
    this.editorClaims = editor.claims;
    this.editor = editor.view;
    this.claimsInit = init.claims;
    this.claimsAlone = init.previous === null && (init.claims?.fixtures.length ?? 0) > 0;
    this.trace = process.env.SCVAL_STAGE_TRACE === '1' ? [] : null;
  }

  /**
   * The run's claim store (src/ingest/claims/store.ts), built on first use: the claims file beside the previous snapshot,
   * else the claims seeded from that snapshot; with no previous snapshot, the claims file given, else empty.
   */
  get claims(): ClaimStore {
    if (this.store === null) {
      const file = this.previous === null ? (this.claimsInit ?? null) : this.claimsInit === undefined ? claimsFromSnapshot(this.previous, this.editor, this.editorClaims) : this.claimsInit;
      this.store = ClaimStore.fromFile(file);
      this.storedMaxpreps = new Map(this.store.claimsOf('maxpreps').map(({ id, claim }) => [claim.ref, { id, claim: structuredClone(claim) }]));
      this.storedFixtures = new Set(this.store.ids());
      this.storedAt = file?.fetchedAt ?? null;
    }
    return this.store;
  }

  /**
   * The MaxPreps claims as the run read them, before step 06 replaced any with this run's rows, by contest id with
   * the fixture holding each. A frozen league publishes its previous games, so its contests keep these claims
   * (src/ingest/pipeline/steps/guards-step.ts).
   */
  get maxprepsAsRead(): ReadonlyMap<string, { id: FixtureId; claim: MaxprepsClaim }> {
    void this.claims;
    return this.storedMaxpreps as ReadonlyMap<string, { id: FixtureId; claim: MaxprepsClaim }>;
  }

  /** The fixtures the run read, and the fetchedAt of the run that wrote them (null: none read). */
  get claimsAsRead(): { fixtures: ReadonlySet<FixtureId>; fetchedAt: string | null } {
    void this.claims;
    return { fixtures: this.storedFixtures, fetchedAt: this.storedAt };
  }

  /**
   * The run's view (src/ingest/claims/view.ts): the fixtures it publishes in order and every decision its stages took, over
   * the claim store and the editor's slices. ./stages.ts publishes it stage by stage as `RunState.games`.
   */
  get view(): RunView {
    if (this.runView === null) this.runView = new RunView(this.claims, this.editor);
    return this.runView;
  }

  log(line: string): void {
    this.logLines.push(line);
    this.sink.log(line);
  }

  warn(line: string, scope?: SourceStatus['scope']): void {
    const where = scope ? ` [${[scope.league, scope.division, scope.team].filter(Boolean).join('/')}]` : '';
    const text = `WARN ${line}${where}`;
    this.logLines.push(text);
    this.sink.warn(text);
  }

  source(row: SourceStatus): void {
    this.sources.add(row);
  }

  degrade(leagueId: LeagueId, state: Exclude<LeagueRunState, 'fresh'>, reason: string, cause?: string): void {
    this.leagues.degrade(leagueId, state, reason, cause);
  }

  drop(row: DroppedContest): void {
    this.dropped.add(row);
  }

  leaguesInRun(): readonly LeagueId[] {
    return this.inRun;
  }
}

export interface CreateContextInit {
  args: RunArgs;
  /** The raw transport; it is wrapped in a MeteredTransport (request counts, `maxpreps GET` lines). */
  transport: Transport;
  previous: Snapshot | null;
  sink?: LogSink;
  /** The claims file beside the previous snapshot (./cli.ts prepareRun); undefined seeds the claims from `previous`. */
  claims?: ClaimsFile | null;
  /** The fixture ledger the editor's claims are read from; left out, this build's sport's (a test passes its own). */
  ledger?: FixtureLedger;
}

/** A PipelineContext whose transport is metered and logs through the context. */
export function createPipelineContext(init: CreateContextInit): PipelineContext {
  let ctx: PipelineContext | null = null;
  const metered = new MeteredTransport(init.transport, (line) => ctx?.log(line));
  ctx = new PipelineContext({ args: init.args, transport: metered, previous: init.previous, sink: init.sink, claims: init.claims, ledger: init.ledger });
  return ctx;
}
