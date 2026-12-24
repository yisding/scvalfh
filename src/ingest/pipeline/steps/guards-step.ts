/**
 * Step 11 (SPEC §7.4, §7.5, §7.10): league freeze guards and the systemic run abort.
 *
 *  (d) a league not in `args.leagues` is frozen before anything is fetched (markLeaguesNotInRun);
 *  (a) a mismatched division meta and (b) ≥50% failed team feeds were recorded by steps 03 and 05;
 *  (c) finals regression, here: counted finals in a division dropped by ≥3 against
 *      `previous.leagueHealth` → frozen (1-2 → published, each vanished contestId named in a warning
 *      and in the reasons), unless the league is in `--accept-regression`.
 *
 * A frozen league WITH previous data gets its intra-league games (both sides in the league) and its
 * unmatched official fixtures from the previous snapshot — the games re-run through classifyGames
 * with THAT league's previous degraded set, and its DivisionHealth.classification copied from the
 * previous health, so the snapshot's countsFor refinement holds per league. Those games are the
 * view's `frozen` decisions (src/ingest/claims/view.ts): a publication rule that reads the previous
 * snapshot, not claims. Its contests keep the MaxPreps claims the run read, not this run's rows,
 * so the claims file holds a MaxPreps claim for every contest the league publishes. With NO
 * previous data: (a)/(d) publish no intra-league games for it; (b)/(c) were recorded as
 * 'degraded' instead and publish the fresh rows. A run given the claims file alone (no previous
 * snapshot) keeps a frozen league's games as carried from the claims, which are the last
 * publication's.
 *
 * Systemic outage (run abort, nothing written): published games < 80% of the previous snapshot's,
 * OR ≥60% of the feeds attempted this run failed, OR every league in the run ended frozen.
 */

import type { LeagueConfig } from '../../../catalog/leagues/config/shape';
import { getLeague, LEAGUES } from '../../../catalog/leagues/leagues';
import { teamsInLeague } from '../../../catalog/teams/teams';
import { classifyGames } from '../../../domain/games/classify';
import { applyResultCorrection } from '../../../domain/results/result-correction';
import { withAddedGames } from '../../../domain/results/added-games';
import { divisionGames } from '../../../domain/standings/engine';
import type { Game } from '../../../model/game';
import type { DivisionId, LeagueId } from '../../../model/ids';
import type { DivisionHealth } from '../../../model/run-report';
import { fixtureOfContest } from '../../claims/published';
import { keepFrozenClaims } from '../../claims/sources/maxpreps-claims';
import { storedFillsOf } from '../../claims/sources/sblive-claims';
import type { RunView } from '../../claims/view';
import { isCifsdsContest } from '../../crosscheck/sds-sheet-results';
import type { PipelineContext } from '../context';
import { RunAbort } from '../contract';
import { hasPreviousData, lastFreshStamp, previousDivisionHealth } from '../previous';
import type { RunState } from '../state';

/** §7.5 (c): a division whose counted finals dropped by this many freezes its league. */
export const FINALS_REGRESSION_FREEZE = 3;
/** §7.5 (4): published games below this share of the previous snapshot's abort the run. */
export const SYSTEMIC_MIN_GAMES_SHARE = 0.8;
/** §7.5 (4): this share (or more) of the feeds attempted this run failing aborts the run. */
export const SYSTEMIC_FAILED_FEEDS_SHARE = 0.6;

/** §7.5 trigger d. */
export function notInRunReason(previous: PipelineContext['previous'], leagueId: LeagueId): string {
  const league = getLeague(leagueId);
  // A group of independents is not a league, and its short name ('LA') alone names a place: the
  // sentence names the group and takes a plural verb (DESIGN §24.9). Every league's sentence is unchanged.
  const [subject, verb] = league.independents ? [`The ${league.name}`, 'were'] : [league.shortName, 'was'];
  const stamp = lastFreshStamp(previous, leagueId);
  return stamp
    ? `${subject} ${verb} not fetched in this run, so ${verb === 'were' ? 'they are' : 'it is'} shown as of ${stamp}.`
    : `${subject} ${verb} not fetched in this run.`;
}

