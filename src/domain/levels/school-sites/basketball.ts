/**
 * Boys basketball's JV and freshman results as schools publish them (./shape.ts), read 2026-12-25 for the past games
 * MaxPreps has no score for: only those are here. Each school's entry says how the rest of its page compares with
 * MaxPreps.
 *
 * A school's pages at the freshman level are one for each team it fields, so two rows of one school can be two teams'.
 */

import type { JvSchoolSite } from './shape';

export const BASKETBALL_JV_SCHOOL_SITES: readonly JvSchoolSite[] = [
  // Agrees with MaxPreps on all four games both score.
  {
    school: 'saint-francis',
    url: 'https://sfhsathletics.com/sports/jv-mens-basketball/schedule',
    readOn: '2026-12-25',
    label: 'Saint Francis’ athletics site',
    games: [
      { dateKey: '2026-11-25', time: '13:30', opponent: { teamId: 'a34f251c-c120-40b8-b1ef-d17d0e8baa69', name: 'Las Lomas' }, home: true, score: [60, 32] },
      { dateKey: '2026-12-02', time: '17:30', opponent: 'sacred-heart-prep', home: false, score: [64, 19] },
    ],
  },
  {
    school: 'sacred-heart-prep',
    url: 'https://www.shschools.org/page/z-2021-hpr-shp-team-detail?Team=144870&fromId=277497',
    readOn: '2026-12-25',
    label: 'Sacred Heart Prep’s athletics site',
    games: [
      { dateKey: '2026-12-02', time: '17:30', opponent: 'saint-francis', home: true, score: [19, 64] },
    ],
  },
  // Agrees with MaxPreps on all five games both score.
  {
    school: 'st-ignatius',
    url: 'https://siwildcats.com/sports/mensjvbasketball/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'St. Ignatius’ athletics site',
    games: [
      { dateKey: '2026-11-25', time: '15:00', opponent: { teamId: 'c510b298-3a73-4bcf-8855-96c998d8e26e', name: 'De La Salle' }, home: false, score: [57, 64] },
    ],
  },
  // Home Campus: the list loads by script. Agrees with MaxPreps on all five games both score.
  {
    school: 'gunn',
    url: 'https://www.gunnathletics.com/lower/basketball-boys-junior-varsity/schedule-results/',
    readOn: '2026-12-25',
    label: 'Gunn’s athletics site',
    games: [
      { dateKey: '2026-12-23', time: '17:30', opponent: 'leland', home: true, score: [29, 49] },
    ],
  },
  // Prints the winner's score first, with W or L. Agrees with MaxPreps on six of the seven games both score, and on the
  // winner of the seventh.
  {
    school: 'menlo',
    url: 'https://www.menloschool.org/athletics/us-boys-junior-varsity-basketball/',
    readOn: '2026-12-25',
    label: 'Menlo’s athletics site',
    games: [
      // At the Menlo-Atherton tournament, which the page dates Saturday 12/12; both teams played others that day.
      { dateKey: '2026-12-11', time: null, opponent: 'mountain-view', home: false, score: [38, 39] },
    ],
  },
  // Agrees with MaxPreps on all six games both score.
  {
    school: 'valley-christian',
    url: 'https://gowarriors.net/sports/junior-varsity-mens-basketball/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'Valley Christian’s athletics site',
    games: [
      { dateKey: '2026-12-15', time: '17:30', opponent: 'leigh', home: false, score: [66, 62] },
    ],
  },
];

