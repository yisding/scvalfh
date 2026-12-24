/**
 * Girls volleyball's entries in the corrections ledger (./shape.ts). Read 2026-12-24.
 *  - Matches MaxPreps lists twice. The pipeline drops a second row by itself only inside one division
 *    (src/ingest/claims/phantom-pairs.ts); these name a school of another league or one outside the registry, so they
 *    are named here.
 */

import type { FixtureLedger } from './shape';

export const VOLLEYBALL_LEDGER: FixtureLedger = {
  fixtures: [
    // Both rows were created on Oct 19, seven seconds apart (21:01:21 and 21:01:28), for the same 8:00 AM start. The
    // first was given its score the next day; the second never was, and read as a missing result.
    {
      dateKey: '2026-09-26',
      home: 'sacred-heart-cathedral',
      away: 'balboa-sf',
      sources: {
        maxpreps: '8da7ad2a-a753-4397-afe7-1f0bd64bc466',
        maxprepsDuplicates: {
          '030db3d8-cf56-47ac-afad-122c35db544d': 'Balboa vs Sacred Heart Cathedral, Sep 26 with no score: a second MaxPreps row for their 8:00 AM tournament match (8da7ad2a, Sacred Heart Cathedral 2-0), created seven seconds after it',
        },
      },
    },
    // Both rows were created on Oct 10, three seconds apart (22:45:53 and 22:45:56), for the same 2:00 PM start, with
    // the same set scores and, player for player, the same King's Academy box score. It gave The King's Academy a win
    // and a match's stats too many. The row kept is the one at a neutral site, as MaxPreps has The King's Academy's
    // other three matches of the day; American is outside the registry, so the ledger asks for that site's citation.
    {
      dateKey: '2026-10-10',
      home: 'kings-academy',
      away: 'american',
      sources: {
        maxpreps: '7fd40b6f-bc53-4c82-a00a-be2efae4fec5',
        maxprepsDuplicates: {
          '2423c119-7295-4e4f-886e-791f8e820a63': 'The King’s Academy at American, Oct 10: a second MaxPreps row for their 2:00 PM tournament match (7fd40b6f), created three seconds after it, with the same set scores (16-25, 25-20, 15-11) and box score',
        },
      },
      neutral: {
        source: 'A tournament match, which MaxPreps lists at a neutral site, as it does The King’s Academy’s other three of the day',
        url: 'https://www.maxpreps.com/ca/volleyball/match/american-fremont-vs-kings-academy-sunnyvale/10-10-2026/?c=7fd40b6f-bc53-4c82-a00a-be2efae4fec5',
      },
    },
    // Leigh entered its Bay Area Classic match with Mercy of Burlingame against Mercy of San Francisco (Sep 21), a team
    // with no other match on MaxPreps this season; Mercy Burlingame entered the same match itself a week later, with
    // the same 4:00 PM start and the same set scores, and its row carries the event's name.
    {
      dateKey: '2026-09-12',
      home: 'mercy-burlingame',
      away: 'leigh',
      sources: {
        maxpreps: '65e1dbe1-509e-4ddc-a944-a08abdcc71e0',
        maxprepsDuplicates: {
          'fa4f493b-8bed-426f-a776-6ce07227925f': 'Mercy (San Francisco) vs Leigh, Sep 12: a second MaxPreps row for Leigh’s 4:00 PM Bay Area Classic match with Mercy of Burlingame (65e1dbe1), entered against the wrong Mercy, with the same set scores (26-24, 16-25, 15-8)',
        },
      },
    },
    // Gonzales entered its league match at King City against King City of Missouri (Oct 2), a team with no other match
    // on MaxPreps this season; the row against King City (King City, CA) was added on Oct 22, same start, same 3-0.
    {
      dateKey: '2026-09-25',
      home: 'king-city',
      away: 'gonzales',
      sources: {
        maxpreps: '0a4d6b3a-3683-4695-be3a-ea4c9fd17567',
        maxprepsDuplicates: {
          'b60c83d7-aeae-4964-bc06-2fc592106c95': 'Gonzales at King City (Missouri), Sep 25: a second MaxPreps row for their 6:00 PM Mission match at King City, CA (0a4d6b3a), both 3-0, entered against the wrong King City',
        },
      },
    },
  ],
  rejected: {},
};