/** Freeze every configured league that is not in this run (§7.5 trigger d). */
export function markLeaguesNotInRun(ctx: PipelineContext): void {
  const inRun = new Set(ctx.leaguesInRun());
  for (const league of LEAGUES) {
    if (inRun.has(league.id)) continue;
    ctx.leagues.degrade(league.id, 'frozen', notInRunReason(ctx.previous, league.id), 'not fetched');
  }
}

/** `3 BVAL results that were final in the last update are missing from MaxPreps now`. */
function finalsHead(short: string, n: number): string {
  return `${n} ${short} ${n === 1 ? 'result that was' : 'results that were'} final in the last update ${n === 1 ? 'is' : 'are'} missing from MaxPreps now`;
}

/** §7.5 trigger c reason (n ≥ 3). */
export function finalsRegressionReason(previous: PipelineContext['previous'], leagueId: LeagueId, n: number): string {
  const short = getLeague(leagueId).shortName;
  const head = finalsHead(short, n);
  const stamp = lastFreshStamp(previous, leagueId);
  return stamp
    ? `${head}, so ${short} is shown as of ${stamp} until someone checks.`
    : `${head}; ${short} is shown without ${n === 1 ? 'it' : 'them'} until someone checks.`;
}

/** The partial reason for a drop below the freeze line (1-2 finals), naming the vanished contests. */
export function finalsMissingReason(leagueId: LeagueId, n: number, ids: readonly string[]): string {
  const listed = ids.length > 0 ? ` (${ids.join(', ')})` : '';
  return `${finalsHead(getLeague(leagueId).shortName, n)}${listed}; the table is computed without ${n === 1 ? 'it' : 'them'}.`;
}

function vanishedFinals(ctx: PipelineContext, games: readonly Game[], division: DivisionId): Game[] {
  const now = new Set(divisionGames(games, division).map((g) => g.contestId));
  return (ctx.previous?.games ?? []).filter(
    (g) => g.countsFor === division && g.status === 'final' && !now.has(g.contestId),
  );
}

function describe(g: Game): string {
  return `${g.contestId} (${g.dateKey} ${g.away.name} at ${g.home.name})`;
}

/** §7.5 trigger c, per league in the run that is not already frozen. */
export function checkFinalsRegression(ctx: PipelineContext, state: RunState): void {
  // The last update's count was taken after step 11c scored the games a configured correction scores and added
  // the games no feed lists (src/catalog/leagues/config/data-quality.ts), so this run's count is taken the same way: a
  // game MaxPreps still lists with no score is not a final that vanished.
  const known = withAddedGames(state.games, ctx.fetchedAt, ctx.editor.listed).map((g) => applyResultCorrection(g, ctx.editor.results));
  for (const leagueId of ctx.leaguesInRun()) {
    if (ctx.leagues.state(leagueId) === 'frozen') continue;
    const league = getLeague(leagueId);
    const accepted = ctx.args.acceptRegression.includes(leagueId);
    let freezeDrop = 0;
    let smallDrop = 0;
    const smallIds: string[] = [];
    for (const division of league.divisions) {
      const prev = previousDivisionHealth(ctx.previous, division.id)?.countedFinals;
      if (prev === undefined || prev === null) continue;
      const now = divisionGames(known, division.id).length;
      const drop = prev - now;
      if (drop <= 0) continue;
      const vanished = vanishedFinals(ctx, known, division.id);
      for (const g of vanished) {
        ctx.warn(`finals regression ${division.id}: ${describe(g)} was final in the last update and is not counted now`, {
          league: leagueId,
          division: division.id,
        });
      }
      if (accepted) {
        ctx.log(`  finals regression accepted for ${league.shortName} ${division.id} (--accept-regression): ${prev} → ${now}`);
        continue;
      }
      if (drop >= FINALS_REGRESSION_FREEZE) {
        freezeDrop += drop;
      } else {
        smallDrop += drop;
        smallIds.push(...vanished.map((g) => g.contestId));
      }
    }
    if (freezeDrop > 0) {
      const frozen = hasPreviousData(ctx.previous, leagueId);
      ctx.leagues.degrade(
        leagueId,
        frozen ? 'frozen' : 'degraded',
        finalsRegressionReason(ctx.previous, leagueId, freezeDrop),
        'finals regression',
      );
    } else if (smallDrop > 0) {
      ctx.leagues.degrade(leagueId, 'partial', finalsMissingReason(leagueId, smallDrop, smallIds), 'finals missing');
    }
  }
}

