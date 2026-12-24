/**
 * Girls soccer's entries in the corrections ledger (./shape.ts): the tournament games MaxPreps lists at one school's
 * home though its own location note puts them at a third school's field, published at a neutral site
 * (./host-correction.ts), read 2026-12-13; and the games played at the school it lists as the visitor.
 */

import type { FixtureLedger } from './shape';

const mp = (path: string, contest: string): string => `https://www.maxpreps.com/${path}/?c=${contest}`;

export const SOCCER_LEDGER: FixtureLedger = {
  fixtures: [
    // Homestead's December trip to Orange County: two games at host schools neither side is.
    {
      dateKey: '2026-12-04',
      home: 'hamilton',
      away: 'homestead',
      sources: { maxpreps: 'b3f621e3-1fee-400e-bb9f-5d8005c6096b' },
      neutral: {
        source: 'A tournament game at Costa Mesa High School, as MaxPreps’ own location note says (“At Costa Mesa High School”); MaxPreps lists Hamilton (Chandler, Ariz.) as host',
        url: mp('inter-state/soccer/girls/match/hamilton-chandler-az-vs-homestead-cupertino-ca/12-4-2026', 'b3f621e3-1fee-400e-bb9f-5d8005c6096b'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'kamehameha-kapalama',
      away: 'homestead',
      sources: { maxpreps: 'b67324ea-ae7b-451c-bef6-14197b70af24' },
      neutral: {
        source: 'A tournament game at Newport Harbor High School, as MaxPreps’ own location note says (“At Newport Harbor High School”); MaxPreps lists Kamehameha Kapalama (Honolulu) as host',
        url: mp('inter-state/soccer/girls/match/homestead-cupertino-ca-vs-kamehameha-kapalama-honolulu-hi/12-5-2026', 'b67324ea-ae7b-451c-bef6-14197b70af24'),
      },
    },
    // Tournament games of Dec 5 at Milpitas and Saratoga.
    {
      dateKey: '2026-12-05',
      home: 'notre-dame-san-jose',
      away: 'lynbrook',
      sources: { maxpreps: 'd353983e-01c4-46a3-901c-ef8a91d55090' },
      neutral: {
        source: 'A tournament game at Milpitas High School, as MaxPreps’ own location note says (“@ Milpitas High”); MaxPreps lists Notre Dame San Jose as host',
        url: mp('ca/soccer/girls/match/lynbrook-san-jose-vs-notre-dame-san-jose/12-5-2026', 'd353983e-01c4-46a3-901c-ef8a91d55090'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'harker',
      away: 'silver-creek',
      sources: { maxpreps: '5645a084-73cf-4d7b-a408-0c8328e64b78' },
      neutral: {
        source: 'A tournament game at Milpitas High School, as MaxPreps’ own location note says (“@ Milpitas High School”); MaxPreps lists Harker as host',
        url: mp('ca/soccer/girls/match/harker-san-jose-vs-silver-creek-san-jose/12-5-2026', '5645a084-73cf-4d7b-a408-0c8328e64b78'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'st-ignatius',
      away: 'leigh',
      sources: { maxpreps: 'c3e79870-cbf8-4bc6-8d4c-638488e6d5bb' },
      neutral: {
        source: 'A tournament game at Saratoga High School, as MaxPreps’ own location note says (“Saratoga High School”); MaxPreps lists St. Ignatius as host',
        url: mp('ca/soccer/girls/match/leigh-san-jose-vs-st-ignatius-college-preparatory-san-francisco/12-5-2026', 'c3e79870-cbf8-4bc6-8d4c-638488e6d5bb'),
      },
    },
    // Soledad's weekend at Clovis South (the Longhorn Invitational): its game against Clovis South itself was at home.
    {
      dateKey: '2026-12-11',
      home: 'selma',
      away: 'soledad',
      sources: { maxpreps: '13004279-6d6a-4c80-87be-15afbe2cb173' },
      neutral: {
        source: 'A tournament game at Clovis South High School, as MaxPreps’ own location note says (“Clovis South High School”); MaxPreps lists Selma as host',
        url: mp('ca/soccer/girls/match/selma-vs-soledad/12-11-2026', '13004279-6d6a-4c80-87be-15afbe2cb173'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'central-valley-christian',
      away: 'soledad',
      sources: { maxpreps: '2553d31c-4a77-471e-a409-ae517fc23ac3' },
      neutral: {
        source: 'A tournament game at Clovis South High School, as MaxPreps’ own location note says (“Clovis South High School”); MaxPreps lists Central Valley Christian as host',
        url: mp('ca/soccer/girls/match/central-valley-christian-visalia-vs-soledad/12-12-2026', '2553d31c-4a77-471e-a409-ae517fc23ac3'),
      },
    },
    // The Silicon Valley Classic's last day, Dec 12.
    {
      dateKey: '2026-12-12',
      home: 'mitty',
      away: 'leland',
      sources: { maxpreps: '32ab0437-baf6-4479-8972-5995c8cbe041' },
      neutral: {
        source: 'A Silicon Valley Classic game at Monta Vista High School, as MaxPreps’ own location note says (“SVC Match #4 (@ Monta Vista High School)”); MaxPreps lists Archbishop Mitty as host',
        url: mp('ca/soccer/girls/match/archbishop-mitty-san-jose-vs-leland-san-jose/12-12-2026', '32ab0437-baf6-4479-8972-5995c8cbe041'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'redwood',
      away: 'pacific-collegiate',
      sources: { maxpreps: '8a3deef9-9e04-4344-9a50-4190f8f2379e' },
      neutral: {
        source: 'A tournament game at Saratoga High School, as MaxPreps’ own location note says (“Saratoga HS-Field 2”); MaxPreps lists Redwood (Larkspur) as host',
        url: mp('ca/soccer/girls/match/pacific-collegiate-santa-cruz-vs-redwood-larkspur/12-12-2026', '8a3deef9-9e04-4344-9a50-4190f8f2379e'),
      },
    },
    // Pioneer at Lincoln (San Jose). MaxPreps made this row on Nov 24, with the new site, in place of one at Pioneer
    // that it deleted (cd7b6ada); the JV game that day (2c3e20dd) is at Lincoln. Read 2026-12-24.
    {
      dateKey: '2026-12-08',
      home: 'lincoln',
      away: 'pioneer',
      sources: { maxpreps: 'a4cedb60-2fbe-4ea7-9a1b-d79c6a56fe1f' },
      host: {
        source: 'MaxPreps’ own location note has it at Abraham Lincoln High School, where the JV teams played too; MaxPreps lists Pioneer as host',
        url: mp('ca/soccer/girls/match/lincoln-san-jose-vs-pioneer-san-jose/12-8-2026', 'a4cedb60-2fbe-4ea7-9a1b-d79c6a56fe1f'),
      },
    },
    // The two schools' other game, on Jan 7, is at Prospect on the league's schedule and on MaxPreps. Read 2026-12-24.
    {
      dateKey: '2027-02-09',
      home: 'independence',
      away: 'prospect',
      sources: { maxpreps: '4891ad26-7142-47e7-85f3-63bb07fae636' },
      host: {
        source: 'The NFHS Network has the game on Independence High School’s channel, and the BVAL’s West Valley schedule has it there; MaxPreps lists Prospect as host',
        url: 'https://www.nfhsnetwork.com/events/independence-high-school-san-jose-ca/gam802aacd270',
      },
    },
    // The ticket on MaxPreps' page for the game is Newark Memorial's own, for its field. Read 2026-12-24.
    {
      dateKey: '2026-12-11',
      home: 'newark-memorial',
      away: 'menlo-atherton',
      sources: { maxpreps: '85f1dfce-2e85-437a-9714-19cd0c9af55a' },
      host: {
        source: 'Newark Memorial High School sold the game’s ticket, for its own field; MaxPreps lists Menlo-Atherton as host',
        url: mp('ca/soccer/girls/match/menlo-atherton-vs-newark-memorial/12-11-2026', '85f1dfce-2e85-437a-9714-19cd0c9af55a'),
      },
    },
  ],
  rejected: {},
};
