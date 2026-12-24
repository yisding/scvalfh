/**
 * Girls volleyball's entries in the corrections ledger (./shape.ts): matches MaxPreps lists twice, each pair of rows
 * entered seconds apart. The pipeline drops a second row by itself only inside one division
 * (src/ingest/claims/phantom-pairs.ts), since two schools of a weekend tournament can meet twice in a day; these are
 * between schools of different leagues, so they are named here. Read 2026-12-24.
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
  ],
  rejected: {},
};
