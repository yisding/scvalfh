/**
 * Steps 02-06 for a build whose primary source is the league's own TeamSideline site (../primary.ts; the VAL): one page
 * holds the whole league's season, its scores and its table, so it takes the place of all five MaxPreps steps.
 *
 * Reads   the main level's schedule page (`teamsideline-schedule`; src/ingest/sources/teamsideline/).
 * Decides that it is the configured program and level (the counterpart of the bootstrap's season check), and which
 *         stored fixture each game is, by contest id: a new game gets a fixture of its own, and a game the page no
 *         longer lists loses its claim.
 * Writes  the view, every game by date then id, and one source row. The league's own table is not compared with the
 *         computed one (that cross-check reads MaxPreps' record shape), so each division's reported table is 'skipped'.
 * Fails   LEAGUE FREEZE of every league when the page cannot be read or is another one. With every league frozen step
 *         11 aborts the run, so the previous snapshot stays.
 *
 * Held by tests/ingest/pipeline/val-soccer.test.ts.
 */

import { LEAGUES } from '../../../catalog/leagues/leagues';
import { SEASON_YEAR } from '../../../catalog/sports/current-season';
import { byDateThenId } from '../../../domain/games/game-order';
import type { LeagueId } from '../../../model/ids';
import type { SourceStatus } from '../../../model/run-report';
import { attachEditorClaims } from '../../claims/editor';
import { baseFixtureId, fixtureSideKey } from '../../claims/identity';
import type { TeamsidelineClaim } from '../../claims/types';
import { fallYearOf, teamsidelineGames } from '../../sources/teamsideline/games';
import { parseTeamsidelinePage, type TeamsidelinePage } from '../../sources/teamsideline/page';
import { teamsidelineLevel, teamsidelineLevelUrl, teamsidelinePageMismatch } from '../../sources/teamsideline/requests';
import type { PipelineContext } from '../context';
import { classifyFetchError } from '../read';
import type { RunState } from '../state';

/** Every league of the run frozen to its previous snapshot, with the reason. */
function freezeRun(ctx: PipelineContext, leagues: readonly LeagueId[], reason: string, cause: string): void {
  for (const id of leagues) ctx.degrade(id, 'frozen', reason, cause);
}

export async function stepTeamsideline(ctx: PipelineContext, state: RunState): Promise<void> {
  attachEditorClaims(ctx.claims, ctx.editorClaims);
  const inRun = ctx.leaguesInRun();
  const leagues = LEAGUES.filter((l) => inRun.includes(l.id));
  if (leagues.length === 0) {
    ctx.view.start([], new Map());
    ctx.log('  teamsideline: no league in this run');
    return;
  }

  const url = teamsidelineLevelUrl('main');
  const level = teamsidelineLevel('main');
  const base: Omit<SourceStatus, 'status'> = {
    id: 'teamsideline',
    kind: 'league-schedule',
    // The page is the whole league's; with one league in the build its scope is that league.
    ...(leagues.length === 1 ? { scope: { league: leagues[0].id } } : {}),
    label: `league schedule ${level.subtitle}`,
    url,
    fetchedAt: ctx.fetchedAt,
  };

  let page: TeamsidelinePage;
  let httpStatus: number;
  try {
    const res = await ctx.transport.get({ kind: 'teamsideline-schedule', level: 'main' });
    httpStatus = res.httpStatus;
    page = parseTeamsidelinePage(res.body);
  } catch (err) {
    const failed = classifyFetchError(err);
    const message = failed.status === 'skipped' ? 'not in corpus' : (failed.error ?? (err as Error).message);
    ctx.source({ ...base, ...failed });
    ctx.warn(`teamsideline: the league's schedule page could not be read (${message})`);
    freezeRun(ctx, inRun, `The league’s schedule page could not be read this run (${message}); its games are as last published.`, 'league schedule unreadable');
    ctx.view.start([], new Map());
    return;
  }

  const mismatch = teamsidelinePageMismatch(page, 'main');
  if (mismatch !== null) {
    ctx.source({ ...base, status: 'error', httpStatus, error: `not the configured page: ${mismatch}` });
    ctx.warn(`teamsideline: ${url} is not the configured page: ${mismatch}`);
    freezeRun(ctx, inRun, `The league’s schedule page is not the one this site reads (${mismatch}); its games are as last published.`, 'league schedule changed');
    ctx.view.start([], new Map());
    return;
  }

  const read = teamsidelineGames({ page, scheduleId: level.scheduleId, fallYear: fallYearOf(SEASON_YEAR), fetchedAt: ctx.fetchedAt });
  for (const name of read.unknownNames) ctx.warn(`teamsideline: "${name}" is no registry team's name; its games are listed with a side that is not ours`);
  for (const id of read.halfScored) ctx.warn(`teamsideline: ${id} has one side's score and not the other's; it is listed with none`);

  // MATCH: one claim a game, onto the store by contest id; a new game gets a fixture named by its day and sides, minted
  // in day order so a name is the same in every run.
  const fresh: TeamsidelineClaim[] = read.games
    .map((game) => ({ ref: game.contestId, seenAt: ctx.fetchedAt, game }))
    .sort((a, b) => (a.game.dateKey !== b.game.dateKey ? (a.game.dateKey < b.game.dateKey ? -1 : 1) : a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
  const vanished = ctx.claims.mergeRead('teamsideline', () => true, fresh, (c) =>
    ctx.claims.create(baseFixtureId(c.game.dateKey, fixtureSideKey(c.game.away), fixtureSideKey(c.game.home))),
  );
  for (const ref of vanished) ctx.log(`  teamsideline: ${ref} is no longer on the page`);

  const order = [...read.games]
    .sort(byDateThenId)
    .map((g) => ctx.claims.fixtureOf('teamsideline', g.contestId) as string);
  ctx.view.start(order, new Map());

  ctx.source({ ...base, status: 'ok', httpStatus, rowCount: page.games.length + page.playoffs.length });
  const finals = read.games.filter((g) => g.status === 'final').length;
  ctx.log(
    `  teamsideline: ${page.title} · ${page.subtitle} · ${read.games.length} games (${finals} final) · ` +
      `${page.standings.length} table rows${read.pendingPlayoffs.length > 0 ? ` · playoff seats not yet filled: ${read.pendingPlayoffs.join(', ')}` : ''}`,
  );
  void state;
}
