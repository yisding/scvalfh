/**
 * One team's counted games in date order.
 */

import { sideOutcome } from '../../domain/games/score';
import type { ContestId, TeamSlug } from '../../model/ids';
import type { Game, GameStatus, Outcome } from '../../model/game';
import { getGames } from './games';
import { resolveTeamRef } from '../../catalog/teams/teams';

export interface FormGame {
  contestId: ContestId;
  date: string;
  opponent: string;
  opponentSlug: TeamSlug | null;
  site: Game['site'];
  status: GameStatus;
  /** goals for − goals against; null unless the game is a counted final. */
  margin: number | null;
  outcome: Outcome | null;
  /** Forfeits have no goal margin and are excluded from MarginStrip (DESIGN §5.7). */
  excludedFromMargin: boolean;
}

export interface TeamForm {
  /** Every counted-division contest in date order, played or not, for the MarginStrip axis. */
  leagueGames: FormGame[];
}

export function getTeamForm(ref: string): TeamForm | undefined {
  const team = resolveTeamRef(ref);
  if (!team) return undefined;
  const all = getGames({ teamId: team.id }).sort((a, b) =>
    a.dateLocal.localeCompare(b.dateLocal),
  );
  const allGames: FormGame[] = all.map((g) => {
    const isHome = g.home.teamId === team.id;
    const mine = isHome ? g.home : g.away;
    const theirs = isHome ? g.away : g.home;
    const counted =
      g.status === 'final' && mine.score !== null && theirs.score !== null && !g.isForfeit;
    // sideOutcome: a shootout win (decider 'SO', level on goals: an EAL 1 v 1 win, a San Diego shootout) is the flagged side's win.
    const outcome: Outcome | null = sideOutcome(g, isHome ? 'home' : 'away');
    return {
      contestId: g.contestId,
      date: g.dateKey,
      opponent: theirs.name,
      opponentSlug: theirs.slug,
      site: g.site === 'neutral' ? 'neutral' : isHome ? 'home' : 'away',
      status: g.status,
      margin: counted ? (mine.score as number) - (theirs.score as number) : null,
      outcome,
      excludedFromMargin: g.isForfeit,
    };
  });
  const leagueGames = allGames.filter((_, i) => all[i].countsFor !== null);
  return { leagueGames };
}
