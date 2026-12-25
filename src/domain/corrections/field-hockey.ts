/**
 * Field hockey's entries in the corrections ledger (./shape.ts): the games this site has had to say something about,
 * each once, with the sources' rows that are that game. The captures behind the entries are named in DATA-SOURCES §5.5.
 * ./ledger.ts checks every entry.
 */

import type { FixtureLedger } from './shape';

const mp = (path: string, contest: string): string => `https://www.maxpreps.com/${path}/?c=${contest}`;

export const FIELD_HOCKEY_LEDGER: FixtureLedger = {
  fixtures: [
    // ------------------------------------------------------------ a game played on another day than MaxPreps has
    // Valley Center 0 @ Fallbrook 11 (Palomar). MaxPreps dates it Fri Sep 25, 4:00 PM, the same home slot as
    // Fallbrook's game against Rancho Buena Vista (f96f16e7, 3-0), on a day Valley Center also played at Del
    // Norte (cb79ab02, 6:00 PM): two games for each school at once. [V] the Section's power-rankings detail
    // pages (cifsdshome.org, read Mon Oct 5 Pacific) both list it on 09/29/2026, with no time, and both list
    // the RBV and Del Norte games on 09/25; MaxPreps' own Fallbrook feed also has a deleted row for the pair
    // (91f3b7e0) dated 09/29. The result and the W-L are unchanged; only the date and the row order move.
    {
      dateKey: '2026-09-29',
      home: 'fallbrook',
      away: 'valley-center',
      sources: { maxpreps: 'fc8be1f8-e3e6-48dc-8b7a-eebc0f1f2ce0' },
      date: {
        source: 'CIF-SDS power-rankings details, school_id 662 (Fallbrook) and 746 (Valley Center): both list the game on 09/29/2026 with no time; MaxPreps dates it 09/25 at 4:00 PM, the same slot as Fallbrook’s game against Rancho Buena Vista',
      },
    },

    // ------------------------------------------------------------ a start that overlaps the same team's next game
    // Torrey Pines plays La Costa Canyon at 7:00 on Aug 22 (7b32ede6), and Rancho Bernardo plays San Pasqual at 4:15 on
    // Sep 12 (304515fb). The Section's listing, read 2026-12-24, has a start and an end for each of the two games.
    {
      dateKey: '2026-08-22',
      home: 'torrey-pines',
      away: 'scripps-ranch',
      sources: { maxpreps: 'd9df1def-27a4-4598-abd8-a27ea0fda855' },
      date: {
        time: '17:25',
        source: 'cifsshome.org, the San Diego Section’s score listing, has it from 5:25 to 6:30 PM; MaxPreps has 7:00 PM, the start of Torrey Pines’ next game',
      },
    },
    {
      dateKey: '2026-09-12',
      home: 'canyon-hills',
      away: 'rancho-bernardo',
      sources: { maxpreps: '900114b3-7de3-45b0-8329-937992174991' },
      date: {
        time: '15:10',
        source: 'cifsshome.org, the San Diego Section’s score listing, has it from 3:10 to 3:55 PM; MaxPreps has 4:00 PM',
      },
    },

    // ------------------------------------------------------------ a game played at the other school than MaxPreps has
    // MCAL tournament final, Fri Oct 30: MaxPreps lists it as Redwood @ Tamalpais, the site on the 2026 play-off sheet
    // and on both schools' HomeCampus calendars (read Oct 29). The MCAL's own playoffs page, read Nov 15, 2026, has
    // "Championship Game at Redwood: Redwood W vs Tamalpais L" and "Moved to Redwood High School"; the Redwood Bark
    // (Nov 1, 2026) has the win "on their home field".
    {
      dateKey: '2026-10-30',
      home: 'redwood',
      away: 'tamalpais',
      sources: { maxpreps: '8f8d3fe5-f112-4d22-a5a6-44e027ada681' },
      host: {
        source: 'Moved to Redwood High School, per the MCAL’s playoffs page; MaxPreps lists Tamalpais as the host',
        url: 'https://www.mcalsports.org/FieldHockey.htm',
      },
    },
    // The league's schedule, the NFHS Network's channel, or both have each of these at the other school than MaxPreps
    // has, or at one of the two where MaxPreps has a neutral site (read 2026-12-24).
    {
      dateKey: '2026-08-26',
      home: 'convent-sacred-heart',
      away: 'tamalpais',
      sources: { maxpreps: '24446b20-3b1e-40fc-926a-458bfa25793f' },
      host: {
        source: 'The MCAL’s 2026 schedule has Tamalpais at Convent of the Sacred Heart on Aug 26; MaxPreps lists Tamalpais as host',
        url: 'https://www.mcalsports.org/Schedules/Fall/FieldHockey_26.pdf',
      },
    },
    {
      dateKey: '2026-09-03',
      home: 'hollister',
      away: 'carmel',
      sources: { maxpreps: 'b9712828-109d-4478-b28c-982757cda10f' },
      host: {
        source: 'The NFHS Network has the game on the Hollister school’s channel, and the PCAL’s schedule has it at Hollister; MaxPreps lists Carmel as host',
        url: 'https://www.nfhsnetwork.com/events/san-benito-high-school-hollister-ca/gamd0d8b18a4a',
      },
    },
    {
      dateKey: '2026-09-30',
      home: 'marin-catholic',
      away: 'archie-williams',
      sources: { maxpreps: 'b2f8f4da-c65e-4baa-bc4a-215ded98f9cb' },
      host: {
        source: 'The NFHS Network has the game on Marin Catholic High School’s channel, and the MCAL’s 2026 schedule has it there; MaxPreps lists it at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/marin-catholic-high-school-kentfield-ca/gamee11223248',
      },
    },
    {
      dateKey: '2026-10-05',
      home: 'eastlake',
      away: 'otay-ranch',
      sources: { maxpreps: '601ffe30-7e13-4bac-92f0-d03c53bac7ea' },
      host: {
        source: 'The NFHS Network has the game on Eastlake High School’s channel; MaxPreps lists Otay Ranch as host of both of the pair’s games',
        url: 'https://www.nfhsnetwork.com/events/eastlake-high-school-chula-vista-ca/gam611bdd6299',
      },
    },
    {
      dateKey: '2026-10-19',
      home: 'monterey',
      away: 'carmel',
      sources: { maxpreps: '2119e9ab-c2d5-4277-8dec-83eb27304c76' },
      host: {
        source: 'The NFHS Network has the game on Monterey High School’s channel, and the PCAL’s schedule has it at Monterey; MaxPreps lists Carmel as host',
        url: 'https://www.nfhsnetwork.com/events/monterey-high-school-monterey-ca/gam75d6dfc7be',
      },
    },
    {
      dateKey: '2026-10-19',
      home: 'marin-catholic',
      away: 'tamalpais',
      sources: { maxpreps: '63a2895d-a116-4b15-b12d-3222e24bb3c4' },
      host: {
        source: 'The NFHS Network has the game on Marin Catholic High School’s channel, and the MCAL’s 2026 schedule has it there; MaxPreps lists it at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/marin-catholic-high-school-kentfield-ca/gam292470a0ab',
      },
    },

    // ------------------------------------------------------------ a game at a third school's field
    // Tournament and showcase games MaxPreps lists at one side's home (read 2026-12-24), published at a neutral site.
    {
      dateKey: '2026-08-21',
      home: 'newport-harbor',
      away: 'scripps-ranch',
      sources: { maxpreps: '9fa317b1-0932-4683-9e2f-13d7ff40fed4' },
      neutral: {
        source: 'cifsshome.org, the San Diego Section’s score listing, has it as a tournament game, and Torrey Pines High School as the site of the tournament that day; MaxPreps lists Newport Harbor as host',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=3&year=2026&sport_id=30&date_from=08%2F21%2F2026&date_to=08%2F21%2F2026',
      },
    },
    {
      dateKey: '2026-08-21',
      home: 'mt-carmel',
      away: 'scripps-ranch',
      sources: { maxpreps: 'cdcdaf88-9074-4c10-be9e-b2948b46a092' },
      neutral: {
        source: 'cifsshome.org, the San Diego Section’s score listing, has it as a tournament game, and Torrey Pines High School as the site of the tournament that day; MaxPreps lists Mt. Carmel as host',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=3&year=2026&sport_id=30&date_from=08%2F21%2F2026&date_to=08%2F21%2F2026',
      },
    },
    {
      dateKey: '2026-09-12',
      home: 'bonita',
      away: 'chaparral',
      sources: { maxpreps: '8a8c5d17-6815-4d77-a1e9-e686a793bc1c' },
      neutral: {
        source: 'A game of the tournament at Canyon Hills, as MaxPreps’ own location note says (“Canyon Hills Berger Invitational Varsity”); MaxPreps lists Bonita as host',
        url: mp('ca/field-hockey/game/bonita-la-verne-vs-chaparral-temecula/9-12-2026', '8a8c5d17-6815-4d77-a1e9-e686a793bc1c'),
      },
    },
    {
      dateKey: '2026-09-12',
      home: 'stevenson',
      away: 'leland',
      sources: { maxpreps: '736684df-8f24-4d8e-ad77-6a8b3ab0c77f' },
      neutral: {
        source: 'A game of the Roundup at Leigh High School, as MaxPreps’ own location note says (“Leigh Varsity Roundup”); MaxPreps lists Stevenson as host',
        url: mp('ca/field-hockey/game/leland-san-jose-vs-stevenson-pebble-beach/9-12-2026', '736684df-8f24-4d8e-ad77-6a8b3ab0c77f'),
      },
    },
    {
      dateKey: '2026-10-03',
      home: 'st-ignatius',
      away: 'scripps-ranch',
      sources: { maxpreps: 'cff8ed4b-86ff-4a29-829d-e1ba45792907' },
      neutral: {
        source: 'A showcase game at Archbishop Mitty High School, the location MaxPreps gives it, where Scripps Ranch had played at 9:00 that morning; MaxPreps lists St. Ignatius as host',
        url: mp('ca/field-hockey/game/scripps-ranch-san-diego-vs-st-ignatius-college-preparatory-san-francisco/10-3-2026', 'cff8ed4b-86ff-4a29-829d-e1ba45792907'),
      },
    },
    // Inferred: neither row names a site, and the two teams' other games around it say it was at neither school.
    {
      dateKey: '2026-09-12',
      home: 'san-pasqual',
      away: 'canyon-crest-academy',
      sources: { maxpreps: 'cd5f0574-32fc-4ea3-9ae2-df22ae73c042' },
      neutral: {
        source: 'A game of the Canyon Hills tournament, where San Pasqual’s other four games of the day were played; MaxPreps lists San Pasqual as host',
        url: mp('ca/field-hockey/game/canyon-crest-academy-san-diego-vs-san-pasqual-escondido/9-12-2026', 'cd5f0574-32fc-4ea3-9ae2-df22ae73c042'),
      },
    },
    {
      dateKey: '2026-10-10',
      home: 'chico',
      away: 'convent-sacred-heart',
      sources: { maxpreps: '938250cc-d874-4742-8eaa-fbaf452d1b99' },
      neutral: {
        source: 'Convent played in Davis an hour earlier and Chico the evening before, so the game was not in Chico, though MaxPreps lists Chico as host',
        url: mp('ca/field-hockey/game/chico-vs-convent-of-the-sacred-heart-san-francisco/10-10-2026', '938250cc-d874-4742-8eaa-fbaf452d1b99'),
      },
    },

    // ------------------------------------------------------------ a result a better source than the feed records
    // The data audit of 2026-11-13. MaxPreps' game PAGE prints a box with an SO column that its schedule feed, which
    // the pipeline reads, does not carry; both pages were read that day.
    //  - CCS Division 1 semifinal, Nov 11: "Archbishop Mitty -- -- 1 2 / Saint Francis -- -- 1 5" (columns 1, 2,
    //    Final, SO). No overtime column is shown, so none is recorded.
    //  - EAL Super Regional final, Oct 31: "Chico 0 0 0 2 / Pleasant Valley 0 0 0 3".
    {
      dateKey: '2026-11-11',
      home: 'saint-francis',
      away: 'mitty',
      sources: { maxpreps: '7d6e0426-a989-44cc-9f3e-e69e6ee0cec6' },
      result: {
        goals: { 'saint-francis': 1, mitty: 1 },
        otPeriods: 0,
        shootout: { 'saint-francis': 5, mitty: 2 },
        source: 'MaxPreps’ page for the game, read Nov 13, 2026: level 1-1 at the final, and its shootout column has Saint Francis 5, Archbishop Mitty 2; MaxPreps’ schedule feed carries only the level score and the winner',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/archbishop-mitty-san-jose-vs-saint-francis-mountain-view/11-11-2026/?c=7d6e0426-a989-44cc-9f3e-e69e6ee0cec6',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'pleasant-valley',
      away: 'chico',
      sources: { maxpreps: 'ca27178a-9f11-46c0-9397-8289585bdb76' },
      result: {
        goals: { 'pleasant-valley': 0, chico: 0 },
        // Double overtime: Chico's own account (owner, 2026-11-14), "our girls pushed PV into double overtime and
        // shootouts".
        otPeriods: 2,
        shootout: { 'pleasant-valley': 3, chico: 2 },
        source: 'MaxPreps’ page for the game, read Nov 13, 2026: level 0-0 at the final, and its shootout column has Pleasant Valley 3, Chico 2; Chico High field hockey’s own account says the final went to “double overtime and shootouts”',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/chico-vs-pleasant-valley-chico/10-31-2026/?c=ca27178a-9f11-46c0-9397-8289585bdb76',
      },
    },
    // The San Diego Section's own bracket sheet (read Nov 13, 2026) has two results MaxPreps lacks or shortens:
    // the Division II quarterfinal "Game Moved to Friday, November 6th", "Olympian HS", "6-0", which MaxPreps still
    // lists with no score a week on (Olympian then played the Nov 11 semifinal); and the Division I first-round
    // game Mission Bay won "3-2(OT)", which MaxPreps has as 3-2 with no overtime.
    {
      dateKey: '2026-11-06',
      home: 'olympian',
      away: 'sage-creek',
      sources: { maxpreps: 'dba373ca-9805-4eb4-a479-553059994aee' },
      result: {
        goals: { olympian: 6, 'sage-creek': 0 },
        otPeriods: 0,
        shootout: null,
        source: 'the San Diego Section’s Division II bracket sheet, read Nov 13, 2026: the quarterfinal, moved to Fri Nov 6 at Olympian, ended 6-0; MaxPreps lists the game with no score',
        url: 'https://docs.google.com/spreadsheets/d/1A8tsHqwGiRLD5EBSnCFoAAK5Qg13v6wQlen3HEGspeU/edit#gid=742825713',
      },
    },
    // SCVAL De Anza, Cupertino v Homestead 5-5, the pair's first league meeting (the PDF's Sep 9 fixture). MaxPreps
    // added the contest on Oct 29, dated Wed Sep 9 at 4:00 PM, the league's day. Homestead's athletic director's weekly
    // update (owner, 2026-11-15) has "Tied 5 - 5 (OT) vs Cupertino (Friday 9/11)" for varsity and "Lost 2 - 1 vs
    // Cupertino (Friday 9/11)" for JV, and si.com's row of the game (6762239) is dated Sep 11 too. The update gives
    // no start time. The JV game moves with it (src/domain/levels/jv-corrections.ts).
    // MaxPreps has the score and no overtime. A tie scores the same with or without it (Article IV), so no table
    // moves; one period is recorded, as the update gives no count.
    // (Until MaxPreps listed this game, the league's Sep 9 fixture was linked to the pair's Oct 13 game at Homestead,
    // which si.com has as Homestead 3-0 and the NFHS Network streamed, read 2026-10-22. The weekly update has varsity
    // "Played vs Cupertino (Tuesday 10/13)" with no score and the JV game as "Won 1 - 0", which MaxPreps lists as a
    // non-league game: Oct 13 was a third, non-league meeting, the listed fixture further down.)
    {
      dateKey: '2026-09-11',
      home: 'homestead',
      away: 'cupertino',
      sources: { maxpreps: '9ecb5378-55b3-4163-a0cc-7c8fc039ff47' },
      date: {
        source: 'Homestead’s athletic director’s weekly update has the 5-5 tie on Friday Sep 11, and si.com dates it Sep 11 too; MaxPreps dates it Sep 9, the league schedule’s day, at 4:00 PM',
      },
      result: {
        goals: { homestead: 5, cupertino: 5 },
        otPeriods: 1,
        shootout: null,
        source: 'Homestead’s athletic director’s weekly update: “Tied 5 - 5 (OT) vs Cupertino (Friday 9/11)”; MaxPreps has the score and records no overtime',
        url: 'https://docs.google.com/document/d/1t2Gq_2HQvs8_9pm8yEnIqZzV9UkPv9H9NYCTSIaeKK8/edit',
        certainty: 'reported',
      },
    },
    // Sunset, Thu Oct 8: Huntington Beach 1, Edison 0 (owner, 2026-11-14). cifsshome.org lists the game twice, once per
    // school, both 1-0 and both "League"; one entry's note is "Overtime". MaxPreps has the score and no overtime. The
    // note gives no count of periods, so one is recorded.
    {
      dateKey: '2026-10-08',
      home: 'edison',
      away: 'huntington-beach',
      sources: { maxpreps: '95a91c87-abfe-418e-9c40-bda8bdfef138' },
      result: {
        goals: { 'huntington-beach': 1, edison: 0 },
        otPeriods: 1,
        shootout: null,
        source: 'cifsshome.org, read Nov 14, 2026: Huntington Beach 1, Edison 0 with the note “Overtime” on one of its two entries for the game; MaxPreps has the score and records no overtime',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=1&year=2026&sport_id=30&date_from=10%2F08%2F2026&date_to=10%2F08%2F2026',
        certainty: 'reported',
      },
    },
    {
      dateKey: '2026-11-03',
      home: 'mission-bay',
      away: 'la-jolla-country-day',
      sources: { maxpreps: '10c379a5-577c-4dc7-b70f-2a49ed09ca51' },
      result: {
        goals: { 'mission-bay': 3, 'la-jolla-country-day': 2 },
        otPeriods: 1,
        shootout: null,
        source: 'the San Diego Section’s Division I bracket sheet, read Nov 13, 2026: “3-2(OT)”; MaxPreps has the score and records no overtime',
        url: 'https://docs.google.com/spreadsheets/d/1A8tsHqwGiRLD5EBSnCFoAAK5Qg13v6wQlen3HEGspeU/edit#gid=1795050195',
      },
    },
    // Metro Mesa, Oct 7: MaxPreps has listed the game with no score since; the Section's score widget (cifsshome.org,
    // the snapshot's cifss cross-check row for the contest) has Helix 2, Bonita Vista 1. One source, entered by a
    // school, but the only one: both teams sat at 7 league results of 8 without it.
    {
      dateKey: '2026-10-07',
      home: 'helix',
      away: 'bonita-vista',
      sources: { maxpreps: '3a37744f-8264-47f8-baa3-6c660b8e3892' },
      result: {
        goals: { helix: 2, 'bonita-vista': 1 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'cifsshome.org, the San Diego Section’s score listing for Oct 7, 2026: Helix 2, Bonita Vista 1; MaxPreps lists the game with no score',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=3&year=2026&sport_id=30&date_from=10%2F07%2F2026&date_to=10%2F07%2F2026',
      },
    },
    // The source search of 2026-11-14: MaxPreps' game pages (not its feed) for every level game with the winner
    // marked and every doubtful overtime, read beside cifsshome.org and si.com. The page's box has a Final column
    // (goals in play) and, after a shootout, an SO column. cifsshome.org and si.com show the same games as the level
    // score, as the level score plus one goal, or as the level score plus the tally. A correction marked 'reported'
    // is this site's reading of a box that does not say it in words, or one whose sources disagree on the tally.
    {
      dateKey: '2026-09-01',
      home: 'clairemont',
      away: 'eastlake',
      sources: { maxpreps: 'f99ce5ed-794d-4957-99c1-95494dc3d4d6' },
      result: {
        goals: { clairemont: 0, eastlake: 0 },
        otPeriods: 0,
        shootout: { eastlake: 2, clairemont: 0 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 0-0 at the final, shootout column Eastlake 2, Clairemont 0; cifsshome.org and si.com have 0-0',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/clairemont-san-diego-vs-eastlake-chula-vista/9-1-2026/?c=f99ce5ed-794d-4957-99c1-95494dc3d4d6',
      },
    },
    {
      dateKey: '2026-09-11',
      home: 'poway',
      away: 'mt-carmel',
      sources: { maxpreps: 'd8aad805-99f8-4c64-8a1b-3c305465fd88' },
      result: {
        goals: { poway: 0, 'mt-carmel': 0 },
        otPeriods: 1,
        shootout: { 'mt-carmel': 2, poway: 0 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 0-0 at the final, shootout column Mt. Carmel 2, Poway 0; cifsshome.org has 2-0 with the note “Overtime”, and si.com 2-0, the shootout entered as the score',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/mt-carmel-san-diego-vs-poway/9-11-2026/?c=d8aad805-99f8-4c64-8a1b-3c305465fd88',
      },
    },
    {
      dateKey: '2026-09-22',
      home: 'university-city',
      away: 'rancho-bernardo',
      sources: { maxpreps: 'e6488575-c728-4e7f-8060-be08967000b1' },
      result: {
        goals: { 'university-city': 0, 'rancho-bernardo': 0 },
        otPeriods: 0,
        shootout: { 'university-city': 3, 'rancho-bernardo': 2 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 0-0 at the final, shootout column University City 3, Rancho Bernardo 2; cifsshome.org has 3-2 and 1-0, si.com 3-2',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/rancho-bernardo-san-diego-vs-university-city-san-diego/9-22-2026/?c=e6488575-c728-4e7f-8060-be08967000b1',
      },
    },
    {
      dateKey: '2026-09-22',
      home: 'canyon-crest-academy',
      away: 'cathedral-catholic',
      sources: { maxpreps: '829af66a-3bd6-43f4-a969-06a046bb1fab' },
      result: {
        goals: { 'canyon-crest-academy': 0, 'cathedral-catholic': 0 },
        otPeriods: 1,
        shootout: { 'cathedral-catholic': 3, 'canyon-crest-academy': 2 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 0-0 at the final, shootout column Cathedral Catholic 3, Canyon Crest Academy 2; cifsshome.org and si.com have 0-0, and Cathedral Catholic’s goalkeeper played 10 overtime minutes',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/canyon-crest-academy-san-diego-vs-cathedral-catholic-san-diego/9-22-2026/?c=829af66a-3bd6-43f4-a969-06a046bb1fab',
      },
    },
    {
      dateKey: '2026-10-05',
      home: 'vista',
      away: 'escondido',
      sources: { maxpreps: '096fffe7-ce79-4463-be5e-3b7f80131a10' },
      result: {
        goals: { vista: 0, escondido: 0 },
        otPeriods: 1,
        shootout: { vista: 3, escondido: 2 },
        certainty: 'reported',
        source: 'cifsshome.org, read Nov 14, 2026: Vista 3, Escondido 2 with the note “Overtime > Shootouts”, and si.com the same; MaxPreps’ page has 0-0 at the final and a shootout column of Vista 4, Escondido 3, so the tally is 3-2 in two listings and 4-3 in one',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/escondido-vs-vista/10-5-2026/?c=096fffe7-ce79-4463-be5e-3b7f80131a10',
      },
    },
    {
      dateKey: '2026-10-06',
      home: 'canyon-crest-academy',
      away: 'rancho-bernardo',
      sources: { maxpreps: 'e73eb917-8a7b-4471-9b89-1a7cb923675a' },
      result: {
        goals: { 'canyon-crest-academy': 1, 'rancho-bernardo': 1 },
        otPeriods: 0,
        shootout: { 'canyon-crest-academy': 3, 'rancho-bernardo': 1 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 1-1 at the final, shootout column Canyon Crest Academy 3, Rancho Bernardo 1; cifsshome.org and si.com have 2-1, the level score with the one goal credited to the winner',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/canyon-crest-academy-san-diego-vs-rancho-bernardo-san-diego/10-6-2026/?c=e73eb917-8a7b-4471-9b89-1a7cb923675a',
      },
    },
    {
      dateKey: '2026-10-17',
      home: 'westview',
      away: 'mission-vista',
      sources: { maxpreps: '9fc49911-f3da-4f81-8baf-5be5e0b157d9' },
      result: {
        goals: { westview: 1, 'mission-vista': 1 },
        otPeriods: 0,
        shootout: { 'mission-vista': 3, westview: 2 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 1-1 at the final, shootout column Mission Vista 3, Westview 2; cifsshome.org and si.com also carry 4-3, the level score with the shootout added',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/mission-vista-oceanside-vs-westview-san-diego/10-17-2026/?c=9fc49911-f3da-4f81-8baf-5be5e0b157d9',
      },
    },
    {
      dateKey: '2026-09-12',
      home: 'university-sf',
      away: 'gilroy',
      sources: { maxpreps: '747082fd-259d-4fb8-8837-ece21a945993' },
      result: {
        goals: { 'university-sf': 0, gilroy: 0 },
        otPeriods: 0,
        shootout: { 'university-sf': 3, gilroy: 2 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 0-0 at the final, shootout column University 3, Gilroy 2',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/gilroy-vs-university-san-francisco/9-12-2026/?c=747082fd-259d-4fb8-8837-ece21a945993',
      },
    },
    {
      dateKey: '2026-09-28',
      home: 'chico',
      away: 'davis',
      sources: { maxpreps: '9afebd05-777b-4c8a-82d5-c41b556788bb' },
      result: {
        goals: { chico: 1, davis: 1 },
        otPeriods: 0,
        shootout: { chico: 2, davis: 1 },
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: level 1-1 at the final, shootout column Chico 2, Davis 1; the Chico Enterprise-Record (Oct 1, 2026) reports that Chico won “a penalty shootout” at home against Davis',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/chico-vs-davis-sr/9-28-2026/?c=9afebd05-777b-4c8a-82d5-c41b556788bb',
      },
    },
    {
      dateKey: '2026-09-24',
      home: 'la-jolla',
      away: 'scripps-ranch',
      sources: { maxpreps: 'ad3d21f9-9b02-43a3-9f08-f4a85ca8da8e' },
      result: {
        goals: { 'la-jolla': 0, 'scripps-ranch': 0 },
        otPeriods: 1,
        shootout: { 'la-jolla': 2, 'scripps-ranch': 1 },
        certainty: 'reported',
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: La Jolla 1-0 at the final with a shootout column of La Jolla 2, Scripps Ranch 1, and La Jolla’s goalkeeper played 10 overtime minutes; read as level 0-0 in play and a 2-1 shootout, the 1-0 being the one goal the San Diego officials’ procedure credits the shootout winner (no source says so in words)',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/la-jolla-vs-scripps-ranch-san-diego/9-24-2026/?c=ad3d21f9-9b02-43a3-9f08-f4a85ca8da8e',
      },
    },
    // MaxPreps had these two as level finals marked W and L, a San Diego shootout win, until it rewrote each as 1-0 on
    // Oct 28 (this site's snapshots of Oct 6 and Oct 30); the shootout column of its schedule feed, read Dec 24, 2026,
    // still has the tally.
    {
      dateKey: '2026-09-04',
      home: 'canyon-crest-academy',
      away: 'san-pasqual',
      sources: { maxpreps: 'ce29e835-fd6e-44b2-88c1-c1ff96ee04cd' },
      result: {
        goals: { 'canyon-crest-academy': 0, 'san-pasqual': 0 },
        otPeriods: 0,
        shootout: { 'canyon-crest-academy': 3, 'san-pasqual': 2 },
        certainty: 'reported',
        source: 'MaxPreps’ schedule feed: 0-0 with Canyon Crest Academy marked the winner until Oct 28, 2026, then 1-0, with a shootout column of Canyon Crest Academy 3, San Pasqual 2; the 1-0 is read as the one goal the San Diego officials’ procedure credits the shootout winner (no source says so in words)',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/canyon-crest-academy-san-diego-vs-san-pasqual-escondido/9-4-2026/?c=ce29e835-fd6e-44b2-88c1-c1ff96ee04cd',
      },
    },
    {
      dateKey: '2026-09-14',
      home: 'san-pasqual',
      away: 'san-dieguito-academy',
      sources: { maxpreps: 'ae312fa8-792b-4f65-8990-1736a0c49ad6' },
      result: {
        goals: { 'san-pasqual': 0, 'san-dieguito-academy': 0 },
        otPeriods: 0,
        shootout: { 'san-dieguito-academy': 1, 'san-pasqual': 0 },
        certainty: 'reported',
        source: 'MaxPreps’ schedule feed: 0-0 with San Dieguito Academy marked the winner until Oct 28, 2026, then 1-0, with a shootout column of San Dieguito Academy 1, San Pasqual 0; the 1-0 is read as the one goal the San Diego officials’ procedure credits the shootout winner (no source says so in words)',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/san-dieguito-academy-encinitas-vs-san-pasqual-escondido/9-14-2026/?c=ae312fa8-792b-4f65-8990-1736a0c49ad6',
      },
    },
    {
      dateKey: '2026-10-29',
      home: 'cathedral-catholic',
      away: 'mission-bay',
      sources: { maxpreps: 'f2c12a72-8c12-44e3-b431-9c28599e064b' },
      result: {
        goals: { 'cathedral-catholic': 0, 'mission-bay': 0 },
        otPeriods: 1,
        shootout: { 'mission-bay': 2, 'cathedral-catholic': 1 },
        certainty: 'reported',
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: Mission Bay 1-0 at the final with a shootout column of Mission Bay 2, Cathedral Catholic 1, and Cathedral Catholic’s goalkeeper played 10 overtime minutes; read as level 0-0 in play and a 2-1 shootout, the 1-0 being the one goal the San Diego officials’ procedure credits the shootout winner (no source says so in words)',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/cathedral-catholic-san-diego-vs-mission-bay-san-diego/10-29-2026/?c=f2c12a72-8c12-44e3-b431-9c28599e064b',
      },
    },
    {
      dateKey: '2026-09-14',
      home: 'mission-hills',
      away: 'del-norte',
      sources: { maxpreps: '59b0f6a5-dd40-4dd1-8ce9-07e9eea393c1' },
      result: {
        goals: { 'mission-hills': 1, 'del-norte': 1 },
        otPeriods: 2,
        shootout: { 'del-norte': 2, 'mission-hills': 0 },
        certainty: 'reported',
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: 1-1 after regulation, two overtime periods, a shootout column of Del Norte 2, Mission Hills 0, and one goal each in the team totals; read as level 1-1 through overtime and a 2-0 shootout, the second Del Norte goal being the one credited to the shootout winner (no source says so in words)',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/del-norte-san-diego-vs-mission-hills-san-marcos/9-14-2026/?c=59b0f6a5-dd40-4dd1-8ce9-07e9eea393c1',
      },
    },
    {
      dateKey: '2026-09-30',
      home: 'greenfield',
      away: 'hollister',
      sources: { maxpreps: '8ed6f41f-8746-462e-8e12-bbe2509aa47d' },
      result: {
        goals: { greenfield: 1, hollister: 3 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: the box has six period columns, labelled 1, 2 and OT1 to OT4, with Hollister ahead 1-0 after the third and 3-0 after the fifth, which no overtime allows; si.com has 3-1 with no overtime, so the columns are the game’s periods and no overtime was played',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/greenfield-vs-hollister/9-30-2026/?c=8ed6f41f-8746-462e-8e12-bbe2509aa47d',
      },
    },
    {
      dateKey: '2026-10-05',
      home: 'corning',
      away: 'bella-vista',
      sources: { maxpreps: 'a8fc056b-e3e2-4edb-8f2e-95892e3bfdbc' },
      result: {
        goals: { corning: 2, 'bella-vista': 0 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        source: 'MaxPreps’ page for the game, read Nov 14, 2026: Corning led 1-0 after the first column and its second goal is under “OT1”; a game that was not level has no overtime, so the goal is a later period’s and no overtime was played',
        url: 'https://www.maxpreps.com/ca/field-hockey/game/bella-vista-fair-oaks-vs-corning/10-5-2026/?c=a8fc056b-e3e2-4edb-8f2e-95892e3bfdbc',
      },
    },
    // EAL, Sep 2: MaxPreps has Pleasant Valley 1-0 at Chico with three overtime periods (box 0 0 0 0 1), which the
    // Section's rule of overtime and then 1 v 1s cannot give. Chico's own account, on the Oct 31 final (owner,
    // 2026-11-14): "For the second time this season, our girls pushed PV into double overtime and shootouts"; and
    // the Chico Enterprise-Record (Oct 1) calls the Sep 28 Davis game Chico's shootout "for the second time this
    // season". Their other meeting (Oct 6) was a 2-1 regulation game, so Sep 2 is that first one: level 0-0 through
    // two overtime periods, Pleasant Valley winning the 1 v 1s, the 1 in MaxPreps' fifth column being that win.
    {
      dateKey: '2026-09-02',
      home: 'chico',
      away: 'pleasant-valley',
      sources: { maxpreps: '8a4d7c70-1907-4b38-a059-28fd0c679f0c' },
      result: {
        goals: { chico: 0, 'pleasant-valley': 0 },
        otPeriods: 2,
        shootout: null,
        shootoutWinner: 'pleasant-valley',
        source: 'Chico High field hockey’s own account (given by the owner, Nov 14, 2026): the Oct 31 final was “the second time this season” Chico took Pleasant Valley to “double overtime and shootouts”, and this is the first; MaxPreps records the 1 v 1 win as a 1-0 score after three overtime periods',
        url: 'https://www.instagram.com/p/DfXyOZlD8eY/',
      },
    },
    // Metro South Bay, Oct 30: MaxPreps has Granite Hills 1-0 with no overtime. East County Sports (Nov 2, 2026):
    // "Granite Hills prevailed 1-0 in overtime ... Kendall Ehlers, Molina and Stonier delivered scoring conversions
    // during the overtime procedure". So the game was level 0-0 in play and settled in the shootout, the 1-0 being
    // the credited goal; the report gives three Granite Hills conversions and no Hilltop count.
    {
      dateKey: '2026-10-30',
      home: 'granite-hills',
      away: 'hilltop',
      sources: { maxpreps: 'dbac5f77-1d98-4463-9b49-739a7943446b' },
      result: {
        goals: { 'granite-hills': 0, hilltop: 0 },
        otPeriods: 1,
        shootout: null,
        shootoutWinner: 'granite-hills',
        source: 'East County Sports, Nov 2, 2026: Granite Hills “prevailed 1-0 in overtime” on three “scoring conversions during the overtime procedure”, so the game was level 0-0 in play and won in the shootout; MaxPreps has the credited 1-0 and no overtime',
        url: 'https://www.eastcountysports.com/2026/11/02/eagles-complete-stunning-title-run/',
      },
    },
    // MCAL tournament semifinal, Wed Oct 28: MaxPreps has Tamalpais 3, Marin Catholic 1 as a regulation result. The
    // Marin Independent Journal (Oct 28, 2026): "The game was scoreless after regulation and two overtimes"; Tamalpais
    // "won 3-1 in the shootout". So the goals in play are 0-0, two overtime periods were played and 3-1 is the tally.
    {
      dateKey: '2026-10-28',
      home: 'tamalpais',
      away: 'marin-catholic',
      sources: { maxpreps: '7bb048ba-9e33-4ad1-a743-2348c6637602' },
      result: {
        goals: { tamalpais: 0, 'marin-catholic': 0 },
        otPeriods: 2,
        shootout: { tamalpais: 3, 'marin-catholic': 1 },
        source: 'Marin Independent Journal, Oct 28, 2026: scoreless after regulation and two overtimes, and Tamalpais won the shootout 3-1; MaxPreps records the shootout tally as the score',
        url: null,
      },
    },
    // San Diego Section finals, Sat Nov 14 at La Jolla High School. MaxPreps lists both with no score the next day.
    //  - Division I: San Marcos 4, Poway 2 (owner, 2026-11-15, with an Instagram post of the game); San Marcos'
    //    goals were three by Arden Pantel (#14) and one by Brenna Kirsch (#5). A two-goal margin was settled in
    //    regulation (overtime is sudden victory).
    //  - Open: Bishop's v Canyon Hills carries no result here. The owner's 1-0 (2026-11-15) was withdrawn on
    //    2026-11-16 as wrong, so the game is MaxPreps' alone.
    {
      dateKey: '2026-11-14',
      home: 'san-marcos',
      away: 'poway',
      sources: { maxpreps: '607baf70-0136-4bf7-bc72-a3def7973c55' },
      result: {
        goals: { 'san-marcos': 4, poway: 2 },
        otPeriods: 0,
        shootout: null,
        source: 'an Instagram post of the Division I final, given by the owner Nov 15, 2026: San Marcos 4, Poway 2, with three goals by Arden Pantel and one by Brenna Kirsch; MaxPreps lists the game with no score',
        url: 'https://www.instagram.com/p/DfwJW8PGwlY/',
        certainty: 'reported',
      },
    },


    // ------------------------------------------------------------ a game MaxPreps lists more than once
    // The ghost's one contest. Del Norte (Crescent City) is also in DATA_QUALITY.ghostTeamIds, which drops the row
    // first.
    {
      dateKey: '2026-10-16',
      home: 'tamalpais',
      away: 'del-norte',
      sources: {
        maxpreps: 'a05bedf5-c496-4560-8f08-c38503b7d9bc',
        maxprepsDuplicates: {
          '5b9ff911-a640-4947-b9fd-8a629e775b33': 'Tamalpais vs the Del Norte (Crescent City) ghost; duplicates a05bedf5 (Tamalpais vs Del Norte, San Diego)',
        },
      },
    },
    // A stray Palomar row (MaxPreps schedules read Mon Oct 5 Pacific) on a date with no time: 9c027452 (Oct 30) has
    // Mission Vista at home, as in 5067646d (Oct 29), one day earlier, and the pair already has its two meetings.
    {
      dateKey: '2026-10-29',
      home: 'mission-vista',
      away: 'fallbrook',
      sources: {
        maxpreps: '5067646d-f60e-4ca1-9b11-5d68ff95c128',
        maxprepsDuplicates: {
          '9c027452-e21e-4e47-9eac-d2e800bfb42c': 'Mission Vista vs Fallbrook, Oct 30 with no time: a second MaxPreps row for their Palomar game on Oct 29 (5067646d); both of the pair’s meetings are on the schedule',
        },
      },
    },
    // A stray San Diego row found in the data audit of 2026-11-13, a third counted meeting of a pair in a double round
    // robin. 8c6b3f6a (Oct 13, no time) repeats the Oct 6 game (72a06852): same host, same 4-0, and on Oct 13 both
    // teams played other Avocado games at other schools (Torrey Pines home to Canyon Crest at 4:00, ec577909; La
    // Costa Canyon at Mt. Carmel at 6:00, b45e6b34); it gave both 11 league games of a possible 10.
    {
      dateKey: '2026-10-06',
      home: 'la-costa-canyon',
      away: 'torrey-pines',
      sources: {
        maxpreps: '72a06852-46fc-4cae-9377-67c247c09f68',
        maxprepsDuplicates: {
          '8c6b3f6a-4a53-4e4e-87c2-690b6b45d182': 'Torrey Pines at La Costa Canyon, Oct 13 with no time: a second MaxPreps row for their Avocado game of Oct 6 (72a06852), both 4-0; each team played another league game elsewhere that day, and the pair’s return game is Oct 29 (f1388bcc)',
        },
      },
    },
    // Two Tournament of Champions rows (research of 2026-10-29): MaxPreps, si.com and the CIF-SS widget all carry
    // Harvard-Westlake 6-0 Temecula Valley twice, on Thu Oct 22 (b5fbcc70) and Fri Oct 23; the other round-1
    // games were Thu Oct 22, so the Oct 23 row is the duplicate. Newport Harbor at Glendora was moved from Thu
    // Oct 22 to Sat Oct 24 (45732090, 3-0); the Oct 22 row stayed behind without a score.
    {
      dateKey: '2026-10-22',
      home: 'harvard-westlake',
      away: 'temecula-valley',
      sources: {
        maxpreps: 'b5fbcc70-f958-4fe9-aa57-22c309ed3fb1',
        maxprepsDuplicates: {
          '0017b5bb-5319-4742-84df-e6585dcb7056': 'Temecula Valley at Harvard-Westlake, Oct 23: a second MaxPreps row for their Tournament of Champions round-1 game of Oct 22 (b5fbcc70), both 6-0',
        },
      },
    },
    {
      dateKey: '2026-10-24',
      home: 'glendora',
      away: 'newport-harbor',
      sources: {
        maxpreps: '45732090-87ae-4b9b-86bb-7a3a0eb5a2fd',
        maxprepsDuplicates: {
          '3702e126-9414-4c0b-a13c-61e78ead2ed9': 'Newport Harbor at Glendora, Oct 22 with no score: the Tournament of Champions round-1 game was played Sat Oct 24 (45732090, Newport Harbor 3-0)',
        },
      },
    },

    // San Pasqual entered its Aug 22 tournament draw against Bonita Vista (Sep 18); Bonita of La Verne had entered the
    // same 0-0 draw the day after it was played, beside its other game of the day (La Costa Canyon, 1:00 PM). The
    // Section's power-rankings details (cifsdshome.org, school_id 726 San Pasqual and 629 Bonita Vista, read 2026-12-24)
    // list one 0-0 draw for San Pasqual that afternoon and no game at all for Bonita Vista on Aug 22.
    {
      dateKey: '2026-08-22',
      home: 'bonita',
      away: 'san-pasqual',
      sources: {
        maxpreps: 'abebe6cd-c3d3-4909-9b40-6f236232f306',
        maxprepsDuplicates: {
          'e421585f-3ac7-4d82-bb2b-d7d32fda699c': 'Bonita Vista vs San Pasqual, Aug 22: a second MaxPreps row for San Pasqual’s 0-0 tournament draw with Bonita of La Verne (abebe6cd), entered against the wrong Bonita; the CIF-SDS details list no Aug 22 game for Bonita Vista',
        },
      },
    },

    // ------------------------------------------------------------ a game no feed lists
    // SCVAL De Anza schools, Tue Oct 13 at Homestead: a third, non-league meeting of Cupertino and Homestead (their
    // league games are Sep 11, 5-5, and Oct 5, 1-1). Homestead varsity field hockey's Instagram (posted Oct 14):
    // "3-0 W v Cupertino!! Great job to Hailey and Gabby for the goals!!"; the owner (2026-11-15) has two goals to #7
    // and one to #8, and that Gabrielle Moll scored the two (so Hailey Cutler the one).
    // si.com (6575658) has it Final, Homestead 3-0, at 4:45 PM at Homestead, the NFHS Network streamed it on
    // Homestead's channel, and Homestead's athletic director's weekly update has "Played vs Cupertino" for varsity
    // with no score. MaxPreps lists the JV game (1-0, non-league) and not this one.
    {
      dateKey: '2026-10-13',
      home: 'homestead',
      away: 'cupertino',
      sources: {},
      listing: {
        time: '16:45',
        goals: { homestead: 3, cupertino: 0 },
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        nonLeague: true,
        note: 'Non-league: the pair’s third meeting. Homestead’s goals: two by Gabrielle Moll and one by Hailey Cutler',
        source: 'Homestead varsity field hockey’s Instagram, posted Oct 14, 2026: “3-0 W v Cupertino!! Great job to Hailey and Gabby for the goals!!”; si.com has the same 3-0 (game 6575658); MaxPreps does not list the game',
        url: 'https://www.instagram.com/p/Defq2JemLgM/',
      },
    },
    // PCAL, Santa Catalina's season (owner, 2026-12-22: correct all three from John Devine's posts on X; Devine covers
    // the league for the Monterey Herald). Each post read twice, through publish.twitter.com/oembed.
    //  - Sep 30 at Salinas, 1-1: Devine's post of Oct 1; si.com (6641900) has 1-1 on the game's page and on both teams'
    //    schedules. MaxPreps alone has Salinas 1-0, a final entered with no goal by period for Salinas.
    //  - Oct 6 at Greenfield, 2-1: on the league's schedule and on si.com's (6783666, no score), and not on MaxPreps.
    //    The league, si.com and Santa Catalina's own calendar all have 4:00 PM. The calendar marks it a home game and
    //    gives a 2:00 departure; the league and si.com have Greenfield as host, which is followed.
    //  - Salinas again, 1-0: MaxPreps, si.com and the league have it on Oct 29 with no score. Santa Catalina's
    //    athletics calendar (read Dec 22, 2026) has it on Thu Oct 22 at 4:45 PM at York School, where the team plays
    //    its home games, and Devine posted the result at 8:58 PM that day.
    {
      dateKey: '2026-09-30',
      home: 'salinas',
      away: 'santa-catalina',
      sources: { maxpreps: '1b7ee7fb-a566-4e17-ac6d-543e08869c65' },
      result: {
        goals: { salinas: 1, 'santa-catalina': 1 },
        otPeriods: 0,
        shootout: null,
        source: 'John Devine of the Monterey Herald, Oct 1, 2026: “Hope Yoshiyama scores on an assist from Annie Beasley in Santa Catalina’s 1-1 draw with Salinas”; si.com has 1-1 too, and MaxPreps has Salinas 1-0',
        url: 'https://x.com/JohnJDevine/status/2105695729687949781',
      },
    },
    {
      dateKey: '2026-10-06',
      home: 'greenfield',
      away: 'santa-catalina',
      sources: { official: 'pcal:2026-10-06:santa-catalina@greenfield' },
      listing: {
        time: '16:00',
        goals: { 'santa-catalina': 2, greenfield: 1 },
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        source: 'John Devine of the Monterey Herald, Oct 6, 2026: “Hope Yoshiyama produces the game-winning goal in Catalina’s 2-1 win over Greenfield”; the game is on the PCAL’s schedule, and MaxPreps does not list it',
        url: 'https://x.com/JohnJDevine/status/2107679848768688542',
      },
    },
    {
      dateKey: '2026-10-22',
      home: 'santa-catalina',
      away: 'salinas',
      sources: { maxpreps: 'ee1b713f-7a4a-4601-90a2-f7e5e608ffd4' },
      date: {
        source: 'Santa Catalina’s athletics calendar has the game on Oct 22 at 4:45 PM, and John Devine of the Monterey Herald posted the result that evening; MaxPreps and the PCAL’s schedule have Oct 29',
      },
      result: {
        goals: { 'santa-catalina': 1, salinas: 0 },
        otPeriods: 0,
        shootout: null,
        source: 'John Devine of the Monterey Herald, Oct 22, 2026: “Vera Gutierrez scores the game winning goal in Santa Catalina’s 1-0 win over Salinas”; MaxPreps lists the game with no score',
        url: 'https://x.com/JohnJDevine/status/2113480094056612283',
      },
    },
    // The LAFHA Tournament of Champions' third-place game, Thu Oct 29: on no MaxPreps schedule. Daily Pilot (Los
    // Angeles Times), Oct 30, 2026, in its report of the final: Edison beat Newport Harbor 3-2 in sudden-death
    // overtime in the third-place game (given by the owner, 2026-11-14). Miller Field is where Huntington Beach's
    // program site puts the "3rd Playoff" (src/catalog/leagues/config/sections.ts TOC).
    {
      dateKey: '2026-10-29',
      home: 'edison',
      away: 'newport-harbor',
      sources: {},
      listing: {
        time: null,
        goals: { edison: 3, 'newport-harbor': 2 },
        forfeitBy: null,
        otPeriods: 1,
        from: 'derived',
        neutral: true,
        note: 'Tournament of Champions third-place game',
        source: 'Daily Pilot (Los Angeles Times), Oct 30, 2026: Edison beat Newport Harbor 3-2 in sudden-death overtime in the Tournament of Champions third-place game; MaxPreps does not list the game',
        url: 'https://www.latimes.com/socal/daily-pilot/sports/story/2026-10-30/harvard-westlake-rallies-to-top-huntington-beach-field-hockey-in-toc-final',
      },
    },
    // The EAL Super Regional, Sat Oct 31 (the Northern Section's postseason): all six teams, the top two on byes.
    // The day's game schedule (a Google Sheet headed "10/31/2026 games. Note: Morning games are at both venues",
    // given by the owner on 2026-11-14, home listed first) has seven games:
    //   8:30  Chico vs. Corning (3v6), Chico HS          8:30  Lassen vs Bella Vista (4v5), PV HS
    //   10:00 Davis vs (3 vs 6 winner), Chico HS         10:00 PV vs (4 vs 5 winner), PV HS
    //   12:30 5th place (losers of 8:30 games), PV HS    1:30  3rd place (losers of 10:00 games), PV HS
    //   2:30  1st place (winners of 10:00 games), PV HS
    // MaxPreps has two of the seven: Pleasant Valley 2-0 Bella Vista (10:00) and the final (2:30). Who won the
    // others: Chico beat Corning and then Davis (Chico High field hockey's own account, instagram.com/
    // chicohighfieldhockey, posts DfIfh7TFtXO and DfXyOZlD8eY, given by the owner: "Our girls worked their way up
    // from an 8:30 AM game, then immediately into another competitive game to reach the championship. With two
    // beautiful goals against Davis ... our girls secured their spot in the championship game against PV");
    // Bella Vista beat Lassen (it played the 10:00 semifinal); Davis beat Bella Vista for third place (owner, citing
    // Stick Together). No source gives the winner of the 5th-place game, or the score of any of the five, so each
    // is listed without a score, never as a guess. (The NFHS Network's listings for the day pair the first-round
    // teams the other way; they were set beforehand and are not followed.)
    {
      dateKey: '2026-10-31',
      home: 'chico',
      away: 'corning',
      sources: {},
      listing: {
        time: '08:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        venue: 'Chico High School',
        winner: 'chico',
        note: 'Super Regional first round. Chico won and went on to the semifinal; no source has published the score',
        source: 'the day’s game schedule (“10/31/2026 games”, given by the owner Nov 14, 2026); Chico High field hockey’s own account for the result',
        url: 'https://www.instagram.com/p/DfIfh7TFtXO/',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'lassen',
      away: 'bella-vista',
      sources: {},
      listing: {
        time: '08:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        venue: 'Pleasant Valley High School',
        winner: 'bella-vista',
        note: 'Super Regional first round. Bella Vista won and went on to the semifinal; no source has published the score',
        source: 'the day’s game schedule (“10/31/2026 games”, given by the owner Nov 14, 2026); Bella Vista played the 10:00 semifinal',
        url: 'https://docs.google.com/spreadsheets/d/110pWPbVlFahEQNPYEvQkd_ColS3kDTEQS5uI87v9s8k/edit?gid=0#gid=0',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'davis',
      away: 'chico',
      sources: {},
      listing: {
        time: '10:00',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        venue: 'Chico High School',
        winner: 'chico',
        note: 'Super Regional semifinal. Chico won with two goals to reach the final; no source has published the score',
        source: 'the day’s game schedule (“10/31/2026 games”, given by the owner Nov 14, 2026); Chico High field hockey’s own account: “With two beautiful goals against Davis ... our girls secured their spot in the championship game against PV”',
        url: 'https://www.instagram.com/p/DfXyOZlD8eY/',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'corning',
      away: 'lassen',
      sources: {},
      listing: {
        time: '12:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        venue: 'Pleasant Valley High School',
        note: 'Super Regional fifth-place game. No source has published the result',
        source: 'the day’s game schedule (“10/31/2026 games”, given by the owner Nov 14, 2026)',
        url: 'https://docs.google.com/spreadsheets/d/110pWPbVlFahEQNPYEvQkd_ColS3kDTEQS5uI87v9s8k/edit?gid=0#gid=0',
      },
    },
    {
      dateKey: '2026-10-31',
      home: 'davis',
      away: 'bella-vista',
      sources: {},
      listing: {
        time: '13:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        venue: 'Pleasant Valley High School',
        winner: 'davis',
        note: 'Super Regional third-place game. Davis won; no source has published the score',
        source: 'the day’s game schedule (“10/31/2026 games”, given by the owner Nov 14, 2026); the owner’s report, citing Stick Together, that Davis won',
        url: 'https://docs.google.com/spreadsheets/d/110pWPbVlFahEQNPYEvQkd_ColS3kDTEQS5uI87v9s8k/edit?gid=0#gid=0',
      },
    },
    // Palomar, Fri Oct 30: the pair's second league game. cifsshome.org (the San Diego Section's own score listing,
    // read Nov 14, 2026): Poway 0, Valley Center 1, 6:00 PM, League, "Game forfeited by Poway"; si.com has the
    // same 1-0. MaxPreps listed the fixture on Oct 6 and has since removed it from both schedules.
    {
      dateKey: '2026-10-30',
      home: 'poway',
      away: 'valley-center',
      sources: {},
      listing: {
        time: '18:00',
        goals: { poway: 0, 'valley-center': 1 },
        forfeitBy: 'poway',
        from: 'cifss',
        certainty: 'reported',
        otPeriods: 0,
        source: 'cifsshome.org, the San Diego Section’s score listing for Oct 30, 2026: Poway 0, Valley Center 1, a league game, “Game forfeited by Poway”; MaxPreps no longer lists the game',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=3&year=2026&sport_id=30&date_from=10%2F30%2F2026&date_to=10%2F30%2F2026',
      },
    },
  ],
  rejected: {
    '5cf5e3df-6e72-4f44-9b8d-e69da30b85c5': 'Archie Williams at Marin Academy, Aug 18: not on the official MCAL schedule; a spurious unscored row',
    // A stray Palomar row (MaxPreps schedules read Mon Oct 5 Pacific) on a date with no time; its pair already has its
    // two meetings, so counting it would add a third game and a false "league result missing" row. c7dbdbcc (Oct 9) has
    // Poway at home, as in the Sep 15 meeting (67865f1e), while Fallbrook hosts the Oct 13 one (0b3cfb7d), so no source
    // ties it to either meeting: it is no fixture's duplicate, and its note names neither as the original.
    'c7dbdbcc-5f41-4192-b8b2-eb79cca2523a': 'Poway vs Fallbrook, Oct 9 with no time: a third MaxPreps row for the pair, which already has both of its Palomar meetings on the schedule (Sep 15, 67865f1e; Oct 13, 0b3cfb7d)',
    // A scrimmage (owner, 2026-11-14): MaxPreps lists it as a non-league final with the note "Scrimmage".
    '5c14da41-b4c8-412f-aff3-34c8b454af35': 'Presentation at Willow Glen, Aug 31: a scrimmage (MaxPreps’ own note on the row says so), not a game',
    // Found in the data audit of 2026-11-13. e767ad95 (Oct 30, never scored, last edited Sep 10) is the slot the pair's
    // second game was moved out of: they played Oct 21 at Southwest (35e91119) and Oct 27 at El Capitan (2a4f1334).
    'e767ad95-30ad-4777-b1bb-0dac58d9db3f': 'Southwest at El Capitan, Oct 30 with no score: a third MaxPreps row for a Metro South Bay pair whose two games were played Oct 21 (35e91119) and Oct 27 (2a4f1334)',
  },
};
