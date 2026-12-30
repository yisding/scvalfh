/**
 * Basketball, and the boys varsity 2026-27 season (src/catalog/sports/shape.ts): the third sport
 * (docs/sports/basketball.md), chosen by `SCVAL_SPORT=basketball` (src/catalog/sports/current.ts). Values marked [V]
 * were read from a live response on 2026-11-10; each other value says where it comes from.
 *
 * It imports types alone.
 */

import type { Sport, MaxprepsSportSeason } from './shape';

export const BASKETBALL = {
  id: 'basketball',
  name: 'Basketball',
  noun: 'basketball',
  abbr: 'BB',
  schemaOrgSport: 'Basketball',
  /** [V] a school's season list names the sport 'Basketball'; the boys' team pages sit under /basketball/. */
  maxpreps: { slug: 'basketball', sportName: 'Basketball' },
  /**
   * [V] si.com's boys basketball segment is plain `basketball` (its scoreboard heads "Boys Basketball",
   * genderSport key BOYS_BASKETBALL; `boys-basketball` is a 404, read 2026-11-21). The scoreboards, the team
   * games pages and the JV team pages sit under it. A basketball game cannot end level, so rule 4c never applies.
   */
  sblive: { slug: 'basketball', replacesZeroZeroTies: false },
  /**
   * [V] "Basketball, Boys" = 3 in the cifsshome.org widget's Sport select ("Basketball, Girls" = 12). The SCVAL
   * boys schedules allow no contest before Nov 23 (first scrimmage Nov 16, sportsmanship games Nov 19), so the
   * window opens Nov 1.
   */
  cifss: { sportId: 3, seasonFrom: '11-01', sections: ['ccs', 'ncs'] },
  /**
   * [V] The CCS calendar is cifccs.org/calendar/Basketball (one feed for both programs, ten events read
   * 2026-11-10). cifccs.org's sport pages answer scripts with 405, so the basketball page's code was never
   * read: `code` is null and the section link is the calendar page (src/catalog/sports/current-season.ts SOURCE_LINKS).
   */
  ccs: { code: null, calendar: 'Basketball' },
  /**
   * The scale and the cap are fitted on one season, unseeded; the start's weight and carryover are not fitted.
   * Fitted 2026-12-03: 2025-26 (the 1,403 finals between the 133 teams the registry then held, of the finals now
   * in data/basketball/prior-season.json) replayed day by day, each day predicted from the games before it only, unseeded, the 1,240 games after the
   * first 10%. The first rule of thumb (25 Elo points per point, a cap of 20) was checked on 2026-11-10 against
   * the 114 finals of the 15 SCVAL teams, when the registry held no others.
   * - Cap. With 133 teams a blowout between leagues of different strength says something: the Brier score at
   *   the best scale for each cap was 0.1493 at 20, 0.1459 at 30, 0.1444 at 40 and 0.1447-0.1449 at 50, 60 and
   *   no cap. Winners picked: 78.2% at 20, 79.1% at 40.
   * - Scale. At a cap of 40, 0.1444 at 25 and 28 Elo points per point, 0.1448 at 30; over the second half of the
   *   season, when ratings rest on more games (as seeded ones do from the start), 0.1244 at 25 and 0.1229 at
   *   30. 30 is within four ten-thousandths of the best in both (the old 25 at a cap of 20: 0.1531 and 0.1352).
   *   Over that second half favorites by 0-100 points won 55% (Elo's curve expects 57%), by 100-200 73% (70%),
   *   by 200-300 83% (81%), by 300-400 87% (88%), by 400-600 97% (94%), by 600 or more 99% (99%). A 100-point
   *   favorite is expected to win by about three.
   * - This season, seeded. Its first 77 finals between these teams (Nov 19-Dec 2) scored 0.1446 here and 0.1359
   *   at the old 25 and 20, a gap inside the noise of 77 games (95% bootstrap interval of old minus new,
   *   -0.029 to +0.010; over 2025-26's 1,240 it is +0.004 to +0.013). The gap is a handful of early upsets the
   *   wider scale was surer of (Cupertino over Santa Teresa by 1, favored here by 491). Recheck with the start.
   * - Start. Not fitted: that needs this season replayed seeded from 2025-26, and on 2026-12-03 it had 77
   *   finals (field hockey's start was fitted on 196). Over those 77, one game's weight and full carryover
   *   were best of 0.5-3 games and 85-115%. Refit `startWeight` and `carryover` once it has about 200;
   *   `provisionalNote` says so on the Elo board until then.
   * `adjustedScoring` is null: that model is a Poisson fit of goals, which does not describe basketball scores,
   * so the Elo-adjusted boards are not built.
   */
  ratings: {
    eloPerUnit: 30,
    marginCap: 40,
    startWeight: 1,
    carryover: 1,
    provisionalNote:
      'For basketball the scale and the margin limit are fitted to last season alone, and how much of it a team carries into this one is not yet checked, so read a rating to the nearest 50.',
    adjustedScoring: null,
  },
  /**
   * [V] One line per player (stored in the `field` slot, src/domain/players/player-stats-schema.ts), from the
   * "Shooting" and "Totals" groups of MaxPreps' rollup (Palo Alto's 2025-26 sheet, read 2026-11-10):
   * the counts only, since every per-game figure and percentage is recomputed from them. No goalkeeper
   * group, and game notes are not read for stats (`pointsPerGoal` 0).
   */
  stats: {
    model: 'basketball',
    fieldKeys: [
      'gamesPlayed',
      'minutes',
      'points',
      'fieldGoalsMade',
      'fieldGoalAttempts',
      'threePointsMade',
      'threePointAttempts',
      'freeThrowsMade',
      'freeThrowAttempts',
      'offensiveRebounds',
      'defensiveRebounds',
      'rebounds',
      'assists',
      'steals',
      'blocks',
      'turnovers',
      'personalFouls',
    ],
    goalieKeys: [],
    pointsPerGoal: 0,
    pointsPerAssist: 0,
  },
  scoring: {
    allowsTies: false,
    overtime: 'until-decided',
    tiebreak: null,
    unit: 'point',
    units: 'points',
    forAbbr: 'PF',
    againstAbbr: 'PA',
    diffAbbr: 'PD',
    forWords: 'points for',
    againstWords: 'points against',
    diffWords: 'point differential',
  },
} as const satisfies Sport;

