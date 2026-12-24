/**
 * Last season's finals, from every team's MaxPreps feed (data/<sport>/prior-season.json,
 * scripts/season/fetch-prior-season.ts): one game per contest id, finals only, both sides registry teams, no forfeit (a
 * forfeit has no goals, as in the standings), and the site from MaxPreps' homeAwayType (2 on either side is neutral). A
 * contest whose two feeds disagree on the score or the host is reported, never guessed. A contest named in
 * `PRIOR_EXCLUDED_CONTEST_IDS` (a MaxPreps duplicate of another game the feeds already carry) is left out and counted,
 * with its reason there. A game settled by a shootout that MaxPreps stores with the shootout in its score
 * (`PRIOR_SHOOTOUTS`) gets the level score it was played to.
 */

import { SPORT } from '../../../catalog/sports/current';
import { TEAMS } from '../../../catalog/teams/teams';
import type { PriorExcluded, PriorGame } from '../../../domain/history/prior-season-schema';
import type { TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';
import type { ContestTeam, ScheduleRow } from './payload';

/**
 * Last-season contests left out by hand, each with why. Only a row shown to repeat a game the feeds
 * already carry belongs here; a doubtful score is never fixed by dropping a row.
 */
export const PRIOR_EXCLUDED_CONTEST_IDS: Readonly<Record<string, string>> = {
  // Helix hosted a one-day tournament on Sat 2025-10-18. Patrick Henry's own schedule
  // (phpatriots.net, 2025-26) lists two games at Helix that day, 11:20 AM (L 0-3) and 4:10 PM (L 0-1),
  // and a home game against Mission Bay on Oct 17. MaxPreps carries those two as 1bd0e53f (3-0, entered
  // with the 4:10 time) and bb3d5c20 (1-0), each with Patrick Henry's keeper's saves (9 and 3), plus
  // this third row, a no-time Oct 17 placeholder the Section office scored 3-0 (Helix's own site lists
  // the event as "OCT 17 TBA"). Fountain Valley's and El Capitan's Helix games appear only as such
  // Oct 17 rows, so those are kept.
  '553a83bc-936f-4613-83ad-ddf008222f1f':
    'Helix 3-0 Patrick Henry, Oct 17 with no time: a duplicate of the Oct 18 11:20 AM game (1bd0e53f)',
  // Girls volleyball, Priory's tournament of Sat 2025-09-27: both rows were created on Sep 29, three seconds apart
  // (14:15:55 and 14:15:58), for the same 11:30 AM start, with the same three set scores. No other pair of either
  // school's rows that day shares a time and an opponent.
  '817ec1d2-7d6c-47ef-b736-0f258b87cf17':
    'Mount Madonna 2-1 Priory, Sep 27, 11:30 AM: a second row for the same match (4ffee3a0), created three seconds after it, with the same set scores (25-18, 7-25, 15-10)',
};

export interface PriorShootout {
  /** Each side's goals when the shootout began. */
  level: number;
  /** Set where MaxPreps gives a host to a game played at a neutral site. */
  site?: 'neutral';
  why: string;
}

/**
 * Last season's shootouts that MaxPreps stores as a win in play: its score is the shootout's tally (4-3), or the level
 * score with one goal credited to the winner (1-0). The rating counts a shootout as the level game it settled
 * (src/domain/ratings/ratings.ts), so each is set to the score it was played to. Found on 2026-12-24 by reading every
 * girls soccer and field hockey final of 2025-26 for a tally in `b7`, MaxPreps' shootout column, beside a score that is
 * not level. Only a game with evidence besides that column, or whose tally has goals on both sides, belongs here.
 */
export const PRIOR_SHOOTOUTS: Readonly<Record<string, PriorShootout>> = {
  // Girls soccer.
  'c1b0ff28-819d-4491-bae6-b8866552ac1a': {
    level: 0,
    why: 'Archbishop Mitty 4-3 Los Altos, CCS Division I quarterfinal, Feb 21: “After tying 0–0 in regulation time, and no goals scored during overtime, the game ended with a penalty shootout, with Los Altos losing 4–3” (The Talon, lahstalon.org). si.com has 1-0, and Mitty’s box score has no goal.',
  },
  '6a1f1d74-92a2-4fe2-8f3e-323052d0d8f4': {
    level: 0,
    site: 'neutral',
    why: 'Lowell 5-3 Lincoln, the AAA City Championship, Feb 28: 0-0 on cifsf.org and si.com.',
  },
  // Field hockey.
  '3fb94e4a-b4f6-45d3-b205-5ad86e68a07b': {
    level: 0,
    why: 'Tamalpais 2-1 Redwood, the MCAL final, Oct 31: won in a shootout “after 80 scoreless minutes” (sticktogetherfh.com, Nov 13, 2025).',
  },
  'b853ce55-8d6e-464c-985a-3da8d36b3d4c': {
    level: 0,
    why: 'Valley Christian 2-1 Los Altos, CCS Division 2 semifinal, Nov 8: scoreless through two overtimes, then a shootout (The Talon, lahstalon.org; sticktogetherfh.com, Nov 13, 2025).',
  },
  'c796d01c-ed37-4b08-accf-abb8c4d7c3e6': {
    level: 1,
    why: 'San Marcos 2-1 Scripps Ranch, Sep 15, tally 4-3: San Marcos’ box score has 5 goals, one in play and the shootout’s 4, and 1 allowed.',
  },
  'e0812d1a-317d-46de-9329-edfd2d340c8d': {
    level: 0,
    why: 'Mission Hills 1-0 Westview, Oct 6, tally 4-3: Mission Hills’ box score has no goal.',
  },
  '8030231b-be00-42cc-bdbe-b39db926e4eb': {
    level: 0,
    why: 'Mission Hills 1-0 Sage Creek, Oct 20, tally 4-3: Sage Creek’s goalkeeper has the shootout’s 4 as goals allowed.',
  },
  '0846805b-4a21-4275-b40f-86083e61a686': {
    level: 0,
    why: 'Del Norte 1-0 Canyon Crest Academy, Sep 11, tally 3-2: the one goal the San Diego officials’ procedure credits the winner of a shootout.',
  },
  '4df2754f-1a8f-4de3-8eb0-80f189b3c64f': {
    level: 2,
    why: 'Pleasant Valley 3-2 Lassen, Oct 1, tally 1-0: Lassen’s goalkeeper allowed 2, so the third goal is the 1 v 1 win.',
  },
};

/** A contest that was forfeited: no game, whatever another source has for the pair that day. */
export type PriorForfeit = Pick<PriorGame, 'date' | 'homeSlug' | 'awaySlug'>;

export interface PriorNormalized {
  games: PriorGame[];
  excluded: PriorExcluded;
  /** The forfeits between two registry teams, once per contest. */
  forfeits: PriorForfeit[];
  /**
   * "contest <id> …" for a final with a tally in MaxPreps' shootout column, a score that is not level, and no entry in
   * `PRIOR_SHOOTOUTS`: it may be a shootout stored as a win in play. Kept as MaxPreps scores it.
   */
  unsettledShootouts: string[];
  /** "contest <id>: …" for a contest whose feeds disagree; it is left out. */
  conflicts: string[];
}

/**
 * MaxPreps' shootout tally on a side (`b7`), where the sport has a shootout: basketball's `b7` is an overtime period.
 * The schema does not name it (./payload.ts), so it is read as whatever arrives.
 */
const tallyOf = (side: ContestTeam): number | null => (SPORT.scoring.allowsTies && typeof side.b7 === 'number' ? side.b7 : null);

/** One game per contest from every team's feed of last season (see the header). */
export function priorGamesFromFeeds(
  feeds: ReadonlyMap<TeamSlug, readonly ScheduleRow[]>,
  teams: readonly Team[] = TEAMS,
  excludedIds: Readonly<Record<string, string>> = PRIOR_EXCLUDED_CONTEST_IDS,
  shootouts: Readonly<Record<string, PriorShootout>> = PRIOR_SHOOTOUTS,
): PriorNormalized {
  const byId = new Map(teams.map((t) => [t.id, t]));
  const excluded: PriorExcluded = {
    deleted: 0,
    notFinal: 0,
    outsideRegistry: 0,
    forfeit: 0,
    unscored: 0,
    excludedByConfig: 0,
  };
  const games = new Map<string, PriorGame>();
  const conflicted = new Set<string>();
  const counted = new Set<string>();
  const forfeits = new Map<string, PriorForfeit>();
  const unsettled = new Map<string, string>();
  const count = (contestId: string, reason: keyof PriorExcluded) => {
    // A contest is in two feeds when both sides are registry teams: count it once.
    if (counted.has(contestId)) return;
    counted.add(contestId);
    excluded[reason] += 1;
  };

  for (const rows of feeds.values()) {
    for (const row of rows) {
      const c = row.contest;
      const sides = c.teams;
      if (row.calculatedFields.contestState === 1 || c.isDeleted || sides.some((t) => t.isDeleted)) {
        count(c.contestId, 'deleted');
        continue;
      }
      if (row.calculatedFields.contestState !== 4 || sides.length !== 2) {
        count(c.contestId, 'notFinal');
        continue;
      }
      const [a, b] = sides;
      const ta = a.teamId ? byId.get(a.teamId) : undefined;
      const tb = b.teamId ? byId.get(b.teamId) : undefined;
      if (!ta || !tb) {
        count(c.contestId, 'outsideRegistry');
        continue;
      }
      if (a.isForfeit || b.isForfeit) {
        count(c.contestId, 'forfeit');
        forfeits.set(c.contestId, { date: c.date.slice(0, 10), homeSlug: ta.slug, awaySlug: tb.slug });
        continue;
      }
      if (a.score === null || b.score === null) {
        count(c.contestId, 'unscored');
        continue;
      }
      if (Object.hasOwn(excludedIds, c.contestId)) {
        count(c.contestId, 'excludedByConfig');
        continue;
      }
      const neutral = a.homeAwayType === 2 || b.homeAwayType === 2;
      // The host is the side MaxPreps marks 0; at a neutral site the first side stands as "home".
      const flip = b.homeAwayType === 0 && a.homeAwayType !== 0;
      const [home, away] = flip ? [b, a] : [a, b];
      const [th, tw] = flip ? [tb, ta] : [ta, tb];
      const shootout = Object.hasOwn(shootouts, c.contestId) ? shootouts[c.contestId] : undefined;
      const [homeTally, awayTally] = [tallyOf(home), tallyOf(away)];
      if (!shootout && home.score !== away.score && homeTally !== null && awayTally !== null && homeTally !== awayTally) {
        unsettled.set(
          c.contestId,
          `contest ${c.contestId} (${c.date.slice(0, 10)}, ${th.slug} ${home.score}-${away.score} ${tw.slug}): shootout column ${homeTally}-${awayTally}`,
        );
      }
      const game: PriorGame = {
        contestId: c.contestId,
        date: c.date.slice(0, 10),
        homeId: th.id,
        homeSlug: th.slug,
        awayId: tw.id,
        awaySlug: tw.slug,
        homeScore: shootout?.level ?? home.score!,
        awayScore: shootout?.level ?? away.score!,
        site: shootout?.site ?? (neutral ? 'neutral' : 'home'),
      };
      const prev = games.get(c.contestId);
      if (prev) {
        const same =
          prev.homeId === game.homeId
            ? prev.site === game.site && prev.homeScore === game.homeScore && prev.awayScore === game.awayScore
            : prev.site === 'neutral' && game.site === 'neutral' && prev.homeScore === game.awayScore && prev.awayScore === game.homeScore;
        if (!same) conflicted.add(c.contestId);
        continue;
      }
      games.set(c.contestId, game);
    }
  }

  const conflicts = [...conflicted].sort().map((id) => {
    const g = games.get(id)!;
    games.delete(id);
    return `contest ${id} (${g.date}, ${g.homeSlug} v ${g.awaySlug}): the two feeds disagree on the score or the host, so it is left out`;
  });
  // A sport with no ties has no level final: the score was entered before the end (a volleyball match with two of its sets
  // in), so it says who won no more than a blank one does.
  if (!SPORT.scoring.allowsTies) {
    for (const [id, g] of games) {
      if (g.homeScore !== g.awayScore) continue;
      games.delete(id);
      excluded.unscored += 1;
    }
  }
  return {
    games: [...games.values()].sort((x, y) => x.date.localeCompare(y.date) || x.contestId.localeCompare(y.contestId)),
    excluded,
    forfeits: [...forfeits.values()],
    unsettledShootouts: [...unsettled.values()].sort(),
    conflicts,
  };
}
