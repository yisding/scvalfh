/**
 * The si.com scoreboards step 08 reads: which days, which league pages, and the reading of them. The statewide page
 * lists at most 24 games, so a busy day is cut short; the league pages of the leagues with a game that day show what
 * the cut hid. A page added here would change the committed `sources`, whose order is this one.
 */

import { getLeague } from '../../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../../catalog/teams/teams';
import { unorderedPairKey } from '../../../../catalog/teams/team-keys';
import { shiftDateKey } from '../../../../core/dates';
import type { Game, OfficialFixture } from '../../../../model/game';
import type { LeagueId, TeamSlug } from '../../../../model/ids';
import type { SourceStatus } from '../../../../model/run-report';
import { playedFixture } from '../../../crosscheck/backfill/fixture-moves';
import { scoreboardCoverage } from '../../../crosscheck/backfill/sblive-rows';
import { parseLeagueScoresPage, parseScoresDay, type SbliveGame } from '../../../sources/sblive/games';
import { sbliveLeagueScoresUrl, sbliveScoresUrl } from '../../../sources/sblive/requests';
import type { RunContext } from '../../contract';
import { read, type Attempt } from './attempts';

/** The scoreboard window (DATA-SOURCES §5.0: ≤ 15 scoreboards). */
export const SBLIVE_SCOREBOARD_DAYS = 14;

/**
 * The most league scoreboards one run reads (src/ingest/sources/sblive/requests.ts sbliveLeagueScoresUrl), newest day
 * first: one per si.com league slug of each of our leagues that played on a day the statewide scoreboard cut short. A
 * girls soccer day statewide runs to ~80-110 games, against the page's 24.
 */
export const SBLIVE_LEAGUE_SCOREBOARD_CAP = 30;

/** League scoreboards that may fail in one run before the rest wait for a later one (a slow or failing si.com). */
export const SBLIVE_LEAGUE_SCOREBOARD_FAILURES = 3;

export interface LeagueScoreboardPage {
  /** Our league, whose `sblive.leagueSlugs` the page is one of. */
  league: LeagueId;
  /** The si.com league slug. */
  slug: string;
  date: string;
}

/**
 * The league scoreboards to read: for each day the statewide page cut short (newest first), each league of the run
 * with a MaxPreps game or an official fixture of one of its teams that day, then each of its si.com league slugs,
 * in config order, up to `cap`. The rest are `deferred` (a later run, or a team page, covers them).
 */
export function leagueScoreboardPlan(
  truncatedDays: readonly string[],
  sides: ReadonlyArray<{ dateKey: string; slugs: ReadonlyArray<TeamSlug | null> }>,
  leaguesInRun: readonly LeagueId[],
  cap = SBLIVE_LEAGUE_SCOREBOARD_CAP,
): { pages: LeagueScoreboardPage[]; deferred: LeagueScoreboardPage[] } {
  const wanted: LeagueScoreboardPage[] = [];
  for (const date of [...new Set(truncatedDays)].sort().reverse()) {
    const playing = new Set(
      sides
        .filter((g) => g.dateKey === date)
        .flatMap((g) => g.slugs.flatMap((slug) => (slug ? [getTeamBySlug(slug)?.league] : [])))
        .filter((l): l is LeagueId => l !== undefined),
    );
    for (const league of leaguesInRun) {
      if (!playing.has(league)) continue;
      for (const slug of getLeague(league).sblive.leagueSlugs) wanted.push({ league, slug, date });
    }
  }
  return { pages: wanted.slice(0, cap), deferred: wanted.slice(cap) };
}

/** Dates in [today − 14, today] with a MaxPreps game or an official fixture, ascending. */
export function scoreboardDates(games: readonly Game[], fixtureDates: readonly string[], today: string): string[] {
  const from = shiftDateKey(today, -SBLIVE_SCOREBOARD_DAYS);
  return [...new Set([...games.map((g) => g.dateKey), ...fixtureDates])]
    .filter((d) => d >= from && d <= today)
    .sort();
}

/** The pages read, as the source rows they become, and the games they listed. */
export interface PagesRead {
  attempts: Attempt[];
  rows: SbliveGame[];
}

/** The statewide scoreboard of every day in the window that has a game or a league fixture, and the days it cut short. */
async function readStatewide(ctx: RunContext, games: readonly Game[], unmatched: readonly OfficialFixture[]): Promise<PagesRead & { truncatedDays: string[] }> {
  const attempts: Attempt[] = [];
  const rows: SbliveGame[] = [];
  const truncatedDays: string[] = [];
  for (const date of scoreboardDates(games, unmatched.map((f) => playedFixture(f, ctx.editor?.moves).dateKey), ctx.today)) {
    const base: Omit<SourceStatus, 'status'> = {
      id: 'sblive',
      kind: 'sblive-scoreboard',
      label: `sblive scoreboard ${date}`,
      url: sbliveScoresUrl(date),
      fetchedAt: ctx.fetchedAt,
    };
    const res = await read(ctx, { kind: 'sblive-scores', date }, base, (body, url) => {
      const day = parseScoresDay(body, url, (m) => ctx.warn(`sblive: ${m}`, base.scope));
      if (day.truncated) truncatedDays.push(date);
      return day.games;
    });
    attempts.push(res.attempt);
    rows.push(...res.games);
  }
  return { attempts, rows, truncatedDays };
}

