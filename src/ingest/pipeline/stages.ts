/**
 * What each stage of a run does with its step's answer. Every source's rows are claims, kept per game in the claim
 * store (src/ingest/claims/store.ts), and the run publishes a view of them (src/ingest/claims/view.ts): the games in
 * order, and the decisions each stage took about them. A stage that touches games goes through the same three moves:
 *
 *   COLLECT  its step reads the source, or carries a source not read this run from its stored claims;
 *   MATCH    the step decides over `state.games`, the view as the stage before left it: decisions about existing games
 *            by contest id, and new games entering the view;
 *   RESOLVE  the stage records those decisions in the view and publishes it resolved through itself
 *            (src/ingest/claims/resolve.ts folds each game's claims with its decisions, stage by stage).
 *
 * `publish` is the one place `state.games` is assigned. A frozen league's games are its previous snapshot's: a
 * publication rule, not a carry, so it reads that snapshot, as do the other reads of run history (league health,
 * carried-from stamps, the si.com and cifsshome.org reports, the bracket state, slugs, aliases, superseded games,
 * content dates).
 */

import { ALL_DIVISIONS } from '../../catalog/leagues/leagues';
import { SPORT_ID } from '../../catalog/sports/current';
import { stillUnmatched } from '../../domain/results/added-games';
import type { OfficialFixture } from '../../model/game';
import type { DivisionId } from '../../model/ids';
import { SDS_BRACKETS_FILE } from '../../store/postseason/sds-brackets-file';
import { CLAIMS_WARN_BYTES, claimsFileText } from '../claims/file';
import { fixtureOfContest } from '../claims/published';
import { boxEvidenceOf, recordBoxClaims, writeBackBoxClaims } from '../claims/sources/box-claims';
import { cifssEvidenceFrom, recordCifssClaims } from '../claims/sources/cifss-claims';
import { writeBackOfficialClaims } from '../claims/sources/official-claims';
import { createSbliveFixtures, writeBackSbliveClaims } from '../claims/sources/sblive-claims';
import { writeBackSheetClaims } from '../claims/sources/sds-sheet-claims';
import { writeBackVnnClaims } from '../claims/sources/vnn-claims';
import { joinSupersededFixtures, recordPublished, supersededFromHistory } from '../claims/supersede';
import type { Stage } from '../claims/types';
import type { RunView } from '../claims/view';
import { isCifsdsContest } from '../crosscheck/sds-sheet-results';
import type { SbliveGame } from '../sources/sblive/games';
import type { PipelineContext } from './context';
import type { OfficialStep, PipelineResult, SbliveStep, Transport } from './contract';
import { runOfficial, runSblive } from './guarded-steps';
import { runPrimary } from './primary';
import { boxEvidenceOnDisk } from './run-files';
import { emptyRunState, type RunState } from './state';
import { stepAssemble } from './steps/assemble-step';
import { stepCifss } from './steps/cifss-step';
import { logClassification } from './steps/classify-step';
import { applyFrozenLeagues, checkFinalsRegression, checkSystemic, fillClassification, markLeaguesNotInRun } from './steps/guards-step';
import { decideResults, logResults } from './steps/results-step';
import { stepSdsSheet } from './steps/sds-sheet-step';
import { stepCcsBrackets } from './steps/ccs-step';
import { stepVnn } from './steps/school-calendars-step';
import { stepStandings } from './steps/standings-step';
import { MeteredTransport, type RequestCounts } from './transport';

/** One run in progress: the context, the working state, and the rows two stages leave for the claims `publishRun` writes back. */
export interface Run {
  readonly ctx: PipelineContext;
  readonly view: RunView;
  readonly state: RunState;
  /** The official rows read this run, and the divisions they cover. */
  officialRead: { rows: OfficialFixture[]; divisions: Set<DivisionId> };
  /** The si.com rows read this run by game id, and whether si.com was read at all. */
  sbliveRead: { rows: Map<string, SbliveGame>; sblive: boolean };
}

/** The view, every decision taken so far, resolved through `stage`: the games the later stages read. */
function publish({ ctx, view, state }: Run, stage: Stage): void {
  state.games = view.games(stage);
  ctx.trace?.push({ stage: 'view', through: stage, games: [...state.games] });
}

