/**
 * The opponents in a team's table it has not beaten yet (DESIGN §3.7).
 */

import type { Game, Record3 } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { getOfficialFixtures } from '../../../store/season/games';
import { getTeams } from '../../../store/season/teams';
import { nextOfficialFixture, outcomeOf } from './team-schedule';

/** One such opponent. */
export interface UnbeatenOpponent {
  slug: TeamSlug;
  name: string;
  shortName: string;
  /** League record against this opponent, from our point of view. */
  record: Record3;
  /** Games already played against them. */
  played: number;
  /** Remaining league meetings that are in the feed. */
  remaining: number;
  /** The next meeting's date key, when one is scheduled. */
  nextDate: string | null;
  /**
   * Official fixtures against them with no published contest, dated BEFORE today: the meeting's day
   * has passed and no source has its result. Never a result itself.
   */
  unreportedFixtures: number;
  /**
   * The earliest official fixture against them with no published contest dated today or later
   * (YYYY-MM-DD), or null. Not "unreported": its day has not come, and the fixture list marks it
   * Upcoming.
   */
  nextFixtureDate: string | null;
}

export function buildUnbeaten(team: Team, leagueLog: Game[], today: string): UnbeatenOpponent[] {
  const opponents = getTeams(team.division).filter((t) => t.slug !== team.slug);
  const fixtures = getOfficialFixtures({ slug: team.slug });

  return opponents
    .map((opponent): UnbeatenOpponent => {
      const meetings = leagueLog.filter(
        (g) => g.home.slug === opponent.slug || g.away.slug === opponent.slug,
      );
      const record: Record3 = { w: 0, l: 0, t: 0 };
      let played = 0;
      let remaining = 0;
      let nextDate: string | null = null;
      for (const game of meetings) {
        const outcome = outcomeOf(game, team.id);
        if (outcome) {
          played += 1;
          if (outcome === 'W') record.w += 1;
          else if (outcome === 'L') record.l += 1;
          else record.t += 1;
        } else {
          remaining += 1;
          if (game.dateKey >= today && (nextDate === null || game.dateKey < nextDate)) {
            nextDate = game.dateKey;
          }
        }
      }
      // Its official-only fixtures, split by the day: a past one is unreported, a future one is
      // just not published as a contest yet.
      const officialOnly = fixtures.filter(
        (f) => f.awaySlug === opponent.slug || f.homeSlug === opponent.slug,
      );
      const nextFixture = nextOfficialFixture(officialOnly, today);
      return {
        slug: opponent.slug,
        name: opponent.name,
        shortName: opponent.shortName,
        record,
        played,
        remaining,
        nextDate,
        unreportedFixtures: officialOnly.filter((f) => f.dateKey < today).length,
        nextFixtureDate: nextFixture ? nextFixture.dateKey : null,
      };
    })
    .filter((o) => o.record.w === 0)
    // Soonest meeting first — "who is left" is a calendar question. The date is the one the row
    // shows: the next published meeting, else the next official-only fixture. Opponents with
    // nothing left to play sort after the ones we can still beat, then alphabetically.
    .sort((a, b) => {
      const aNext = a.nextDate ?? a.nextFixtureDate;
      const bNext = b.nextDate ?? b.nextFixtureDate;
      if (aNext && bNext) return aNext.localeCompare(bNext);
      if (aNext) return -1;
      if (bNext) return 1;
      return a.shortName.localeCompare(b.shortName);
    });
}
