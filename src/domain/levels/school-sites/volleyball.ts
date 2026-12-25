/**
 * Girls volleyball's JV results as schools publish them (./shape.ts), read 2026-12-25, after the season: every past JV
 * match with no score on MaxPreps was looked for on both schools' sites. Scores are sets won.
 *
 * Only the matches MaxPreps has no score for are here. Each school's entry says how the rest of its page compares with
 * MaxPreps. Most of the other sites looked at give dates alone, or do not open to a plain reader.
 */

import type { JvSchoolSite } from './shape';

export const VOLLEYBALL_JV_SCHOOL_SITES: readonly JvSchoolSite[] = [
  // The Junior Varsity tab. Agrees with MaxPreps on three of the four matches both score, and on the winner of the
  // fourth (at Watsonville, Sep 1). Its Oct 5 match at Seaside is left out: 3-0 to Everett Alvarez is the varsity score
  // of that day the wrong way round.
  {
    school: 'everett-alvarez',
    url: 'https://www.everettalvarezathletics.com/sport/volleyball/girls/?tab=schedule',
    readOn: '2026-12-25',
    label: 'Everett Alvarez’s athletics site',
    games: [
      { dateKey: '2026-08-27', time: '17:00', opponent: 'soledad', home: false, score: [0, 2] },
      { dateKey: '2026-09-08', time: '17:00', opponent: 'pajaro-valley', home: false, score: [2, 1] },
      { dateKey: '2026-09-17', time: '17:00', opponent: 'north-salinas', home: false, score: [2, 1] },
      { dateKey: '2026-09-29', time: '17:00', opponent: 'marina-mariners', home: true, score: [2, 0] },
      { dateKey: '2026-10-01', time: '17:00', opponent: 'greenfield', home: true, score: [2, 1] },
      { dateKey: '2026-10-22', time: '17:00', opponent: 'marina-mariners', home: false, score: [2, 1] },
      { dateKey: '2026-10-28', time: '17:00', opponent: 'seaside', home: true, score: [2, 0] },
    ],
  },
  // Agrees with MaxPreps on all nine matches both score.
  {
    school: 'valley-christian',
    url: 'https://gowarriors.net/sports/jvwvb/schedule/2026',
    readOn: '2026-12-25',
    label: 'Valley Christian’s athletics site',
    games: [
      { dateKey: '2026-08-28', time: '17:00', opponent: 'carlmont', home: false, score: [1, 2] },
      { dateKey: '2026-09-10', time: '17:30', opponent: 'sobrato', home: false, score: [2, 0] },
      { dateKey: '2026-10-06', time: '16:30', opponent: 'saint-francis', home: true, score: [0, 2] },
      { dateKey: '2026-10-15', time: '16:30', opponent: 'mitty', home: false, score: [0, 2] },
      { dateKey: '2026-10-22', time: '16:30', opponent: 'saint-francis', home: false, score: [0, 2] },
      { dateKey: '2026-10-28', time: '16:30', opponent: 'st-ignatius', home: true, score: [0, 2] },
    ],
  },
  // Student stories, one sentence a match ("the final score being 3-0 for Varsity and 2-0 for JV!"). Every varsity
  // score in them is MaxPreps', 14 of 14. They give no start time, and a host only for Sep 1 and Oct 22; the others'
  // are the league schedule's.
  {
    school: 'yerba-buena',
    url: 'https://ybsn.org/girls-vb-articles-26-27',
    readOn: '2026-12-25',
    label: 'Yerba Buena’s student news site',
    games: [
      { dateKey: '2026-09-01', time: null, opponent: 'james-lick', home: true, score: [2, 0] },
      { dateKey: '2026-09-03', time: null, opponent: 'san-jose', home: false, score: [2, 0] },
      { dateKey: '2026-09-08', time: null, opponent: 'oak-grove', home: true, score: [2, 0] },
      { dateKey: '2026-09-17', time: null, opponent: 'andrew-hill', home: true, score: [2, 0] },
      { dateKey: '2026-09-22', time: null, opponent: 'mt-pleasant', home: false, score: [2, 0] },
      { dateKey: '2026-09-24', time: null, opponent: 'james-lick', home: false, score: [2, 0] },
      { dateKey: '2026-10-22', time: null, opponent: 'mt-pleasant', home: true, score: [2, 0] },
    ],
  },
  // Agrees with MaxPreps on all 12 matches both score, and with the opponent's page on all 10 another page here has.
  {
    school: 'saint-francis',
    url: 'https://sfhsathletics.com/sports/jv-womens-volleyball/schedule',
    readOn: '2026-12-25',
    label: 'Saint Francis’ athletics site',
    games: [
      { dateKey: '2026-09-02', time: '16:30', opponent: { teamId: '12616b84-157c-48d3-b353-434576d9df8d', name: 'Redwood' }, home: true, score: [2, 0] },
      { dateKey: '2026-09-24', time: '16:30', opponent: 'mitty', home: false, score: [1, 2] },
      { dateKey: '2026-10-06', time: '16:30', opponent: 'valley-christian', home: false, score: [2, 0] },
      { dateKey: '2026-10-08', time: '16:30', opponent: 'riordan', home: true, score: [2, 0] },
      { dateKey: '2026-10-13', time: '16:30', opponent: 'mitty', home: true, score: [1, 2] },
      { dateKey: '2026-10-15', time: '16:30', opponent: 'st-ignatius', home: false, score: [1, 2] },
      { dateKey: '2026-10-22', time: '16:30', opponent: 'valley-christian', home: true, score: [2, 0] },
      { dateKey: '2026-10-28', time: '16:30', opponent: 'riordan', home: false, score: [2, 1] },
    ],
  },
  // Agrees with MaxPreps on four of the five matches both score; Salinas at Palma, Oct 15, is 2-0 here and 3-0 there.
  {
    school: 'palma',
    url: 'https://palmaathletics.org/sports/womens-junior-varsity-volleyball/schedule/2026',
    readOn: '2026-12-25',
    label: 'Palma’s athletics site',
    games: [
      { dateKey: '2026-09-08', time: '16:30', opponent: 'castilleja', home: true, score: [2, 1] },
      { dateKey: '2026-09-17', time: '17:00', opponent: 'pacific-grove', home: false, score: [1, 2] },
      { dateKey: '2026-09-23', time: '17:00', opponent: 'salinas', home: false, score: [1, 2] },
      { dateKey: '2026-09-25', time: '17:00', opponent: 'santa-catalina', home: true, score: [2, 0] },
      { dateKey: '2026-09-29', time: '17:00', opponent: 'monte-vista-christian', home: false, score: [0, 2] },
      { dateKey: '2026-10-01', time: '17:00', opponent: 'hollister', home: true, score: [2, 0] },
      { dateKey: '2026-10-05', time: '17:00', opponent: 'carmel', home: false, score: [1, 2] },
      { dateKey: '2026-10-13', time: '17:00', opponent: 'pacific-grove', home: true, score: [1, 2] },
      { dateKey: '2026-10-20', time: '17:00', opponent: 'santa-catalina', home: false, score: [2, 0] },
      { dateKey: '2026-10-22', time: '17:00', opponent: 'monte-vista-christian', home: true, score: [2, 1] },
      { dateKey: '2026-10-26', time: '17:00', opponent: 'hollister', home: false, score: [2, 0] },
      { dateKey: '2026-10-28', time: '17:00', opponent: 'carmel', home: true, score: [0, 2] },
    ],
  },
  // Agrees with MaxPreps on all five matches both score. It prints some matches as set points alone, winner's first or
  // not, with W or L; the sets are counted from those.
  {
    school: 'menlo',
    url: 'https://www.menloschool.org/athletics/us-girls-junior-varsity-volleyball/',
    readOn: '2026-12-25',
    label: 'Menlo’s athletics site',
    games: [
      { dateKey: '2026-09-15', time: '17:00', opponent: 'sacred-heart-prep', home: true, score: [0, 2] },
      { dateKey: '2026-09-24', time: '17:00', opponent: 'presentation', home: true, score: [2, 1] },
      { dateKey: '2026-10-01', time: '17:00', opponent: 'harker', home: false, score: [0, 2] },
      { dateKey: '2026-10-20', time: '16:30', opponent: 'presentation', home: false, score: [0, 2] },
      { dateKey: '2026-10-22', time: '17:00', opponent: 'kings-academy', home: false, score: [2, 1] },
    ],
  },
  // Agrees with MaxPreps on all eight matches both score.
  {
    school: 'sacred-heart-prep',
    url: 'https://www.shschools.org/page/z-2021-hpr-shp-team-detail?Team=144503',
    readOn: '2026-12-25',
    label: 'Sacred Heart Prep’s athletics site',
    games: [
      { dateKey: '2026-09-15', time: '17:00', opponent: 'menlo', home: false, score: [2, 0] },
      { dateKey: '2026-09-24', time: '17:15', opponent: 'harker', home: false, score: [2, 0] },
      { dateKey: '2026-10-01', time: '16:30', opponent: 'presentation', home: false, score: [2, 0] },
      { dateKey: '2026-10-15', time: '17:15', opponent: 'kings-academy', home: false, score: [2, 0] },
    ],
  },
  // Agrees with MaxPreps on nine of the ten matches both score, and with Saint Francis' page on both of theirs.
  {
    school: 'riordan',
    url: 'https://riordanathletics.com/sports/jv-girls-volleyball/schedule/2026',
    readOn: '2026-12-25',
    label: 'Riordan’s athletics site',
    games: [
      { dateKey: '2026-10-06', time: '16:30', opponent: 'mitty', home: false, score: [0, 2] },
      { dateKey: '2026-10-08', time: '16:30', opponent: 'saint-francis', home: false, score: [0, 2] },
      { dateKey: '2026-10-28', time: '16:30', opponent: 'saint-francis', home: true, score: [1, 2] },
    ],
  },
  // Agrees with MaxPreps on all 11 matches both score. It prints each set's points too.
  {
    school: 'st-ignatius',
    url: 'https://siwildcats.com/sports/womens-jv-volleyball/schedule/2026',
    readOn: '2026-12-25',
    label: 'St. Ignatius’ athletics site',
    games: [
      { dateKey: '2026-10-15', time: '16:30', opponent: 'saint-francis', home: true, score: [2, 1] },
      { dateKey: '2026-10-20', time: '16:30', opponent: 'mitty', home: false, score: [0, 2] },
      { dateKey: '2026-10-28', time: '16:30', opponent: 'valley-christian', home: false, score: [2, 0] },
    ],
  },
  // Agrees with MaxPreps on all 30 matches both score.
  {
    school: 'sacred-heart-cathedral',
    url: 'https://shcathletics.com/sports/girls-junior-varsity-volleyball/schedule',
    readOn: '2026-12-25',
    label: 'Sacred Heart Cathedral’s athletics site',
    games: [
      { dateKey: '2026-10-28', time: '16:30', opponent: 'mitty', home: true, score: [1, 2] },
    ],
  },
];