/** Opens the run: its first log line, an empty state, and the leagues it was told not to read already frozen (trigger d). */
export function startRun(ctx: PipelineContext): Run {
  ctx.log(
    `fetch-data: ${ctx.transport.mode}${ctx.args.fixtures ? ` (${ctx.args.fixtures})` : ''} · ` +
      `fetchedAt ${ctx.fetchedAt} · leagues ${ctx.leaguesInRun().join(',') || '(none)'}`,
  );
  const state = emptyRunState();
  for (const d of ALL_DIVISIONS) state.divisions.set(d.id, { meta: 'skipped', reportedTable: 'skipped', reportedRows: null });
  markLeaguesNotInRun(ctx);
  return { ctx, view: ctx.view, state, officialRead: { rows: [], divisions: new Set() }, sbliveRead: { rows: new Map(), sblive: false } };
}

/** 02-06: the build's primary source starts the view. */
export async function primary(run: Run): Promise<void> {
  await runPrimary(run.ctx, run.state);
  publish(run, 'primary');
}

/** 07: the official step's decisions, by contest, onto the view. */
export async function official(run: Run, step: OfficialStep): Promise<void> {
  const { ctx, view, state } = run;
  const { games: stepGames, unmatched, decisions, fixtures: rows = [], readDivisions: divisions = new Set(), ...flags } = await runOfficial(ctx, step, state.games);
  view.decide('official', 'official', decisions);
  publish(run, 'official');
  state.unmatched = unmatched;
  state.official = flags;
  run.officialRead = { rows, divisions };
  ctx.trace?.push({ stage: 'official', kind: 'resolve', stepGames, games: [...state.games] });
}

/** 08: each game only si.com has enters the view on a fixture of its own; then the fills and the disagreements, by contest. */
export async function sblive(run: Run, step: SbliveStep): Promise<void> {
  const { ctx, view, state } = run;
  const { games: stepGames, decisions, rows = [], read = false, unmatched, sbliveCrossCheck } = await runSblive(ctx, step, state.games, state.unmatched);
  run.sbliveRead = { rows: new Map(rows.map((r) => [r.sbliveGameId, r])), sblive: read };
  createSbliveFixtures(ctx.claims, decisions.created, run.sbliveRead.rows, ctx.fetchedAt);
  view.enter('sblive', decisions.created, (g) => fixtureOfContest(ctx.claims, g.contestId));
  view.decide('sblive', 'backfill', decisions.backfill);
  view.decide('sblive', 'reconcile', decisions.reconcile);
  publish(run, 'sblive');
  state.unmatched = unmatched;
  state.sbliveCrossCheck = sbliveCrossCheck;
  ctx.trace?.push({ stage: 'sblive', kind: 'resolve', stepGames, games: [...state.games] });
}

/** 09: the school calendars' venues and start times, by contest. */
export async function schoolCalendars(run: Run): Promise<void> {
  const { decisions } = await stepVnn(run.ctx, run.state.games);
  run.view.decide('vnn', 'vnn', decisions);
  publish(run, 'vnn');
}

/** 09: the CCS calendar and the published brackets. They describe the run, not a game, so the view does not move. */
export async function ccsBrackets({ ctx, state }: Run): Promise<void> {
  state.secondary = await stepCcsBrackets(ctx, state.games);
}

/** 09: the bracket sheet's scores and times by contest, and the games only it lists; the view then takes the sheet's order. */
export async function sdsSheet(run: Run): Promise<void> {
  const { ctx, view, state } = run;
  const sheet = await stepSdsSheet(ctx, state.games);
  if (sheet.ran) {
    view.remove('vnn', (g) => isCifsdsContest(g.contestId));
    view.decide('sdsSheet', 'sheet', sheet.decisions);
    view.enter('sdsSheet', sheet.created, (g) => fixtureOfContest(ctx.claims, g.contestId));
    view.sortSheet('sdsSheet');
  }
  publish(run, 'sdsSheet');
}

/** 10: a rule of one game, so the view needs one fact of the run: the divisions whose official schedule could not be used. */
export function classify(run: Run): void {
  const { ctx, view, state } = run;
  const { degradedDivisions } = state.official;
  const input = state.games;
  view.setFacts({ degradedDivisions });
  publish(run, 'classify');
  logClassification(ctx, input, state.games, degradedDivisions);
  ctx.trace?.push({ stage: 'classify', input: { games: input, degradedDivisions }, games: [...state.games] });
}

/** 11: finals regression over the classified games, a frozen league's games as last published, then the systemic outage over what the run would publish. */
export function guards(run: Run): void {
  const { ctx, view, state } = run;
  checkFinalsRegression(ctx, state);
  applyFrozenLeagues(ctx, state, view);
  publish(run, 'guards');
  fillClassification(state);
  checkSystemic(ctx, state);
}

