/**
 * Two teams' games against each other.
 */

import { recordString } from '../../domain/games/record-words';
import { sideOutcome } from '../../domain/games/score';
import type { Game, Record3 } from '../../model/game';
import type { Team } from '../../model/team';
import { snapshot } from './snapshot';
import { resolveTeamRef } from '../../catalog/teams/teams';

export interface HeadToHead {
  a: Team;
  b: Team;
  games: Game[];
  /** Record from A's point of view. */
  aRecord: Record3;
  bRecord: Record3;
  aGoals: number;
  bGoals: number;
  summary: string;
}

export function getHeadToHead(aRef: string, bRef: string): HeadToHead | undefined {
  const a = resolveTeamRef(aRef);
  const b = resolveTeamRef(bRef);
  if (!a || !b || a.id === b.id) return undefined;
  const games = snapshot.games
    .filter((g) => {
      const ids = [g.home.teamId, g.away.teamId];
      return ids.includes(a.id) && ids.includes(b.id);
    })
    .sort((x, y) => x.dateLocal.localeCompare(y.dateLocal));

  const aRecord: Record3 = { w: 0, l: 0, t: 0 };
  const bRecord: Record3 = { w: 0, l: 0, t: 0 };
  let aGoals = 0;
  let bGoals = 0;
  for (const g of games) {
    if (g.status !== 'final' || g.home.score === null || g.away.score === null) continue;
    const aIsHome = g.home.teamId === a.id;
    const aScore = aIsHome ? g.home.score : g.away.score;
    const bScore = aIsHome ? g.away.score : g.home.score;
    if (!g.isForfeit) {
      aGoals += aScore;
      bGoals += bScore;
    }
    // sideOutcome: a shootout win (decider 'SO', level on goals: an EAL 1 v 1 win, a San Diego shootout) is the flagged side's win.
    const outcome = sideOutcome(g, aIsHome ? 'home' : 'away');
    if (outcome === 'W') {
      aRecord.w += 1;
      bRecord.l += 1;
    } else if (outcome === 'L') {
      aRecord.l += 1;
      bRecord.w += 1;
    } else {
      aRecord.t += 1;
      bRecord.t += 1;
    }
  }
  return {
    a,
    b,
    games,
    aRecord,
    bRecord,
    aGoals,
    bGoals,
    summary: `${a.shortName} ${recordString(aRecord)} vs ${b.shortName}`,
  };
}
