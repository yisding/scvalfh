/**
 * Field hockey's JV results as schools publish them (./shape.ts). Few schools publish JV results at all. A sweep on
 * 2026-11-03, for every past JV league game neither MaxPreps nor si.com had a score for, found two; three more were read
 * in the two weeks after. The other school sites found, and the MCAL's schedule page, give dates only.
 *
 * Each page is transcribed whole, and each school's entry says how its page compares with MaxPreps.
 */

import type { JvSchoolSite } from './shape';

export const FIELD_HOCKEY_JV_SCHOOL_SITES: readonly JvSchoolSite[] = [
  // "SCVAL - DeAnza" is on each league line. This page and St. Ignatius' agree on both of their games against each
  // other, and where the two and MaxPreps all have a final they agree on every score but one (at Homestead, Sep 21).
  {
    school: 'saint-francis',
    url: 'https://sfhsathletics.com/sports/jv-field-hockey/schedule',
    readOn: '2026-11-03',
    label: 'Saint Francis’ athletics site',
    games: [
      { dateKey: '2026-09-01', time: '17:15', opponent: 'leigh', home: false, score: [8, 0] },
      { dateKey: '2026-09-03', time: '17:15', opponent: 'christopher', home: true, score: [6, 0] },
      { dateKey: '2026-09-09', time: '17:15', opponent: 'fremont', home: false, score: [5, 0] },
      { dateKey: '2026-09-14', time: '17:15', opponent: 'cupertino', home: true, score: [4, 0] },
      { dateKey: '2026-09-16', time: '17:15', opponent: 'los-altos', home: false, score: [2, 0] },
      { dateKey: '2026-09-22', time: '17:15', opponent: 'gilroy', home: true, score: [9, 0] },
      { dateKey: '2026-09-23', time: '17:15', opponent: 'st-ignatius', home: false, score: [1, 0] },
      { dateKey: '2026-09-28', time: '17:15', opponent: 'homestead', home: true, score: [10, 0] },
      { dateKey: '2026-10-05', time: '17:15', opponent: 'fremont', home: true, score: [3, 0] },
      { dateKey: '2026-10-07', time: '16:45', opponent: 'cupertino', home: false, score: [10, 0] },
      { dateKey: '2026-10-12', time: '17:15', opponent: 'los-altos', home: true, score: [6, 0] },
      { dateKey: '2026-10-19', time: '16:45', opponent: 'st-ignatius', home: true, score: [1, 0] },
      { dateKey: '2026-10-21', time: '16:45', opponent: 'homestead', home: false, score: [3, 0] },
      { dateKey: '2026-10-27', time: '16:45', opponent: 'mitty', home: false, score: [2, 1] },
    ],
  },
  // At Homestead, Sep 21, this page has 6-0 and MaxPreps 5-0.
  {
    school: 'st-ignatius',
    url: 'https://siwildcats.com/sports/jv-field-hockey/schedule',
    readOn: '2026-11-03',
    label: 'St. Ignatius’ athletics site',
    games: [
      { dateKey: '2026-08-31', time: '17:15', opponent: 'tamalpais', home: true, score: [2, 0] },
      { dateKey: '2026-09-10', time: '17:15', opponent: 'mitty', home: false, score: [3, 0] },
      { dateKey: '2026-09-21', time: '17:15', opponent: 'homestead', home: false, score: [6, 0] },
      { dateKey: '2026-09-23', time: '17:15', opponent: 'saint-francis', home: true, score: [0, 1] },
      { dateKey: '2026-09-28', time: '17:15', opponent: 'fremont', home: false, score: [7, 0] },
      { dateKey: '2026-09-30', time: '17:15', opponent: 'cupertino', home: true, score: [7, 0] },
      { dateKey: '2026-10-05', time: '17:15', opponent: 'los-altos', home: true, score: [5, 0] },
      { dateKey: '2026-10-08', time: '17:15', opponent: 'los-altos', home: false, score: [1, 0], opponentForfeit: true },
      { dateKey: '2026-10-14', time: '16:45', opponent: 'homestead', home: true, score: [8, 0] },
      { dateKey: '2026-10-19', time: '16:45', opponent: 'saint-francis', home: false, score: [0, 1] },
      { dateKey: '2026-10-21', time: '16:45', opponent: 'fremont', home: true, score: [4, 0] },
      { dateKey: '2026-10-26', time: '16:45', opponent: 'cupertino', home: false, score: [8, 0] },
    ],
  },
  // The athletic director's weekly update: each issue lists the varsity and JV results of the week before, a JV game as
  // "Won 1 - 0 vs Cupertino" or, when no score was reported, "Played @ Leigh". Its "vs" and "@" are not reliable for
  // the JV lines (the JV game at Saint Ignatius on Oct 14 reads "vs Saint Ignatius"), so each row's host and start time
  // are the issue's own schedule of the week ("Field Hockey @ Los Altos ... JV - 5:15 pm"). Its scores agree with
  // MaxPreps' on every game but one (Los Gatos at Homestead, Sep 2: 3-1 here, 3-2 on MaxPreps). Its Aug 31 game against
  // "Saint Francis (Freshman)", which MaxPreps files as Saint Francis' JV, is left out.
  {
    school: 'homestead',
    url: 'https://docs.google.com/document/d/1t2Gq_2HQvs8_9pm8yEnIqZzV9UkPv9H9NYCTSIaeKK8/edit',
    readOn: '2026-11-15',
    label: 'Homestead’s athletic director’s weekly update',
    games: [
      { dateKey: '2026-09-02', time: '16:00', opponent: 'los-gatos', home: true, score: [1, 3] },
      { dateKey: '2026-09-04', time: '16:00', opponent: 'lynbrook', home: true, score: [2, 1] },
      // Scheduled Wed Sep 9 at Cupertino, 5:15 PM; played Fri Sep 11 (src/domain/levels/jv-corrections.ts dateMoves).
      { dateKey: '2026-09-11', time: '17:15', opponent: 'cupertino', home: false, score: [1, 2] },
      { dateKey: '2026-09-14', time: '17:30', opponent: 'los-altos', home: true, score: [0, 3] },
      { dateKey: '2026-09-15', time: '17:00', opponent: 'leigh', home: false, score: null },
      { dateKey: '2026-09-28', time: '17:15', opponent: 'saint-francis', home: false, score: [0, 10] },
      // The issue dates it "Monday 10/7"; the Monday of that week is Oct 5, the day of the varsity game.
      { dateKey: '2026-10-05', time: '17:15', opponent: 'cupertino', home: true, score: [1, 0] },
      { dateKey: '2026-10-07', time: '17:15', opponent: 'los-altos', home: false, score: null },
      { dateKey: '2026-10-13', time: '15:30', opponent: 'cupertino', home: true, score: [1, 0] },
      { dateKey: '2026-10-14', time: '16:45', opponent: 'st-ignatius', home: false, score: [0, 8] },
    ],
  },
  // The page embeds a published Google Sheet of the season, each result as "Varsity / JV" ("W 3-2 / W 4-0", winner's
  // score first), and a JV start is the time after the slash. Its varsity scores match MaxPreps' on all 22 games. Its
  // JV scores agree with every other source but twice, and both rows are left out so the committed pages never
  // disagree: Sep 9 v Saint Francis ("L 4-0"; 5-0 on Saint Francis' page) and Sep 28 v St. Ignatius ("6-0" with no W/L;
  // 7-0 on St. Ignatius' page). Its "No JV" games (Presentation, Valley Christian twice) have no row.
  {
    school: 'fremont',
    // The page embeds the schedule as a published Google Sheet, "FHS Field Hockey Schedule 2026-2027".
    url: 'https://www.fremonthsathletics.org/field-hockey#fhschedule',
    readOn: '2026-11-15',
    label: 'Fremont’s athletics site',
    games: [
      { dateKey: '2026-08-27', time: '17:15', opponent: 'santa-clara', home: true, score: [4, 0] },
      { dateKey: '2026-08-28', time: '17:15', opponent: 'cupertino', home: false, score: [1, 0] },
      { dateKey: '2026-09-01', time: '17:15', opponent: 'monta-vista', home: true, score: [4, 0] },
      // Sep 9 v Saint Francis left out: "L 4-0" here, 5-0 on Saint Francis' page (kept above).
      { dateKey: '2026-09-11', time: '17:15', opponent: 'lynbrook', home: false, score: [4, 0] },
      { dateKey: '2026-09-16', time: '17:15', opponent: 'cupertino', home: false, score: [1, 0] },
      { dateKey: '2026-09-18', time: '17:15', opponent: 'homestead', home: true, score: [3, 0] },
      { dateKey: '2026-09-21', time: '17:15', opponent: 'los-altos', home: true, score: [0, 2] },
      { dateKey: '2026-09-23', time: '17:15', opponent: 'prospect', home: false, score: [3, 0] },
      { dateKey: '2026-09-24', time: '16:45', opponent: 'bella-vista', home: true, score: [3, 0] },
      // Sep 28 v St. Ignatius left out: "6-0" here (no W/L), 7-0 on St. Ignatius' page (kept above).
      { dateKey: '2026-09-30', time: '17:15', opponent: 'homestead', home: false, score: [2, 0] },
      { dateKey: '2026-10-02', time: '16:45', opponent: 'carmel', home: true, score: [2, 0] },
      { dateKey: '2026-10-05', time: '17:15', opponent: 'saint-francis', home: false, score: [0, 3] },
      { dateKey: '2026-10-14', time: '15:30', opponent: 'los-altos', home: false, score: [1, 0] },
      { dateKey: '2026-10-16', time: '16:45', opponent: 'cupertino', home: true, score: [4, 0] },
      { dateKey: '2026-10-19', time: '16:45', opponent: 'palo-alto', home: false, score: [6, 0] },
      { dateKey: '2026-10-21', time: '16:45', opponent: 'st-ignatius', home: false, score: [0, 4] },
      { dateKey: '2026-10-28', time: '16:45', opponent: 'homestead', home: true, score: [2, 2] },
    ],
  },
  // Home Campus. The page scores all 13 of the school's JV games, and MaxPreps agrees on 11. On the other two (at Monta
  // Vista Sep 10, 4-0 here and 3-0 on MaxPreps; Los Gatos Sep 15, 12-0 here and 7-2 on MaxPreps) si.com agrees with the
  // page, so ../jv-corrections.ts rescores those MaxPreps rows before the merge and every row here agrees.
  {
    school: 'santa-clara',
    // Home Campus: the list loads by script (admin-ajax.php load_schedule_results_full, level_id 10, year 2026-27).
    url: 'https://www.schsathletics.com/lower/field-hockey-junior-varsity/schedule-results/',
    readOn: '2026-11-16',
    label: 'Santa Clara’s athletics site',
    games: [
      { dateKey: '2026-08-24', time: '17:15', opponent: 'homestead', home: false, score: [0, 4] },
      { dateKey: '2026-08-27', time: '17:15', opponent: 'fremont', home: false, score: [0, 4] },
      { dateKey: '2026-09-01', time: '17:30', opponent: 'cupertino', home: false, score: [0, 2] },
      { dateKey: '2026-09-10', time: '17:20', opponent: 'monta-vista', home: false, score: [0, 4] },
      { dateKey: '2026-09-15', time: '17:20', opponent: 'los-gatos', home: true, score: [0, 12] },
      { dateKey: '2026-09-17', time: '17:20', opponent: 'mitty', home: false, score: [0, 7] },
      { dateKey: '2026-09-29', time: '17:20', opponent: 'palo-alto', home: true, score: [2, 2] },
      // "vs Lynbrook" with no venue; MaxPreps has Lynbrook at Santa Clara too.
      { dateKey: '2026-10-01', time: '17:20', opponent: 'lynbrook', home: true, score: [0, 1] },
      { dateKey: '2026-10-06', time: '17:20', opponent: 'monta-vista', home: true, score: [0, 1] },
      { dateKey: '2026-10-08', time: '17:30', opponent: 'los-gatos', home: false, score: [0, 6] },
      { dateKey: '2026-10-13', time: '16:45', opponent: 'mitty', home: true, score: [0, 7] },
      { dateKey: '2026-10-22', time: '16:45', opponent: 'palo-alto', home: false, score: [2, 4] },
      { dateKey: '2026-10-27', time: '17:30', opponent: 'lynbrook', home: false, score: [1, 7] },
    ],
  },
];
