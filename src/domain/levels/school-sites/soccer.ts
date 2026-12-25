/**
 * Girls soccer's JV results as schools publish them (./shape.ts), read 2026-12-25 for the past JV games MaxPreps has no
 * score for. The other sites looked at give dates alone.
 */

import type { JvSchoolSite } from './shape';

export const SOCCER_JV_SCHOOL_SITES: readonly JvSchoolSite[] = [
  // Agrees with MaxPreps on all three games both score.
  {
    school: 'riordan',
    url: 'https://riordanathletics.com/sports/jv-girls-soccer/schedule',
    readOn: '2026-12-25',
    label: 'Riordan’s athletics site',
    games: [
      { dateKey: '2026-12-19', time: '11:00', opponent: 'sacred-heart-cathedral', home: true, score: [0, 3] },
    ],
  },
];
