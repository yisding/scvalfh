/**
 * Volleyball, and the girls varsity 2026 season (src/catalog/sports/shape.ts): the fourth sport
 * (docs/sports/volleyball.md), chosen by `SCVAL_SPORT=volleyball` (src/catalog/sports/current.ts). Values marked [V]
 * were read from a live MaxPreps page on 2026-11-14; each other value says where it comes from.
 *
 * It imports types alone.
 */

import type { Sport, MaxprepsSportSeason } from './shape';

export const VOLLEYBALL = {
  id: 'volleyball',
  name: 'Volleyball',
  noun: 'volleyball',
  abbr: 'VB',
  schemaOrgSport: 'Volleyball',
  /** [V] a school's team context names the sport 'Volleyball'; the girls' team pages sit under /volleyball/. */
  maxpreps: { slug: 'volleyball', sportName: 'Volleyball' },
  /**
   * si.com's girls volleyball segment, 'volleyball' ('girls-volleyball' answers 404; both read 2026-12-24). The
   * volleyball build reads no si.com page (`sblive.backfill` is off in every league, and the JV fetch runs with
   * --no-sblive), and no page links to it.
   */
  sblive: { slug: 'volleyball', replacesZeroZeroTies: false },
  /**
   * [V] "Volleyball, Girls" = 13 in the cifsshome.org widget's Sport select ("Volleyball, Boys" = 11, "Beach
   * Volleyball, Girls" = 232), read 2026-11-14. The SCVAL schedules allow no contest before Aug 27 (first
   * scrimmage Aug 21, sportsmanship game Aug 24), so the window opens Aug 1.
   */
  cifss: { sportId: 13, seasonFrom: '08-01', sections: ['ccs', 'ncs'] },
  /**
   * [V] The CCS calendar is cifccs.org/calendar/Girls_Volleyball (seven events read 2026-11-14). cifccs.org's
   * sport pages answer scripts with 403, so the volleyball page's code was never read: `code` is null and the
   * section link is the calendar page (src/catalog/sports/current-season.ts SOURCE_LINKS).
   */
  ccs: { code: null, calendar: 'Girls_Volleyball' },
  /**
   * A match's margin is its margin in sets (3-0 is three, 3-2 is one; a best-of-three tournament match gives two
   * or one), so the cap of 3 counts every margin in full. Fitted 2026-12-03 as field hockey's were
   * (src/domain/ratings/ratings.ts): the finished 2026 season (594 finals between these 60 teams, Aug 21-Nov 7)
   * replayed day by day, each day predicted from the games before it only, seeded from 2025 (data/volleyball/
   * prior-season.json, 606 finals), and 2025 replayed unseeded (the 508 games after the first 10%).
   * - Scale. Seeded, the Brier score was 0.1450 at the old rule of thumb of 150 Elo points per set, 0.1400 at
   *   200, 0.1392 at 225 and 0.1391 at 250; unseeded 2025 it was 0.1683 at 200, 0.1690 at 225 and 0.1703 at
   *   250. 225 is within a ten-thousandth of the best in both. Over the 594 seeded predictions favorites by
   *   0-100 points won 59% (Elo's curve expects 58%), by 100-200 71% (70%), by 300-400 86% (88%), by 400-600
   *   91% (94%) and by 600 or more 99% (98%); 80% of winners were picked. A 225-point favorite is expected to
   *   win by a set.
   * - Cap. 2 (a 3-0 counted as a 3-1) scored worse at every scale (0.1393 at best, at 300).
   * - Start. One game's weight and full carryover were best or level with the starts fitted the same way: two
   *   and three games scored 0.1435 and 0.1484 at 250. A team's strength over 2025 and over 2026 correlate at
   *   0.89 with a slope of 1.00 (field hockey's: 0.89 and 0.93). Carrying more than all of last season over
   *   (115-150%) scored up to 0.007 better on this one seeded season, which that slope does not explain, so it
   *   is not taken; refit once 2027 can be replayed seeded from 2026.
   * `adjustedScoring` is null: that model is a Poisson fit of goals, which does not describe sets won, so the
   * Elo-adjusted boards are not built.
   */
  ratings: {
    eloPerUnit: 225,
    marginCap: 3,
    startWeight: 1,
    carryover: 1,
    provisionalNote: null,
    adjustedScoring: null,
  },
  /**
   * [V] One line per player (stored in the `field` slot, src/domain/players/player-stats-schema.ts), from the
   * "Attacking", "Serving", "Blocking", "Digging", "Ball Handling" and "Serve Receiving" groups of MaxPreps'
   * rollup: the counts only, since every per-set figure and percentage is recomputed from them. No goalkeeper
   * group, and game notes are not read for stats (`pointsPerGoal` 0).
   */
  stats: {
    model: 'volleyball',
    fieldKeys: [
      'setsPlayed',
      'kills',
      'attackErrors',
      'attackAttempts',
      'aces',
      'serveErrors',
      'serveAttempts',
      'soloBlocks',
      'blockAssists',
      'digs',
      'assists',
      'receptions',
      'receptionErrors',
    ],
    goalieKeys: [],
    pointsPerGoal: 0,
    pointsPerAssist: 0,
  },
  /**
   * A match is the best of five sets (SCVAL Volleyball By-Laws Article IV §2.1, BVAL Girls Volleyball By-Laws
   * §3.7), so it cannot end level and there is no overtime: `overtime` 'none'. What MaxPreps records as a
   * team's score is its sets won (3-1), so the for / against / difference columns count sets. A tournament
   * may play two sets with no third (a 1-1 split, which counts as neither a win nor a loss: SCVAL By-Laws
   * Article III §1.1.2); a split a source records is printed as it stands, never hidden.
   */
  scoring: {
    allowsTies: false,
    overtime: 'none',
    tiebreak: null,
    unit: 'set',
    units: 'sets',
    forAbbr: 'SW',
    againstAbbr: 'SL',
    diffAbbr: 'SD',
    forWords: 'sets won',
    againstWords: 'sets lost',
    diffWords: 'set differential',
  },
} as const satisfies Sport;