/** 11b: the cross-check compares the games the snapshot will publish, so it runs after the guards. */
export async function cifss({ ctx, state }: Run): Promise<void> {
  state.cifssCrossCheck = await stepCifss(ctx, state);
  // With the claims file alone and no report to carry, the stored cifss claims are the last publication's evidence.
  if (state.cifssCrossCheck || !ctx.claimsAlone) recordCifssClaims(ctx.claims, state.cifssCrossCheck);
}

/**
 * 11c: the editor's listings enter the view (re-sorted when any does), each fixture gets its cifss and box evidence from
 * the claims, and every final's result is resolved from them before the standings count it.
 */
export function results(run: Run): void {
  const { ctx, view, state } = run;
  const input = state.games;
  const listed = decideResults(ctx, input, ctx.editor);
  view.enter('results', listed, (g) => fixtureOfContest(ctx.claims, g.contestId));
  const box = ctx.args.fixtures ? undefined : boxEvidenceOnDisk();
  recordBoxClaims(ctx.claims, box, ctx.fetchedAt);
  view.decide('results', 'cifss', cifssEvidenceFrom(ctx.claims, state.cifssCrossCheck));
  view.decide('results', 'box', boxEvidenceOf(ctx.claims, box));
  if (listed.length > 0) view.sortByDateThenId('results');
  publish(run, 'results');
  state.unmatched = stillUnmatched(state.games, state.unmatched);
  logResults(ctx, input, state.games, new Set(listed.map((g) => g.contestId)));
}

/** 12-13: the standings, the validated snapshot with its meta file, and the claims file the next run starts from. */
export function publishRun(run: Run): PipelineResult {
  const { ctx, view, state } = run;
  const table = stepStandings(ctx, state);

  // A contest that took over a game another source published joins that game's fixture; which contest took over
  // which game is read off the fixtures' histories, and assembly publishes it as supersededGames.
  const superseded = supersededFromHistory(ctx.claims, state.games, ctx.claimsAsRead.fetchedAt);
  joinSupersededFixtures(ctx.claims, superseded, ctx.claimsAsRead.fixtures, (from, into) => view.rename(from, into));

  const { snapshot, meta } = stepAssemble(ctx, { state, table, requests: requestCounts(ctx.transport), superseded });

  // What si.com, the bracket sheet, the league schedules and the school calendars showed as published, for the next run's
  // carry. si.com's and the sheet's go first: an `sblive:` game's fixture is found by its fill, a `cifsds:` game's by its
  // sheet claim.
  writeBackSbliveClaims(ctx.claims, snapshot.games, run.sbliveRead, ctx.fetchedAt);
  writeBackSheetClaims(ctx.claims, snapshot.games, SDS_BRACKETS_FILE, sheetTabsRead(ctx), ctx.fetchedAt);
  writeBackOfficialClaims(ctx.claims, snapshot.games, snapshot.officialFixtures ?? [], run.officialRead, ctx.fetchedAt);
  writeBackVnnClaims(ctx.claims, snapshot.games, vnnAnswered(ctx), ctx.fetchedAt);
  writeBackBoxClaims(ctx.claims, snapshot.games, ctx.fetchedAt);
  recordPublished(ctx.claims, snapshot.games, ctx.fetchedAt);
  ctx.claims.gc();
  const claims = ctx.claims.toFile(ctx.fetchedAt, SPORT_ID);
  // Checked after the meta is built, so a size warning never moves meta.warnings.
  const bytes = Buffer.byteLength(claimsFileText(claims), 'utf8');
  if (bytes > CLAIMS_WARN_BYTES) ctx.warn(`claims file is ${bytes} bytes, over the ${CLAIMS_WARN_BYTES}-byte budget`);
  return { snapshot, meta, claims, logLines: [...ctx.logLines] };
}

function requestCounts(transport: Transport): RequestCounts {
  return transport instanceof MeteredTransport
    ? { ...transport.counts }
    : { maxpreps: 0, sblive: 0, official: 0, other: 0 };
}

/** Whether the bracket sheet's tab of a division was read this run (its source row is ok). */
function sheetTabsRead(ctx: PipelineContext): (division: string) => boolean {
  const read = new Set(ctx.sources.all().filter((r) => r.id === 'cifsds-sheet' && r.status === 'ok').map((r) => r.label));
  return (division) => read.has(`sds bracket sheet ${division}`);
}

/** The school calendars that answered with events this run (their source row is ok with rows). */
function vnnAnswered(ctx: PipelineContext): Set<string> {
  const rows = ctx.sources.all().filter((r) => r.id === 'vnn-ics' && r.status === 'ok' && (r.rowCount ?? 0) > 0);
  return new Set(rows.flatMap((r) => (r.scope?.team ? [r.scope.team] : [])));
}
