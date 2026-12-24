/**
 * The si.com team pages step 08 reads after the scoreboards: a page names one school's whole season, so it answers for
 * the eligible games the scoreboards did not cover.
 */

import { getTeamBySlug, teamsInLeague } from '../../../../catalog/teams/teams';
import type { Game, OfficialFixture } from '../../../../model/game';
import type { TeamSlug } from '../../../../model/ids';
import type { SourceStatus } from '../../../../model/run-report';
import { planBackfill } from '../../../crosscheck/backfill/page-plan';
import { scoreboardCoverage } from '../../../crosscheck/backfill/sblive-rows';
import { parseTeamGamesPage, type SbliveGame } from '../../../sources/sblive/games';
import type { RunContext } from '../../contract';
import { read, type Attempt } from './attempts';
import type { PagesRead } from './scoreboards';

function teamPageBase(ctx: RunContext, slug: TeamSlug): Omit<SourceStatus, 'status'> | null {
  const team = getTeamBySlug(slug);
  const url = team?.external.sbliveGamesUrl;
  if (!team || !url) return null;
  return {
    id: 'sblive',
    kind: 'sblive-team-games',
    scope: { league: team.league, team: slug },
    label: `sblive ${slug} games`,
    url,
    fetchedAt: ctx.fetchedAt,
  };
}

/**
 * The team pages the backfill still needs (D2 rule 8): the eligible items the scoreboards did not cover, up to its cap;
 * with `--sblive-full`, every team page of the run's leagues.
 */
export async function readTeamPages(
  ctx: RunContext,
  games: Game[],
  unmatched: OfficialFixture[],
  scoreboardRows: readonly SbliveGame[],
): Promise<PagesRead> {
  const attempts: Attempt[] = [];
  const rows: SbliveGame[] = [];
  const plan = planBackfill({ games, unmatched, today: ctx.today, moves: ctx.editor?.moves }, scoreboardCoverage(scoreboardRows));
  let pages: TeamSlug[] = plan.teamPagesNeeded;
  if (ctx.args.sbliveFull) {
    pages = ctx
      .leaguesInRun()
      .flatMap((l) => teamsInLeague(l))
      .filter((t) => t.external.sbliveGamesUrl)
      .map((t) => t.slug);
  }
  if (plan.deferred.length) {
    ctx.log(
      `  sblive: ${plan.deferred.length} eligible ${plan.deferred.length === 1 ? 'item waits' : 'items wait'} for a later run ` +
        `(team-page cap or no si.com page): ${plan.deferred.map((i) => `${i.date} ${i.pairKey}`).join(', ')}`,
    );
  }
  for (const slug of pages) {
    const base = teamPageBase(ctx, slug);
    if (!base) continue;
    const res = await read(ctx, { kind: 'sblive-team-games', team: slug }, base, (body, url) =>
      parseTeamGamesPage(body, url, (m) => ctx.warn(`sblive: ${m}`, base.scope)),
    );
    attempts.push(res.attempt);
    rows.push(...res.games);
  }
  return { attempts, rows };
}