function previousClassification(ctx: PipelineContext, division: DivisionId): DivisionHealth['classification'] | null {
  return previousDivisionHealth(ctx.previous, division)?.classification ?? null;
}

/**
 * Replace (or, with no previous data, remove) every frozen league's intra-league games and fixtures. The games are
 * the view's: a frozen league's intra-league fixtures leave the view, and with previous data each of its
 * previous games comes back as a `frozen` decision, on the fixture that left with its contest id or on a passthrough,
 * after which the view is re-sorted by date then id; the run then publishes the view through stage `guards`.
 */
export function applyFrozenLeagues(ctx: PipelineContext, state: RunState, view: RunView): void {
  for (const league of LEAGUES) {
    if (ctx.leagues.state(league.id) !== 'frozen') continue;
    const members = new Set(teamsInLeague(league.id).map((t) => t.id));
    const intra = (g: Pick<Game, 'home' | 'away'>) =>
      g.home.teamId !== null && g.away.teamId !== null && members.has(g.home.teamId) && members.has(g.away.teamId);
    // With the claims file alone, the league's games are the ones carried from the claims, its si.com rule-2 games
    // the ones the si.com claims hold, and its unmatched official fixtures the ones the official step carried from
    // them: the last publication, as a frozen league's previous games are.
    if (ctx.claimsAlone) {
      const have = new Set(state.games.map((g) => g.contestId));
      const filled = storedFillsOf(ctx.claims).games.filter((g) => intra(g) && !have.has(g.contestId));
      // A game only the bracket sheet has shows the stamp of the run that built it, which its sheet claim keeps.
      const builtAt = (g: Game) => {
        const id = isCifsdsContest(g.contestId) ? fixtureOfContest(ctx.claims, g.contestId) : undefined;
        return id === undefined ? undefined : ctx.claims.get(id)?.claims.sdsSheet?.published.fetchedAt;
      };
      const restamped = view.remove('guards', (g) => intra(g) && builtAt(g) !== undefined && builtAt(g) !== g.provenance.fetchedAt);
      const games = restamped.map(({ game }) => ({ ...game, provenance: { ...game.provenance, fetchedAt: builtAt(game) as string } }));
      if (filled.length > 0 || games.length > 0) {
        view.freeze(restamped, [...games, ...classifyGames(filled, { degradedDivisions: state.official.degradedDivisions })]);
        view.sortByDateThenId('guards');
      }
      ctx.log(`  ${league.shortName} frozen: its league games carried from the claims`);
      continue;
    }
    const removed = view.remove('guards', intra);
    const keptFixtures = state.unmatched.filter((f) => f.league !== league.id);
    // Reported rows from this run are not published for a frozen league.
    for (const id of members) state.reported.delete(id);

    if (ctx.previous && hasPreviousData(ctx.previous, league.id)) {
      const degraded = new Set<DivisionId>(
        league.divisions.filter((d) => previousClassification(ctx, d.id) === 'fallback-contest-type').map((d) => d.id),
      );
      const previousGames = classifyGames(ctx.previous.games.filter(intra), { degradedDivisions: degraded });
      keepFrozenClaims({
        store: ctx.claims,
        asRead: ctx.maxprepsAsRead,
        inLeague: intra,
        published: ctx.previous.games.filter(intra),
        previousFetchedAt: ctx.previous.fetchedAt,
        editor: ctx.editor,
      });
      view.freeze(removed, previousGames);
      view.sortByDateThenId('guards');
      state.unmatched = [...keptFixtures, ...(ctx.previous.officialFixtures ?? []).filter((f) => f.league === league.id)];
      for (const s of ctx.previous.standings) {
        if (members.has(s.teamId) && s.reported) state.reported.set(s.teamId, s.reported);
      }
      for (const d of league.divisions) {
        const prev = previousClassification(ctx, d.id);
        if (prev) state.classification.set(d.id, prev);
        const info = state.divisions.get(d.id);
        if (info) {
          const rows = ctx.previous.standings.filter((s) => s.division === d.id && s.reported).length;
          info.reportedTable = rows > 0 ? 'carried' : 'missing';
          info.reportedRows = rows > 0 ? rows : null;
        }
      }
      ctx.log(`  ${league.shortName} frozen: ${previousGames.length} league ${previousGames.length === 1 ? 'game' : 'games'} carried from the previous snapshot`);
    } else {
      state.unmatched = keptFixtures;
      for (const d of league.divisions) {
        const info = state.divisions.get(d.id);
        if (info && info.reportedTable !== 'skipped') {
          info.reportedTable = 'missing';
          info.reportedRows = null;
        }
      }
      ctx.log(`  ${league.shortName} frozen with no previous data: none of its league games are published`);
    }
  }
}

