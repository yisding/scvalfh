/**
 * Girls volleyball's entries in the corrections ledger (./shape.ts). Read 2026-12-24.
 *  - Matches MaxPreps lists twice. The pipeline drops a second row by itself only inside one division
 *    (src/ingest/claims/phantom-pairs.ts); these name a school of another league or one outside the registry, so they
 *    are named here.
 *  - Matches MaxPreps has on another day, at the other school or at the wrong site.
 *  - Matches MaxPreps lists with no score, months after the season, that another source has.
 *  - Rows that are no match of the schools they name (`rejected`): scrimmages, a slot never played, a row entered under
 *    a school of nearly the same name.
 */

import type { FixtureLedger } from './shape';

/** A team's page on the Monterey Bay Prep Report (mbaypreps.com), 2026-27. */
const prepReport = (team: number): string => `http://www.mbaypreps.com/SchoolSport.aspx?T=${team}&Y=74&S=3`;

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
    // The PCAL's Mission schedule has King City at Gonzales on Tue Oct 20, and on Thu Oct 22 King City against Rancho
    // San Juan and Gonzales at North Monterey County, matches both schools have on MaxPreps too.
    {
      dateKey: '2026-10-20',
      home: 'gonzales',
      away: 'king-city',
      sources: { maxpreps: 'fb56c76d-b490-47b8-a27b-fee801642a87' },
      date: {
        source: 'the PCAL’s 2026 Mission Division schedule (pcalathletics.org, Girls-Volleyball.PCAL-Mission.2026) has King City at Gonzales on Tue Oct 20 and both schools in other matches on Oct 22, the day MaxPreps gives; the JV match is listed on Oct 20 too',
      },
    },
    // An inference from the entry: Lincoln made this row on the evening of Mon Aug 31, between two of its rows for the
    // Aug 29 tournament (21:51, this one 21:53, 21:55 and 21:57), and this one alone has the day it was made. Santa
    // Clara has three other matches on Aug 29 and no other on Aug 31.
    {
      dateKey: '2026-08-29',
      home: 'lincoln',
      away: 'santa-clara',
      sources: { maxpreps: 'aea858ac-d5dd-4247-8fe1-94900b29e68c' },
      date: {
        source: 'a tournament match, which Lincoln entered on the evening of Aug 31 among its matches of the Aug 29 tournament; MaxPreps dates this one Aug 31, the day it was entered',
      },
    },
    // Westmoor's other three matches of the tournament are on Aug 29. MaxPreps has the match at a neutral site already;
    // Santa Rosa is outside the registry, so the ledger asks for that site's citation.
    {
      dateKey: '2026-08-29',
      home: 'westmoor',
      away: 'santa-rosa',
      sources: { maxpreps: '748ee9e6-0ce5-4b6d-a3ff-e0c0ed717d0d' },
      date: {
        source: 'MaxPreps’ own location note names the NorCal Tournament at Rancho Cotate, whose other matches are all on Aug 29; MaxPreps dates this one Aug 30',
      },
      neutral: {
        source: 'A tournament match at Rancho Cotate High School, as MaxPreps’ own location note says (“NorCal Tournament at Rancho Cotate”)',
        url: 'https://www.maxpreps.com/ca/volleyball/match/santa-rosa-vs-westmoor-daly-city/8-30-2026/?c=748ee9e6-0ce5-4b6d-a3ff-e0c0ed717d0d',
      },
    },
    // CCS and CIF State finals, each with its site in MaxPreps' own location note and one of its two schools as host.
    {
      dateKey: '2026-11-07',
      home: 'harbor',
      away: 'santa-cruz',
      sources: { maxpreps: 'e2ac856f-4a02-44d1-9ad5-ff2dea06d606' },
      neutral: {
        source: 'The CCS final at Gunn High School, as MaxPreps’ own location note says (“@ Gunn HS”); MaxPreps lists Harbor as host',
        url: 'https://www.maxpreps.com/ca/volleyball/match/harbor-santa-cruz-vs-santa-cruz/11-7-2026/?c=e2ac856f-4a02-44d1-9ad5-ff2dea06d606',
      },
    },
    {
      dateKey: '2026-11-07',
      home: 'palma',
      away: 'castilleja',
      sources: { maxpreps: '0cae09b5-4489-42a9-87a1-b6b2119db69c' },
      neutral: {
        source: 'The CCS final at Gunn High School, as MaxPreps’ own location note says (“@ Gunn HS”); MaxPreps lists Palma as host',
        url: 'https://www.maxpreps.com/ca/volleyball/match/castilleja-palo-alto-vs-palma-salinas/11-7-2026/?c=0cae09b5-4489-42a9-87a1-b6b2119db69c',
      },
    },
    {
      dateKey: '2026-11-20',
      home: 'north',
      away: 'palma',
      sources: { maxpreps: 'd2bcb8e3-624e-47e4-a377-61cd78acc9ca' },
      neutral: {
        source: 'The CIF State final at Santiago Canyon College, as MaxPreps’ own location note says (“@ Santiago Canyon College”); MaxPreps lists North of Bakersfield as host',
        url: 'https://www.maxpreps.com/ca/volleyball/match/north-bakersfield-vs-palma-salinas/11-20-2026/?c=d2bcb8e3-624e-47e4-a377-61cd78acc9ca',
      },
    },
    {
      dateKey: '2026-11-21',
      home: 'el-camino-real',
      away: 'santa-cruz',
      sources: { maxpreps: '44406603-f5da-4bea-a191-227e1c8a64c5' },
      neutral: {
        source: 'The CIF State final at Santiago Canyon College, as MaxPreps’ own location note says (“@ Santiago Canyon College”); MaxPreps lists El Camino Real as host',
        url: 'https://www.maxpreps.com/ca/volleyball/match/el-camino-real-woodland-hills-vs-santa-cruz/11-21-2026/?c=44406603-f5da-4bea-a191-227e1c8a64c5',
      },
    },
    // The two CCS semifinals of Nov 4 whose notes name the better seed's gym, both at a neutral site on MaxPreps.
    {
      dateKey: '2026-11-04',
      home: 'mitty',
      away: 'valley-christian',
      sources: { maxpreps: 'f8692b39-71af-47e3-8a31-389a1da53995' },
      host: {
        source: 'A CCS semifinal at Archbishop Mitty, as MaxPreps’ own location note says; MaxPreps lists it at a neutral site',
        url: 'https://www.maxpreps.com/ca/volleyball/match/archbishop-mitty-san-jose-vs-valley-christian-san-jose/11-4-2026/?c=f8692b39-71af-47e3-8a31-389a1da53995',
      },
    },
    {
      dateKey: '2026-11-04',
      home: 'saint-francis',
      away: 'st-ignatius',
      sources: { maxpreps: '1e7da4b4-8ccf-40e5-ad6c-ef8d61adc614' },
      host: {
        source: 'A CCS semifinal at Saint Francis High School, as MaxPreps’ own location note says; MaxPreps lists it at a neutral site',
        url: 'https://www.maxpreps.com/ca/volleyball/match/saint-francis-mountain-view-vs-st-ignatius-college-preparatory-san-francisco/11-4-2026/?c=1e7da4b4-8ccf-40e5-ad6c-ef8d61adc614',
      },
    },
    // Eight first-round matches of the CCS brackets, Sat Oct 31. MaxPreps has the round's other matches at a
    // host's gym, and these at a neutral site; the seeds are those of its own bracket pages.
    {
      dateKey: '2026-10-31',
      home: 'st-ignatius',
      away: 'palo-alto',
      sources: { maxpreps: 'fa37edc3-c050-4490-b8e9-12014d9629f1' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so St. Ignatius, the No. 3 seed, hosted Palo Alto, the No. 6 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'mitty',
      away: 'sacred-heart-cathedral',
      sources: { maxpreps: '13b17b1a-b954-44ef-b8e6-1f98b2ffccb3' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Archbishop Mitty, the No. 1 seed, hosted Sacred Heart Cathedral, the No. 8 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'cupertino',
      away: 'mountain-view',
      sources: { maxpreps: 'e431a239-5f18-42cc-981b-a9ac00661b38' },
      host: {
        source: 'The NFHS Network has the match on Cupertino High School’s channel, and CCS plays the rounds before the finals at home sites (Cupertino was the No. 7 seed, Mountain View the No. 10); MaxPreps lists the match at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/cupertino-high-school-cupertino-ca/gama0b54d7d60',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'los-altos',
      away: 'hollister',
      sources: { maxpreps: '84bc9863-e9d5-4825-9810-d5d0912f6f04' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Los Altos, the No. 8 seed, hosted Hollister, the No. 9 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'saratoga',
      away: 'mills',
      sources: { maxpreps: 'b1920d69-2e20-4ff9-ac88-29a907f96f2f' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Saratoga, the No. 5 seed, hosted Mills, the No. 12 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'riordan',
      away: 'soledad',
      sources: { maxpreps: '32c609d0-6bd9-4b2d-baa8-9078518e3898' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Archbishop Riordan, the No. 4 seed, hosted Soledad, the No. 13 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'stevenson',
      away: 'seaside',
      sources: { maxpreps: '29563386-02eb-4dba-9376-2f5e7bc5e4f2' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Stevenson, the No. 7 seed, hosted Seaside, the No. 10 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'monte-vista-christian',
      away: 'half-moon-bay',
      sources: { maxpreps: '45e6a752-e81d-4f16-9702-5e43c913b685' },
      host: {
        source: 'CCS plays the rounds before the finals at home sites, so Monte Vista Christian, the No. 8 seed, hosted Half Moon Bay, the No. 9 seed; MaxPreps lists the match at a neutral site',
        url: 'https://cifccs.org/calendar/Girls_Volleyball',
      },
    },
    // A Northern California regional match at a school outside the volleyball registry.
    {
      dateKey: '2026-11-10',
      home: 'marin-catholic',
      away: 'los-gatos',
      sources: { maxpreps: 'c8cc0cb3-49d5-4786-a3d2-5c35179bdbce' },
      host: {
        source: 'The NFHS Network has the match on Marin Catholic High School’s channel; MaxPreps lists it at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/marin-catholic-high-school-kentfield-ca/gam422f60ef57',
      },
    },
    // Archbishop Mitty's trip to Las Vegas, Sep 17 to 19: the match at Bishop Gorman and the Durango Fall Classic.
    // MaxPreps has the trip's other six matches at a neutral site.
    {
      dateKey: '2026-09-17',
      home: 'mitty',
      away: 'xavier-college-prep',
      sources: { maxpreps: '022bdf85-2df3-4995-984e-7289a6b4f24d' },
      neutral: {
        source: 'Played at Bishop Gorman High School in Las Vegas, as MaxPreps’ own location note says; MaxPreps lists Archbishop Mitty as host',
        url: 'https://www.maxpreps.com/inter-state/volleyball/match/archbishop-mitty-san-jose-ca-vs-xavier-college-prep-phoenix-az/9-17-2026/?c=022bdf85-2df3-4995-984e-7289a6b4f24d',
      },
    },
    {
      dateKey: '2026-09-18',
      home: 'mitty',
      away: 'redondo-union',
      sources: { maxpreps: 'de03bbbb-17df-41aa-b7c1-b8c61e894850' },
      neutral: {
        source: 'A match of the Durango Fall Classic in Las Vegas, where MaxPreps has Archbishop Mitty’s 1:00 PM and 6:00 PM matches of the same day at a neutral site; MaxPreps lists Archbishop Mitty as host of this one',
        url: 'https://www.maxpreps.com/ca/volleyball/match/archbishop-mitty-san-jose-vs-redondo-union-redondo-beach/9-18-2026/?c=de03bbbb-17df-41aa-b7c1-b8c61e894850',
      },
    },
    {
      dateKey: '2026-09-03',
      home: 'san-jose',
      away: 'yerba-buena',
      sources: { maxpreps: '1f0fed4f-7a14-46cf-a57a-c0bf28b49c55' },
      host: {
        source: 'The BVAL’s West Valley schedule has Yerba Buena at San Jose on Sep 3, and San Jose sold the ticket, for its own gym; MaxPreps lists Yerba Buena as host',
        url: 'https://docs.google.com/document/d/1QD2tKBwVA-oPoN1vhKM6JEhemC7Fl66F/edit',
      },
    },
    // The PCAL's Mission schedule has Alisal at Watsonville on Sep 25 and Watsonville at Alisal on Oct 20. The schools
    // played the two legs the other way round: the NFHS Network has each match on the channel of the school that then
    // hosted, and the JV matches of both days are at the same schools. MaxPreps has both varsity matches at Alisal.
    {
      dateKey: '2026-10-20',
      home: 'watsonville',
      away: 'alisal',
      sources: { maxpreps: '89c2e64a-9768-4b2c-94a8-71a849f44d3a' },
      host: {
        source: 'Played at Watsonville: the NFHS Network has the match on Watsonville High School’s channel (“Watsonville vs Alisal”); MaxPreps has both of the pair’s matches at Alisal',
        url: 'https://www.nfhsnetwork.com/events/watsonville-high-school-watsonville-ca/gam28fb634384',
      },
    },
    // The PCAL's Gabilan schedule has Carmel at Pacific Grove on Oct 1 too. It has the return match, Oct 26, at Carmel,
    // where MaxPreps has that one's varsity and JV rows at Pacific Grove (52da8127, e4c00068), with no stream or ticket to
    // settle it: left as MaxPreps has it.
    {
      dateKey: '2026-10-01',
      home: 'pacific-grove',
      away: 'carmel',
      sources: { maxpreps: 'd776b84b-e0dd-45ad-aa28-05cfa16f20bf' },
      host: {
        source: 'Played in the Pacific Grove gym: the NFHS Network has the match on Pacific Grove High School’s channel; MaxPreps lists it at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/pacific-grove-high-school-pacific-grove-ca/gam8c356ed058',
      },
    },
    // The match of the rejected row c6bdaaa6 (below), read from the day's matches: each team of the Bay Area Classic
    // played four, Monta Vista has five with this one, two of them at noon, and Monte Vista Christian three. No page
    // names the opponent, so the listing is a reported one. The set scores of the MaxPreps row are 23-25, 25-20, 15-3.
    {
      dateKey: '2026-09-12',
      home: 'mercy-burlingame',
      away: 'monte-vista-christian',
      sources: {},
      listing: {
        time: '12:00',
        goals: { 'mercy-burlingame': 2, 'monte-vista-christian': 1 },
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        certainty: 'reported',
        source: 'MaxPreps has this 2-1 match under Monta Vista, which played Heritage at the same hour and has its four matches of the tournament without it; Monte Vista Christian is the one team a match short',
        url: 'https://www.maxpreps.com/ca/volleyball/match/mercy-burlingame-vs-monta-vista-cupertino/9-12-2026/?c=c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484',
      },
    },
    // Read 2026-12-25. The Monterey Bay Prep Report lists each team's matches with sets won, and has the same score as
    // this site on all 70 matches both score on the seven teams' pages read. Both teams' pages have each of these.
    {
      dateKey: '2026-09-01',
      home: 'gonzales',
      away: 'marina-mariners',
      sources: { maxpreps: 'cdc111d8-a680-4f0d-a2ef-d653431f5e73' },
      result: {
        goals: { gonzales: 3, 'marina-mariners': 1 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'the Monterey Bay Prep Report, read Dec 25, 2026: Gonzales 3, Marina 1; MaxPreps lists the match with no score',
        url: prepReport(32030),
      },
    },
    {
      dateKey: '2026-10-05',
      home: 'hollister',
      away: 'santa-catalina',
      sources: { maxpreps: '7809a007-1ac6-4f7b-8b5b-85ca61300c51' },
      result: {
        goals: { hollister: 3, 'santa-catalina': 0 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'the Monterey Bay Prep Report, read Dec 25, 2026: Hollister 3, Santa Catalina 0; MaxPreps lists the match with no score',
        url: prepReport(3014),
      },
    },
    {
      dateKey: '2026-10-28',
      home: 'santa-catalina',
      away: 'hollister',
      sources: { maxpreps: 'cb370e0c-193e-41b2-ac15-8983df30b63b' },
      result: {
        goals: { 'santa-catalina': 3, hollister: 0 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'the Monterey Bay Prep Report, read Dec 25, 2026: Santa Catalina 3, Hollister 0; MaxPreps lists the match with no score',
        url: prepReport(3014),
      },
    },
    {
      dateKey: '2026-10-26',
      home: 'kirby',
      away: 'trinity-christian',
      sources: { maxpreps: '1350dee2-0735-4cf6-9aec-b095c60fafb7' },
      result: {
        goals: { kirby: 0, 'trinity-christian': 3 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'the Monterey Bay Prep Report, read Dec 25, 2026: Trinity Christian 3, Kirby 0; MaxPreps lists the match with no score',
        url: prepReport(31968),
      },
    },
    {
      dateKey: '2026-10-27',
      home: 'ceiba',
      away: 'trinity-christian',
      sources: { maxpreps: 'fd044986-e1ae-47f7-8ed4-0b771bbb2c72' },
      result: {
        goals: { ceiba: 0, 'trinity-christian': 3 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'the Monterey Bay Prep Report, read Dec 25, 2026: Trinity Christian 3, Ceiba 0; MaxPreps lists the match with no score',
        url: prepReport(31968),
      },
    },
  ],
  rejected: {
    'c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484': 'Monta Vista vs Mercy Burlingame, Sep 12, 12:00: Monta Vista played Heritage at that hour and has its four matches of the tournament without this one; the opponent was Monte Vista Christian, one match short',
    '9829ee6a-f5cd-4515-ac97-618088b6ee82': 'Midland at Oak Grove, Sep 16: the match was Oak Grove of Ojai’s, which Midland’s schedule lists as cf52fda8 with the same 3-2 result; this row was entered under Oak Grove of San Jose on Sep 29',
    'ef9fa0ae-dd53-48a1-b660-37e60bd9c8de': 'Santa Catalina at St. Francis, Sep 12, 8:00 AM, with no score: a slot entered on Jul 2 and never updated; St. Francis played San Lorenzo Valley at that hour (6d4dd6dc) and has its four matches of the day without it',
    // Scrimmages, by the note on each row. The first day for matches is Aug 27 (the PCAL's schedules print it);
    // MaxPreps counts the four that have a score as non-league results.
    '8915986f-ff7f-4f3f-a8e5-16a0c2a64ef0': 'Monte Vista Christian at Aptos, Aug 24: a scrimmage (MaxPreps’ own note on the row says so), not a match',
    '26bd5c34-28e4-4f80-8725-31bfa008a5e8': 'Stevenson at Palma, Aug 24: a scrimmage (MaxPreps’ own note on the row says so), not a match',
    '2c1b909d-07e2-4e3c-a998-9c92656f4f08': 'Rancho San Juan at Everett Alvarez, Aug 25: a scrimmage (MaxPreps’ own note on the row says so), not a match',
    'bcc209ca-473e-40ab-9693-78e06aa8be34': 'Oak Grove at Santa Teresa, Aug 25: a scrimmage (MaxPreps’ own note on the row says so), not a match',
    '22bde033-350a-487b-89ac-866e907d484c': 'Alisal at North Salinas, Aug 25: a scrimmage (MaxPreps’ own note on the row says so), not a match',
  },
};