/** Girls varsity volleyball, fall 2026. */
export const VOLLEYBALL_GIRLS_SEASON = {
  sport: VOLLEYBALL,
  gender: 'girls',
  primary: 'maxpreps',
  /**
   * si.com's pages and the schools' calendars that are read are field hockey's. cifsshome.org lists more girls
   * volleyball in either Section than the 60 pages a run may read, so a comparison with it would never be complete.
   */
  secondary: [],
  level: 'Varsity',
  /** [V] the hub's `__NEXT_DATA__.query.gendersport` */
  genderSport: 'girls,volleyball',
  /** [V] each team context's `year` */
  year: '26-27',
  archive: '2025-26',
  /** [V] each team context's `sportSeasonName` */
  label: 'Girls Volleyball Varsity Fall 26-27',
  term: 'Fall',
  /** [V] the hub's `query.ssid`, each team context read and the six leagues' standings agree. */
  sportSeasonId: '9f2e0dd1-c299-4f3e-8e0e-744d108b6db7',
  /** [V] the hub's `query.allSeasonId` and each team context's `allSeasonId` agree. */
  allSeasonId: '2059473e-9a9c-400b-b1e2-9a119e64e597',
  /** [V] maxpreps.com/ca/volleyball/ is the girls' hub: `query.gendersport` is 'girls,volleyball'. */
  hubPath: '/ca/volleyball/',
  hubSportSeasonId: null,
  /** [V] each school's season picker: the 26-27 season whose page is `<team URL>jv/`. */
  jvSportSeasonId: 'd23401c4-759f-41af-b044-94497d049dd1',
  /**
   * Not covered yet: the fall sports get the freshman level from their 2027 season.
   * Saint Francis' season list has "Girls Volleyball Freshman Fall 26-27" as 6d93cc95-77a0-485b-b4af-7f6a6555a86c.
   */
  freshmanSportSeasonId: null,
  /**
   * [V] the tournament page every CCS playoff team's schedule names
   * (src/catalog/leagues/config/volleyball/sections.ts).
   */
  ccsBracketPath: '/tournament/TPozgxV2DkGkNEbD5cAlqA/volleyball-26/2026-central-coast-section-girls-volleyball-championship.htm',
} as const satisfies MaxprepsSportSeason;