export const BASKETBALL_FRESHMAN_SCHOOL_SITES: readonly JvSchoolSite[] = [
  // The Brown team. Agrees with MaxPreps on all three games both score.
  {
    school: 'saint-francis',
    url: 'https://sfhsathletics.com/sports/freshman-mens-brown-bball/schedule',
    readOn: '2026-12-25',
    label: 'Saint Francis’ athletics site',
    games: [
      { dateKey: '2026-12-05', time: '12:00', opponent: 'sequoia', home: true, score: [64, 17] },
    ],
  },
  // The White team. A few points off MaxPreps on two of the four games both score, so only the game Menlo's page has
  // too is here. Its Dec 17 game with Fremont (37-53) is left out for that.
  {
    school: 'saint-francis',
    url: 'https://sfhsathletics.com/sports/freshman-mens-white-bball/schedule',
    readOn: '2026-12-25',
    label: 'Saint Francis’ athletics site',
    games: [
      { dateKey: '2026-12-10', time: '18:00', opponent: 'menlo', home: false, score: [42, 40] },
    ],
  },
  // Prints the winner's score first, with W or L. Agrees with MaxPreps on four of the five games both score, and on the
  // winner of the fifth.
  {
    school: 'menlo',
    url: 'https://www.menloschool.org/athletics/us-boys-frosh-basketball/',
    readOn: '2026-12-25',
    label: 'Menlo’s athletics site',
    games: [
      { dateKey: '2026-11-28', time: '12:30', opponent: 'jefferson', home: true, score: [20, 44] },
      { dateKey: '2026-12-04', time: '17:30', opponent: 'santa-cruz', home: true, score: [41, 51] },
      { dateKey: '2026-12-10', time: '18:00', opponent: 'saint-francis', home: true, score: [40, 42] },
    ],
  },
  // The White team ("Freshman B"). Agrees with MaxPreps on the one game both score, and with St. Ignatius' page.
  {
    school: 'bellarmine',
    url: 'https://bcpathletics.com/sports/freshman-b-basketball/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'Bellarmine’s athletics site',
    games: [
      { dateKey: '2026-12-02', time: '15:30', opponent: 'kings-academy', home: false, score: [56, 49] },
      // The two schools’ other freshman teams met at 4:30 that day (Bellarmine 43, St. Ignatius 34); MaxPreps has one
      // row.
      { dateKey: '2026-12-03', time: '15:00', opponent: 'st-ignatius', home: true, score: [25, 33] },
      { dateKey: '2026-12-09', time: '15:30', opponent: 'priory', home: false, score: [44, 37] },
      { dateKey: '2026-12-19', time: '10:00', opponent: 'mitty', home: false, score: [35, 19] },
    ],
  },
  // The Blue team. Bellarmine's page agrees on Dec 3.
  {
    school: 'st-ignatius',
    url: 'https://siwildcats.com/sports/mens-basketball-frosh-blue-/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'St. Ignatius’ athletics site',
    games: [
      { dateKey: '2026-12-03', time: '15:00', opponent: 'bellarmine', home: false, score: [33, 25] },
      // At the Clayton Valley tournament.
      { dateKey: '2026-12-21', time: '13:00', opponent: { teamId: '87282a7f-872a-4aef-bd98-9a5b8a6fd154', name: 'California' }, home: false, score: [49, 39] },
    ],
  },
  // Agrees with MaxPreps on three of the four games both score; the fourth is a point apart.
  {
    school: 'palma',
    url: 'https://palmaathletics.org/sports/freshman-boys-basketball/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'Palma’s athletics site',
    games: [
      // At the Salinas tournament.
      { dateKey: '2026-12-04', time: null, opponent: 'carmel', home: true, score: [65, 44] },
    ],
  },
  // Agrees with MaxPreps on five of the seven games both score, and on the winner of the other two.
  {
    school: 'sacred-heart-prep',
    url: 'https://www.shschools.org/page/z-2021-hpr-shp-team-detail?Team=157372&fromId=277497',
    readOn: '2026-12-25',
    label: 'Sacred Heart Prep’s athletics site',
    games: [
      { dateKey: '2026-12-08', time: '19:00', opponent: 'carlmont', home: false, score: [38, 62] },
    ],
  },
  // Agrees with MaxPreps on three of the four games both score, and on the winner of the fourth.
  {
    school: 'valley-christian',
    url: 'https://gowarriors.net/sports/freshman-mens-basketball/schedule/2026-27',
    readOn: '2026-12-25',
    label: 'Valley Christian’s athletics site',
    games: [
      { dateKey: '2026-12-19', time: '11:30', opponent: 'mitty', home: false, score: [52, 55] },
    ],
  },
];
