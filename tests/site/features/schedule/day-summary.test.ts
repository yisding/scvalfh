/**
 * The strings a link preview of a day is made of (src/site/features/schedule/day-summary.ts): its sentence and its card's
 * title. Every game is the shared builder's (tests/support/game-builder.ts), so no snapshot is read.
 */

import { describe, expect, it } from 'vitest';

import { dayCardTitle, daySummary } from '../../../../src/site/features/schedule/day-summary';
import { leaguesInvolved } from '../../../../src/site/features/schedule/day-groups';
import { TEAMS } from '../../../../src/catalog/teams/teams';
import type { Game } from '../../../../src/model/game';
import { game } from '../../../support/game-builder';

/** Two teams of one division of `league`: a league game between them counts for that division's table. */
function pair(league: string, skip = 0): [string, string] {
  const members = TEAMS.filter((t) => t.league === league);
  const division = members[0].division;
  const [home, away] = members.filter((t) => t.division === division).slice(skip, skip + 2);
  return [home.slug, away.slug];
}

const leagueGame = (league: string, skip = 0): Game => {
  const [home, away] = pair(league, skip);
  return game({ home, away, hs: 2, as: 1 });
};

describe('the day’s sentence and card title', () => {
  it('describes the day with no league name and titles the card with the league count', () => {
    const games = [leagueGame('scval'), leagueGame('scval', 2), leagueGame('bval')];
    expect(daySummary(games, 'Wednesday, September 9, 2026').sentence).toMatch(
      /^3 girls varsity field hockey games on Wednesday, September 9, 2026\./,
    );
    expect(leaguesInvolved(games)).toEqual(['scval', 'bval']);
    expect(dayCardTitle('Wed Sep 9', games)).toBe('Wed Sep 9 · 3 games in 2 leagues');
    expect(dayCardTitle('Wed Sep 9', games.slice(0, 1))).toBe('Wed Sep 9 · 1 game in 1 league');
  });
});