/** Run-abort trigger 4 (systemic outage). */
export function checkSystemic(ctx: PipelineContext, state: RunState): void {
  const previousGames = ctx.previous?.games.length ?? 0;
  if (previousGames > 0 && state.games.length < SYSTEMIC_MIN_GAMES_SHARE * previousGames) {
    throw new RunAbort(
      `systemic outage: ${state.games.length} games would be published against ${previousGames} in the previous snapshot (below ${SYSTEMIC_MIN_GAMES_SHARE * 100}%)`,
    );
  }
  const attempted = [...state.feeds.values()].filter((f) => f.status === 'ok' || f.status === 'failed');
  const failed = attempted.filter((f) => f.status === 'failed').length;
  if (attempted.length > 0 && failed / attempted.length >= SYSTEMIC_FAILED_FEEDS_SHARE) {
    throw new RunAbort(`systemic outage: ${failed} of ${attempted.length} team schedule feeds failed this run`);
  }
  const inRun = ctx.leaguesInRun();
  if (inRun.length > 0 && inRun.every((id) => ctx.leagues.state(id) === 'frozen')) {
    throw new RunAbort(`systemic outage: every league in this run is frozen (${inRun.join(', ')})`);
  }
}

/**
 * A division's DivisionHealth.classification this run: its league's rule, with an official-fixtures
 * division whose fixture set is missing or invalid (`degraded`) falling back to contest-type.
 * Exhaustive over LeagueRules.classification (the switch-like ifs return for every member).
 */
export function divisionClassification(
  league: LeagueConfig,
  divisionId: DivisionId,
  degraded: ReadonlySet<DivisionId>,
): DivisionHealth['classification'] {
  // 'contest-type' (EAL) and 'membership' (Sunset, the San Diego divisions and the LA independents: both
  // sides members of the division, whatever MaxPreps' league flag says) need no document, so
  // they never fall back.
  if (league.rules.classification === 'contest-type') return 'contest-type';
  if (league.rules.classification === 'membership') return 'membership';
  return degraded.has(divisionId) ? 'fallback-contest-type' : 'official-fixtures';
}

/** DivisionHealth.classification for every division not copied from a frozen league's previous health. */
export function fillClassification(state: RunState): void {
  for (const league of LEAGUES) {
    for (const d of league.divisions) {
      if (state.classification.has(d.id)) continue;
      state.classification.set(d.id, divisionClassification(league, d.id, state.official.degradedDivisions));
    }
  }
}