/**
 * For a day the statewide page cut short, the league scoreboards of our leagues with a game that day the statewide
 * rows did not give, which list every game of their members (src/ingest/sources/sblive/requests.ts
 * sbliveLeagueScoresUrl). A page the corpus does not hold is left out of the sources (a live run never skips a page),
 * so an offline run over a corpus captured before these pages were read is the run it always was.
 */
async function readLeagueScoreboards(
  ctx: RunContext,
  statewide: { rows: readonly SbliveGame[]; truncatedDays: readonly string[] },
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
): Promise<PagesRead> {
  const attempts: Attempt[] = [];
  const rows: SbliveGame[] = [];
  // Only the games the statewide rows did not already give (a pair of ours there near the date): a league page is
  // for what the cut hid. A game against a school outside the registry has no pair to look for, so it counts.
  const statewideCovers = scoreboardCoverage(statewide.rows);
  const hidden = (dateKey: string, a: TeamSlug | null, b: TeamSlug | null) =>
    !(a && b && a !== b && statewideCovers(unorderedPairKey(a, b), dateKey));
  const leagueSides = [
    ...games.filter((g) => hidden(g.dateKey, g.home.slug, g.away.slug)).map((g) => ({ dateKey: g.dateKey, slugs: [g.home.slug, g.away.slug] })),
    ...unmatched.flatMap((f) => {
      const played = playedFixture(f, ctx.editor?.moves);
      return hidden(played.dateKey, played.homeSlug, played.awaySlug)
        ? [{ dateKey: played.dateKey, slugs: [played.homeSlug, played.awaySlug] }]
        : [];
    }),
  ];
  const leaguePlan = leagueScoreboardPlan(statewide.truncatedDays, leagueSides, ctx.leaguesInRun());
  if (leaguePlan.deferred.length) {
    ctx.log(
      `  sblive: ${leaguePlan.deferred.length} league ${leaguePlan.deferred.length === 1 ? 'scoreboard waits' : 'scoreboards wait'} ` +
        `for a later run (cap ${SBLIVE_LEAGUE_SCOREBOARD_CAP}): ${leaguePlan.deferred.map((p) => `${p.date} ${p.slug}`).join(', ')}`,
    );
  }
  const seenGames = new Set(statewide.rows.map((g) => g.sbliveGameId));
  let leagueRead = 0;
  let leagueAdded = 0;
  let leagueFailed = 0;
  for (const [i, page] of leaguePlan.pages.entries()) {
    if (leagueFailed >= SBLIVE_LEAGUE_SCOREBOARD_FAILURES) {
      const rest = leaguePlan.pages.slice(i);
      ctx.log(
        `  sblive: ${leagueFailed} league scoreboards failed; the other ${rest.length} wait for a later run: ` +
          rest.map((p) => `${p.date} ${p.slug}`).join(', '),
      );
      break;
    }
    const base: Omit<SourceStatus, 'status'> = {
      id: 'sblive',
      kind: 'sblive-scoreboard',
      scope: { league: page.league },
      label: `sblive ${page.slug} scoreboard ${page.date}`,
      url: sbliveLeagueScoresUrl(page.slug, page.date),
      fetchedAt: ctx.fetchedAt,
    };
    const res = await read(ctx, { kind: 'sblive-league-scores', league: page.slug, date: page.date }, base, (body, url) =>
      parseLeagueScoresPage(body, page.slug, page.date, url, (m) => ctx.warn(`sblive: ${m}`, base.scope)),
    );
    if (res.attempt.outcome === 'skipped') continue;
    attempts.push(res.attempt);
    if (res.attempt.outcome === 'error') leagueFailed += 1;
    if (res.attempt.outcome === 'ok') leagueRead += 1;
    // Every row is kept, a game the statewide page gave too included: cleanSbliveRows keeps the better of the two
    // (scored and final over not), so a score the league page has by now is never lost to an earlier unscored row.
    for (const g of res.games) {
      rows.push(g);
      if (seenGames.has(g.sbliveGameId)) continue;
      seenGames.add(g.sbliveGameId);
      leagueAdded += 1;
    }
  }
  if (leagueRead > 0) {
    ctx.log(
      `  sblive: ${leagueRead} league ${leagueRead === 1 ? 'scoreboard' : 'scoreboards'} for ${[...new Set(statewide.truncatedDays)].length} cut-short ` +
        `${statewide.truncatedDays.length === 1 ? 'day' : 'days'} added ${leagueAdded} ${leagueAdded === 1 ? 'game' : 'games'} the statewide pages did not list`,
    );
  }
  return { attempts, rows };
}

/** Every scoreboard this run reads: the statewide ones, then the league ones for the days those cut short. */
export async function readScoreboards(ctx: RunContext, games: readonly Game[], unmatched: readonly OfficialFixture[]): Promise<PagesRead> {
  const statewide = await readStatewide(ctx, games, unmatched);
  const leagues = await readLeagueScoreboards(ctx, statewide, games, unmatched);
  return { attempts: [...statewide.attempts, ...leagues.attempts], rows: [...statewide.rows, ...leagues.rows] };
}