/** Boys varsity basketball, winter 2026-27. */
export const BASKETBALL_BOYS_SEASON = {
  sport: BASKETBALL,
  gender: 'boys',
  primary: 'maxpreps',
  /** The schools' calendars that are read are field hockey's. */
  secondary: ['sblive', 'cifss'],
  level: 'Varsity',
  /** [V] the boys hub's `__NEXT_DATA__.query.gendersport` */
  genderSport: 'boys,basketball',
  /** [V] leagues/{id}/v1 .year (Santa Clara Valley - De Anza, Santa Clara Valley - El Camino) */
  year: '26-27',
  archive: '2025-26',
  /** [V] team-context .sportSeasonName, and Gunn's and Los Altos' school season lists */
  label: 'Boys Basketball Varsity Winter 26-27',
  term: 'Winter',
  /** [V] Gunn's and Los Altos' season lists ("Boys Basketball Varsity Winter 26-27"), confirmed by team-context. */
  sportSeasonId: 'a5dadf08-21fb-4889-bd84-1d0c6816e29a',
  /** [V] the same season-list entry and team-context agree */
  allSeasonId: 'a42c7ea4-0907-491e-b56f-a2d31a45bf19',
  /**
   * [V] maxpreps.com/ca/basketball/ is the boys' hub: `__NEXT_DATA__.query` has gendersport 'boys,basketball', this
   * ssid and allSeasonId.
   */
  hubPath: '/ca/basketball/',
  hubSportSeasonId: null,
  /**
   * [V] Gunn's and Los Altos' season lists ("Boys Basketball JV Winter 26-27") and maxpreps.com/ca/basketball/jv/
   * agree.
   */
  jvSportSeasonId: 'd0f0932b-e598-4b10-ba5a-f790f3fff4c3',
  /** [V] Saint Francis' season list (team-context, "Boys Basketball Freshman Winter 26-27"), read 2026-11-25. */
  freshmanSportSeasonId: 'fcf13999-aa10-47ab-a353-c5d0f888eb63',
  /** MaxPreps has no 2027 CCS boys basketball tournament page yet. */
  ccsBracketPath: null,
} as const satisfies MaxprepsSportSeason;
