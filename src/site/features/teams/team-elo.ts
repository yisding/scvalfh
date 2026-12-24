/**
 * The team page's Elo card (DESIGN §20): the team's rating, and its place on /leaders' board where the board lists it.
 */

import { getRegion, regionOf } from '../../../catalog/leagues/leagues';
import type { Team } from '../../../model/team';
import { getTeams } from '../../../store/season/teams';
import { getEloBoardForTeam } from '../leaders/elo-board';

/**
 * The team page's Elo card (DESIGN §20): this team's rating from src/domain/ratings/ratings.ts, and its place on
 * /leaders' Elo board when the board lists it, read off that board so the two cannot disagree.
 */
export interface TeamEloView {
  /** Whole Elo points; null when the team has neither a final this season nor a start from last. */
  elo: number | null;
  /** This season's finals its rating counts: every final against one of the covered leagues' teams. */
  games: number;
  /** Rated from last season alone: no counted final yet this season. */
  preseason: boolean;
  /** Played this season, but fewer games than the Elo board's minimum, so not on the board yet. */
  provisional: boolean;
  /** The season the ratings start from ("2025-26"); null when every team starts at average. */
  seededFrom: string | null;
  /**
   * Whether THIS team started from its rating in `seededFrom`. False for a team with no counted
   * final last season against the five leagues' teams (a program new to the registry, or one
   * whose games then were all forfeits or unscored): it started at average, even when every other
   * team was seeded.
   */
  seeded: boolean;
  /** The Elo board's minimum games. */
  minGames: number;
  /** Its place in the board's top 10, as the board prints it; null when the board does not list it. */
  boardPlace: { rank: number; tied: boolean } | null;
  /**
   * Its region's board on /leaders (DESIGN-socal §2.3): `/leaders#elo-rating` for a NorCal team,
   * `/leaders#elo-rating-socal` for a SoCal one. The rating itself is from the one fit over every team.
   */
  boardHref: string;
  /** 'NorCal' | 'SoCal': whose board the place is on. */
  boardRegion: string;
  /** Every team the one fit covers (the registry: 102), for "on one scale with every covered team". */
  fitTeams: number;
}

/**
 * The Elo card for one team, read off its region's board as /leaders prints it (getEloBoardForTeam), so the
 * two cannot disagree.
 */
export function teamElo(team: Team): TeamEloView {
  const slug = team.slug;
  const board = getEloBoardForTeam(team);
  const rating = board.ratingBySlug.get(slug);
  const row = board.board.rows.find((r) => r.team.slug === slug);
  const minGames = board.minimum.min;
  const games = rating?.games ?? 0;
  return {
    elo: rating?.elo ?? null,
    games,
    preseason: rating !== undefined && games === 0,
    provisional: rating !== undefined && games > 0 && games < minGames,
    seededFrom: board.seededFrom,
    seeded: rating?.seeded ?? false,
    minGames,
    boardPlace: row ? { rank: row.rank, tied: row.tied } : null,
    boardHref: `/leaders#${board.board.id}`,
    boardRegion: getRegion(regionOf(team.league)).shortName,
    fitTeams: getTeams().length,
  };
}
