/**
 * The /leaders player boards, over data/<sport>/player-stats.json, and the notes under them. A player's numbers are what
 * the team page shows: season totals as the coach entered them on MaxPreps, plus the goals and saves the coach wrote in
 * game notes instead (src/domain/players/note-stats.ts). Their grade and position are the team page's roster row's
 * (src/store/players/rosters.ts, joined on the stat line's athleteId), in the roster's words; a player the join misses
 * shows neither. The section says whose stats are missing and whose totals are behind the scores.
 *
 * Which boards there are is the sport's (`Sport.stats.model`): player-boards/goals.ts, basketball.ts, volleyball.ts.
 */

import { SPORT } from '../../../catalog/sports/current';
import { shortDate } from '../../../core/dates';
import { listWords, plural } from '../../../core/words';
import type { TeamPlayerStats } from '../../../domain/players/player-stats-schema';
import { gamesSinceUpdate } from '../../../domain/players/stat-rates';
import type { AdjustedScoring } from '../../../domain/ratings/adjusted-scoring';
import type { Game } from '../../../model/game';
import type { TeamId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { playerAnchors, playerFacts } from '../../shared/players/player-anchors';
import type { BoardScope } from '../../words/league-words';
import { names } from './board-kit';
import { BASKETBALL_PLAYER_BOARDS } from './player-boards/basketball';
import type { PlayerBoardSpec, PlayerEntry, StatTeam } from './player-boards/board-spec';
import { GOAL_PLAYER_BOARDS } from './player-boards/goals';
import { playerBoard } from './player-boards/player-board';
import { VOLLEYBALL_PLAYER_BOARDS } from './player-boards/volleyball';
import { byName } from './ranking';
import type { LaggingStats, LeaderBoard, RosterSource } from './types';

/** The build's sport's boards. */
const BOARDS: readonly PlayerBoardSpec[] =
  SPORT.stats.model === 'basketball'
    ? BASKETBALL_PLAYER_BOARDS
    : SPORT.stats.model === 'volleyball'
      ? VOLLEYBALL_PLAYER_BOARDS
      : GOAL_PLAYER_BOARDS;

/** `#player-jane-doe` when the stat line joins a roster row, else the team page's stats section. */
function anchorOf(anchors: ReadonlyMap<string, string> | undefined, athleteId: string | null): string {
  const id = athleteId === null ? undefined : anchors?.get(athleteId);
  return `#${id ?? 'player-stats'}`;
}

export interface PlayerBoardsInput {
  /** The region's teams (registry order). */
  teams: readonly Team[];
  stats: readonly TeamPlayerStats[];
  games: readonly Game[];
  rosters: readonly RosterSource[];
  adjusted: ReadonlyMap<TeamId, AdjustedScoring>;
  /** The Elo board's minimum: a team past it has a schedule factor. */
  factorMin: number;
  unadjusted: boolean;
  scope: BoardScope;
}

export interface PlayerBoards {
  boards: LeaderBoard[];
  /** Whose stats are missing, and whose are carried forward from an earlier update. */
  notes: string[];
  /** Whose totals are behind the scores; null when nobody's are. */
  lagging: LaggingStats | null;
  /** The region's teams with at least one player stat line. */
  statTeams: number;
}

/** One region's player boards, in page order, and the notes under them. */
export function buildPlayerBoards(input: PlayerBoardsInput): PlayerBoards {
  const { teams, stats, games, rosters, adjusted, factorMin, unadjusted, scope } = input;
  const teamBySlug = new Map(teams.map((t) => [t.slug, t]));
  const factsByPlayer = new Map(
    rosters.flatMap((r) =>
      r.players.flatMap((p) => p.athleteIds.map((id) => [`${r.slug}:${id}`, playerFacts(p)] as const)),
    ),
  );
  // The roster row each player's row links to, by the same join (src/site/shared/players/player-anchors.ts).
  const anchorsBySlug = new Map(rosters.map((r) => [r.slug, playerAnchors(r.players)]));
  // The schedule factor of a team past the Elo board's minimum (the games both count are the same).
  const factorOf = (team: Team): number | null => {
    const a = adjusted.get(team.id);
    return a && a.games >= factorMin ? a.factor : null;
  };

  const withStats: StatTeam[] = stats
    .filter((s) => s.players.length > 0 && teamBySlug.has(s.slug))
    .map((s) => {
      const team = teamBySlug.get(s.slug)!;
      return { stats: s, team, factor: factorOf(team) };
    });
  const entries: PlayerEntry[] = withStats.flatMap(({ stats: s, team, factor }) =>
    s.players.map((player) => ({
      player,
      stats: s,
      team,
      facts: (player.athleteId === null ? undefined : factsByPlayer.get(`${s.slug}:${player.athleteId}`)) ?? [],
      anchor: anchorOf(anchorsBySlug.get(s.slug), player.athleteId),
      factor,
    })),
  );
  const boards = BOARDS.map((spec) => playerBoard(spec, entries, withStats, scope, unadjusted));

  const statSlugs = new Set(withStats.map((t) => t.team.slug));
  const noStats = teams.filter((t) => !statSlugs.has(t.slug));
  const notes: string[] = [
    `Season totals for every varsity game, league and non-league, as each team’s coach entered them on MaxPreps. ` +
      (noStats.length === 0
        ? `All ${plural(teams.length, 'team')} have entered player stats.`
        : `${withStats.length} of the ${plural(teams.length, 'team')} have entered some. ${listWords(names(noStats))} ${noStats.length === 1 ? 'has' : 'have'} entered none, so ${noStats.length === 1 ? 'its' : 'their'} players cannot appear here.`),
  ];
  const carried = withStats.filter((t) => t.stats.status === 'carried-forward').map((t) => t.team);
  if (carried.length > 0) {
    notes.push(
      `The latest stats update could not reach MaxPreps for ${listWords(names(carried))}, so ${carried.length === 1 ? 'its numbers are' : 'their numbers are'} from an earlier one.`,
    );
  }

  const behind = withStats
    .map(({ stats: s, team }) => ({
      team,
      since: gamesSinceUpdate(
        s.lastUpdated,
        games.filter((g) => g.home.teamId === team.id || g.away.teamId === team.id),
      ),
      updated: s.lastUpdated ? shortDate(s.lastUpdated.slice(0, 10)) : null,
    }))
    .filter((b) => b.since > 0 && b.updated !== null)
    .sort((a, b) => b.since - a.since || byName(a.team.name, b.team.name));
  const lagging: LaggingStats | null = behind.length
    ? {
        summary: `${plural(behind.length, 'team’s totals lag', 'teams’ totals lag')} the scores`,
        items: behind.map((b) => `${b.team.name}: ${plural(b.since, 'game')} since ${b.updated}`),
      }
    : null;

  return { boards, notes, lagging, statTeams: withStats.length };
}
