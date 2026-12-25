/**
 * Basketball's entries in the corrections ledger (./shape.ts): MaxPreps rows that are no game or a second row of one,
 * the games the owner has reported, starts and hosts MaxPreps has wrong, forfeits it does not record, and the
 * tournament games it lists at one school's home though they were at a third school's gym, published at a neutral site
 * (./host-correction.ts).
 */

import type { FixtureLedger } from './shape';

const mp = (path: string, contest: string): string => `https://www.maxpreps.com/${path}/?c=${contest}`;

export const BASKETBALL_LEDGER: FixtureLedger = {
  fixtures: [
    // Christopher's Jan 13 league game is at Pioneer of San Jose (18b406ab, on the BVAL schedule); a second row,
    // the same night at the same time, names Pioneer of Woodland.
    {
      dateKey: '2027-01-13',
      home: 'pioneer',
      away: 'christopher',
      sources: {
        maxpreps: '18b406ab-ab78-41ff-a4fc-6551e8c4ee4b',
        maxprepsDuplicates: {
          '30211366-90ce-40c4-aef9-983a7275b0c6': 'Christopher at Pioneer (Woodland), Jan 13: a second MaxPreps row for Christopher’s Mt. Hamilton game at Pioneer (San Jose) the same night (18b406ab), with the wrong Pioneer',
        },
      },
    },
    // The BVAL schedule has Pioneer at Christopher on Wed Feb 3 (37af39e8, matched); on Mon Feb 1 Pioneer is at Leigh
    // (380c16d6, on the schedule). The Feb 1 row is the game's earlier date left behind.
    {
      dateKey: '2027-02-03',
      home: 'christopher',
      away: 'pioneer',
      sources: {
        maxpreps: '37af39e8-34ea-4a04-a2c0-50994e9bac78',
        maxprepsDuplicates: {
          '946b7447-4c09-499c-84a2-7b57b8c8585b': 'Pioneer at Christopher, Feb 1: a stale MaxPreps row for their Mt. Hamilton game of Feb 3 (37af39e8); Pioneer plays at Leigh on Feb 1',
        },
      },
    },
    // A non-league game on neither school's MaxPreps schedule (read 2026-11-14), given by the owner on 2026-11-14 with
    // Cupertino's own schedule: the printable 2026-2027 Boys Basketball Schedule linked from chs.fuhsd.org's boys
    // basketball page ("updated on 11/11/26"), first row "Tuesday 24-Nov | Santa Teresa High School | CHS | 5:30/7:00"
    // (JV/varsity). Listed without a score until MaxPreps lists the game.
    {
      dateKey: '2026-11-24',
      home: 'cupertino',
      away: 'santa-teresa',
      sources: {},
      listing: {
        time: '19:00',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        reportedOn: '2026-11-14',
        jv: { dateKey: '2026-11-24', time: '17:30' },
        source: 'Cupertino High School’s 2026-2027 Boys Basketball Schedule (updated Nov 11, 2026): Santa Teresa at CHS on Tue Nov 24, JV 5:30 PM, varsity 7 PM; MaxPreps does not list the game',
        url: 'https://chs.fuhsd.org/uploaded/Athletics_26-27/Basketball_boys_26.pdf',
      },
    },
    // The Fremont (Sunnyvale) tournament, Thu Dec 17 to Sat Dec 19: a four-team round robin of Fremont, Aragon,
    // Independence and Cupertino. MaxPreps (read 2026-12-13) has five of its six games: Aragon at Fremont (Dec 17,
    // 7 PM), Independence at Fremont and Cupertino at Aragon (Dec 18), Cupertino at Fremont and Independence at Aragon
    // (Dec 19). The sixth, Independence vs Cupertino on Dec 17, is on neither school's MaxPreps schedule. Given by the
    // owner on 2026-12-14 with Independence boys basketball's schedule graphic (@ihsboysbball, posted Nov 2, 2026):
    // "12/17 Tournament [Cupertino Pioneers] @ Fremont Sunnyvale 530PM". Cupertino's own printable schedule (the PDF
    // cited above) has "Thur-Sat 17-19-Dec Fremont High School Tournament (Varsity) FHS TBA". A varsity tournament
    // game at Fremont's gym, so at a neutral site and with no JV game; listed without a score until MaxPreps lists it.
    {
      dateKey: '2026-12-17',
      home: 'independence',
      away: 'cupertino',
      sources: {},
      listing: {
        time: '17:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        venue: 'Fremont High School',
        note: 'Fremont (Sunnyvale) tournament',
        reportedOn: '2026-12-14',
        source: 'Independence boys basketball’s Instagram schedule, posted Nov 2, 2026: Cupertino on Thu Dec 17 at 5:30 PM in the tournament at Fremont (Sunnyvale), which Cupertino’s own schedule has Dec 17-19; MaxPreps does not list the game',
        url: 'https://www.instagram.com/ihsboysbball/',
      },
    },
    // The PAL's Ocean schedule (src/catalog/leagues/config/basketball/pal.ts cites it) has both South San Francisco v
    // Jefferson games; MaxPreps has neither, and has Jefferson's opponent of Feb 5 as "Non Varsity Opponent" (48be38b3, in
    // `standIns`): once MaxPreps names the opponent on that row, the row is the game and the listing gives way to it.
    {
      dateKey: '2027-01-15',
      home: 'south-san-francisco',
      away: 'jefferson',
      sources: {},
      listing: {
        time: '19:45',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        reportedOn: '2026-12-24',
        jv: { dateKey: '2027-01-15', time: '15:15' },
        note: 'On the PAL’s schedule; MaxPreps does not list the game',
        source: 'The PAL’s boys basketball schedule (updated Oct 30, 2026) has Jefferson at South San Francisco, JV 3:15 and varsity 7:45; MaxPreps lists no such game',
        url: 'https://drive.google.com/file/d/1nH7_Sv3IS85PbS-UXlxIDU4X6v3KNg1b/view',
      },
    },
    {
      dateKey: '2027-02-05',
      home: 'south-san-francisco',
      away: 'jefferson',
      sources: {},
      listing: {
        time: '19:45',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        neutral: true,
        reportedOn: '2026-12-24',
        jv: { dateKey: '2027-02-05', time: '15:15' },
        note: 'Place to be announced, on the PAL’s schedule; MaxPreps does not list the game',
        source: 'The PAL’s boys basketball schedule (updated Oct 30, 2026) has South San Francisco v Jefferson at a place to be announced, JV 3:15 and varsity 7:45; MaxPreps lists Jefferson’s opponent that night only as “Non Varsity Opponent”',
        url: 'https://drive.google.com/file/d/1nH7_Sv3IS85PbS-UXlxIDU4X6v3KNg1b/view',
      },
    },
    // The AAA's schedule has all 13 of each Division 1 team's games, and MaxPreps every pairing but this. The two differ
    // on one day: Lowell at Mission (095dc00d) is Feb 9 on MaxPreps (changed Dec 18) and Jan 27 on the schedule (as of
    // Dec 22), and nothing else read says which.
    {
      dateKey: '2027-01-15',
      home: 'oconnell',
      away: 'kipp-sf',
      sources: {},
      listing: {
        time: '17:30',
        goals: null,
        forfeitBy: null,
        otPeriods: 0,
        from: 'derived',
        reportedOn: '2026-12-24',
        note: 'On the AAA’s schedule; MaxPreps does not list the game',
        source: 'The AAA’s boys basketball schedule (as of Dec 22, 2026) has KIPP at O’Connell at 5:30; MaxPreps lists no such game',
        url: 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit',
      },
    },
    // The WBAL's schedule has Crystal Springs at Priory once, on Feb 16, a day neither school has a time or a JV game
    // for. MaxPreps has both levels on Feb 2 with times and streams, and the row for Feb 16 unchanged since July.
    {
      dateKey: '2027-02-02',
      home: 'priory',
      away: 'crystal-springs',
      sources: {
        maxpreps: '995e5998-086c-4b98-b591-4cc40e6b6ced',
        maxprepsDuplicates: {
          '8d47b524-de9a-485b-accf-24b89a4c63d1': 'Crystal Springs at Priory, Feb 16 with no time: the earlier day of their one WBAL game, now on Feb 2 at both levels (995e5998)',
        },
      },
    },
    // St. Francis has two Mission rows each for its games with Monte Vista Christian and at Alisal that the PCAL's
    // schedule has once. St. Francis entered the Jan 12 game on Dec 22, 2026, and the NFHS Network has it on the school's
    // channel that night; the pair's other game, on Feb 3, is at Monte Vista Christian. The row for the Jan 13 game there
    // is the schedule's own day, from Nov 20. The Alisal game is on Feb 10 on the PCAL's schedule, on Alisal's ticket and
    // on the NFHS Network.
    {
      dateKey: '2027-01-12',
      home: 'st-francis-watsonville',
      away: 'monte-vista-christian',
      sources: {
        maxpreps: 'eb93690c-9c88-44e8-8a58-f97856530685',
        maxprepsDuplicates: {
          '5c6d00f5-c6a2-4105-b2a4-993266d2de49': 'St. Francis at Monte Vista Christian, Jan 13: the earlier day and site of their Mission game of Jan 12 at St. Francis (eb93690c); the pair’s other game, at Monte Vista Christian, is on Feb 3 (07a3bb2c)',
        },
      },
    },
    {
      dateKey: '2027-02-10',
      home: 'alisal',
      away: 'st-francis-watsonville',
      sources: {
        maxpreps: '3c5ddf8e-93ec-4938-8583-45b32ad837fe',
        maxprepsDuplicates: {
          '0713580b-64aa-4f29-866f-9b04d5126c18': 'St. Francis at Alisal, Feb 11: a second MaxPreps row, entered on Dec 23, 2026, for their Mission game of Feb 10 (3c5ddf8e), the day the PCAL’s schedule, the ticket and the NFHS Network have',
        },
      },
    },
    // ------------------------------------------------------------ two starts entered as morning (read 2026-12-24)
    {
      dateKey: '2026-12-05',
      home: 'north-salinas',
      away: 'greenfield',
      sources: { maxpreps: 'f25cff42-9713-4897-84fb-808d878f7bcb' },
      date: {
        time: '15:30',
        from: '2026-12-05T03:30',
        source: 'MaxPreps has 3:30 AM, an afternoon start entered as morning: the tournament’s other games that day start at 12:30, 2:00 and 5:00 PM',
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'live-oak',
      away: 'westmont',
      sources: { maxpreps: 'd2a51d06-7686-4a09-aec3-27138937c086' },
      date: {
        time: '18:30',
        from: '2026-12-11T06:30',
        source: 'MaxPreps has 6:30 AM, an evening start entered as morning: the tournament’s other games that day start at 5:00 and 7:00 PM',
      },
    },

    // ------------------------------------------------------------ a result MaxPreps does not have
    // The CCS's own score listing (cifsshome.org) has the result in one row and no score in a second, the other
    // school's. One source, entered by a school, but the only one, as for field hockey's Helix-Bonita Vista.
    {
      dateKey: '2026-12-22',
      home: 'macdonald',
      away: 'lincoln',
      sources: { maxpreps: '49864163-2087-440d-a4c7-cc8ec14915b7' },
      result: {
        goals: { macdonald: 56, lincoln: 58 },
        otPeriods: 0,
        shootout: null,
        certainty: 'reported',
        fillsOnly: true,
        source: 'cifsshome.org, the Central Coast Section’s score listing for Dec 22, 2026: Lincoln 58, MacDonald 56; MaxPreps lists the game with no score',
        url: 'https://www.cifsshome.org/widget/schedule-score?section_id=4&year=2026&sport_id=3&date_from=12%2F22%2F2026&date_to=12%2F22%2F2026',
      },
    },

    // ------------------------------------------------------------ June Jordan's two forfeits
    // The AAA's schedule (the sheet src/catalog/leagues/config/basketball/aaa.ts cites, as of Dec 22, 2026) marks June
    // Jordan's first two Division 2 games "Forfeit June Jordan" and its other ten "Dropped June Jordan". The four of
    // those ten MaxPreps lists are in `rejected`. The 1-0 is a nominal score: a forfeit adds no points for or against.
    {
      dateKey: '2026-12-08',
      home: 'june-jordan',
      away: 'lycee-francais',
      sources: { maxpreps: '6e09a26b-633f-4077-b0d8-eb8112ece4c4' },
      result: {
        goals: { 'june-jordan': 0, 'lycee-francais': 1 },
        forfeitBy: 'june-jordan',
        otPeriods: 0,
        shootout: null,
        source: 'The AAA’s own schedule marks this game “Forfeit June Jordan”; MaxPreps lists it with no score',
        url: 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit',
      },
    },
    {
      dateKey: '2026-12-10',
      home: 'june-jordan',
      away: 'ruth-asawa-sota',
      sources: {},
      listing: {
        time: '17:30',
        goals: { 'june-jordan': 0, 'ruth-asawa-sota': 1 },
        forfeitBy: 'june-jordan',
        otPeriods: 0,
        from: 'derived',
        source: 'The AAA’s own schedule marks this game “Forfeit June Jordan”; MaxPreps does not list it',
        url: 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit',
      },
    },

    // ------------------------------------------------------------ a game at the other school than MaxPreps has
    {
      dateKey: '2026-12-03',
      home: 'north-monterey-county',
      away: 'marina-mariners',
      sources: { maxpreps: '7af795c0-3a12-4b1a-a649-977546f434e8' },
      host: {
        source: 'MaxPreps’ own location note has it at North Monterey County High School, where the JV teams played that night; MaxPreps lists Marina as host',
        url: mp('ca/basketball/game/marina-vs-north-monterey-county-castroville/12-3-2026', '7af795c0-3a12-4b1a-a649-977546f434e8'),
      },
    },
    // The PAL's schedule (src/catalog/leagues/config/basketball/pal.ts cites it) has each pair's other game, on Feb 9 and
    // Jan 5, at the other school. MaxPreps has both games of each pair there.
    {
      dateKey: '2027-01-21',
      home: 'san-mateo',
      away: 'south-san-francisco',
      sources: { maxpreps: 'cb0b56ad-4d21-48c3-a756-0b8c5836d350' },
      host: {
        source: 'The PAL’s 2026-27 schedule has South San Francisco at San Mateo on Jan 21; MaxPreps lists South San Francisco as host',
        url: 'https://drive.google.com/file/d/1nH7_Sv3IS85PbS-UXlxIDU4X6v3KNg1b/view',
      },
    },
    {
      dateKey: '2027-01-26',
      home: 'san-mateo',
      away: 'capuchino',
      sources: { maxpreps: '28b43af8-b4d6-4502-b59d-95d41afa711e' },
      host: {
        source: 'The PAL’s 2026-27 schedule has Capuchino at San Mateo on Jan 26; MaxPreps lists Capuchino as host',
        url: 'https://drive.google.com/file/d/1nH7_Sv3IS85PbS-UXlxIDU4X6v3KNg1b/view',
      },
    },
    // The two schools' other game, on Jan 20, is at Cupertino on the league's schedule and on MaxPreps.
    {
      dateKey: '2027-02-10',
      home: 'monta-vista',
      away: 'cupertino',
      sources: { maxpreps: '7338a824-7035-4f63-b99e-964ba3b07ea3' },
      host: {
        source: 'The SCVAL’s El Camino schedule has Cupertino at Monta Vista on Feb 10; MaxPreps lists Cupertino as host',
        url: 'https://scval.com/winterSports/26-27%20SCVAL%20BB%20Schedule%20EC%20Boys%20Final_revSep25.pdf',
      },
    },
    // The ticket on MaxPreps' page for the game is College Park's own, for its gym.
    {
      dateKey: '2027-01-11',
      home: 'college-park',
      away: 'lowell',
      sources: { maxpreps: 'ee33de3f-bc1d-4059-8431-0fedfe679e41' },
      host: {
        source: 'The game’s ticket is College Park High School’s own, for its gym; MaxPreps lists Lowell as host',
        url: mp('ca/basketball/game/college-park-pleasant-hill-vs-lowell-san-francisco/1-11-2027', 'ee33de3f-bc1d-4059-8431-0fedfe679e41'),
      },
    },
    // The two Mission games of Rancho San Juan and St. Francis. The PCAL's schedule has the first at St. Francis and the
    // second a day later than MaxPreps, at Rancho San Juan; the NFHS Network has the first on St. Francis' channel, and
    // Rancho San Juan has a ticket for the second. Its ticket for the first is for its own gym too, so the page does not
    // link it (data/broken-links.json). Read 2026-12-24.
    {
      dateKey: '2027-01-05',
      home: 'st-francis-watsonville',
      away: 'rancho-san-juan',
      sources: { maxpreps: 'b38fe612-8ffa-4c82-b26c-9bff0fa09b10' },
      host: {
        source: 'The PCAL’s Mission schedule has Rancho San Juan at St. Francis on Jan 5, and the NFHS Network has the game on St. Francis’ channel; MaxPreps lists Rancho San Juan as host',
        url: 'https://www.nfhsnetwork.com/events/st-francis-high-school-watsonville-watsonville-ca/gam4c5ebbea4a',
      },
    },
    {
      dateKey: '2027-01-27',
      home: 'rancho-san-juan',
      away: 'st-francis-watsonville',
      sources: { maxpreps: 'eb7f0479-687f-4322-897a-ec71753c822b' },
      date: {
        time: '19:00',
        from: '2027-01-26T19:00',
        source: 'the PCAL’s Mission schedule has the game on Wed Jan 27, varsity at 7:00 PM, and Rancho San Juan’s ticket is for Jan 27 too; MaxPreps dates it Jan 26',
      },
      host: {
        source: 'The PCAL’s Mission schedule has St. Francis at Rancho San Juan on Jan 27, and the ticket is Rancho San Juan’s own, for its gym; MaxPreps lists St. Francis as host',
        url: 'https://pcalathletics.org/wp-content/pdf/2026-2027-PCAL-Boys-Basketball.Mission.Final_.pdf',
      },
    },

    // ------------------------------------------------------------ a school's own tournament, in its own gym
    // MaxPreps has the host's other games of each tournament at home, and these at a neutral site (read 2026-12-24). The
    // tournament and its gym are named by the row's own note, by the NFHS Network, or by MaxPreps' notes on the
    // tournament's other games.
    {
      dateKey: '2026-12-02',
      home: 'james-lick',
      away: 'aragon',
      sources: { maxpreps: 'b9f53c69-e318-46cd-8f1c-e81282e8c6e5' },
      host: {
        source: 'A game of James Lick’s own tournament, as MaxPreps’ own location note says (“James Lick Tournament”); MaxPreps lists it at a neutral site',
        url: mp('ca/basketball/game/aragon-san-mateo-vs-james-lick-san-jose/12-2-2026', 'b9f53c69-e318-46cd-8f1c-e81282e8c6e5'),
      },
    },
    {
      dateKey: '2026-12-03',
      home: 'westmont',
      away: 'mountain-view',
      sources: { maxpreps: '1207569d-013f-4f8a-8d03-e89b3c7e7af6' },
      host: {
        source: 'A game of Westmont’s own tournament, as MaxPreps’ own location note says (“Gary Brinck Westmont Invitational Second Round”); MaxPreps lists it at a neutral site',
        url: mp('ca/basketball/game/mountain-view-vs-westmont-campbell/12-3-2026', '1207569d-013f-4f8a-8d03-e89b3c7e7af6'),
      },
    },
    {
      dateKey: '2026-12-04',
      home: 'westmont',
      away: 'fremont',
      sources: { maxpreps: '2d8fea0e-fe7a-41b5-abb3-1e2630e96d27' },
      host: {
        source: 'A game of the Gary Brinck Invitational at Westmont, which MaxPreps names on the tournament’s other games of the day (“Gary Brinck Invitational - Westmont HS”); MaxPreps lists it at a neutral site',
        url: mp('ca/basketball/game/fremont-sunnyvale-vs-westmont-campbell/12-4-2026', '2d8fea0e-fe7a-41b5-abb3-1e2630e96d27'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'palma',
      away: 'soquel',
      sources: { maxpreps: '37fe3af4-066b-4740-b177-ea43d9d5e2a0' },
      host: {
        source: 'A game of the Scattini Memorial Tournament at Palma, which MaxPreps names on Soquel’s other games there (“Scattini Memorial Tournament- Palma High School”); MaxPreps lists it at a neutral site',
        url: mp('ca/basketball/game/palma-salinas-vs-soquel/12-11-2026', '37fe3af4-066b-4740-b177-ea43d9d5e2a0'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'watsonville',
      away: 'hollister',
      sources: { maxpreps: 'f8900ca3-0c0c-4114-bc81-e014a7cbcf4c' },
      host: {
        source: 'A game of Watsonville’s own tournament, as MaxPreps’ own location note says (“Watsonville Tournament”); MaxPreps lists it at a neutral site',
        url: mp('ca/basketball/game/hollister-vs-watsonville/12-11-2026', 'f8900ca3-0c0c-4114-bc81-e014a7cbcf4c'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'watsonville',
      away: 'pajaro-valley',
      sources: { maxpreps: '07d821b2-fecc-45a0-8834-a42d41059055' },
      host: {
        source: 'A game of Watsonville’s own tournament, which the NFHS Network has on Watsonville High School’s channel; MaxPreps lists it at a neutral site',
        url: 'https://www.nfhsnetwork.com/events/watsonville-high-school-watsonville-ca/gam73e520aa45',
      },
    },

    // ------------------------------------------------------------ games at a third school's gym
    // MaxPreps' own location note on the row names the gym or the tournament, and neither side is its host (read
    // 2026-12-24). First the games played by then, then those to come and one still without a score.
    {
      dateKey: '2026-11-28',
      home: 'oakwood',
      away: 'benicia',
      sources: { maxpreps: '8cff37a5-4dd9-4dc5-a483-c0cffdd22415' },
      neutral: {
        source: 'A tournament game at the Cummins Center, as MaxPreps’ own location note says (“The Cummins Center”); MaxPreps lists Oakwood as host',
        url: mp('ca/basketball/game/benicia-vs-oakwood-morgan-hill/11-28-2026', '8cff37a5-4dd9-4dc5-a483-c0cffdd22415'),
      },
    },
    {
      dateKey: '2026-11-28',
      home: 'mitty',
      away: 'san-lorenzo',
      sources: { maxpreps: 'b47a61a4-e6c5-4a4b-8f5d-8c177101e4de' },
      neutral: {
        source: 'A game at the Cummins Center, as MaxPreps’ own location note says (“The Cummins Center”); MaxPreps lists Archbishop Mitty as host',
        url: mp('ca/basketball/game/archbishop-mitty-san-jose-vs-san-lorenzo/11-28-2026', 'b47a61a4-e6c5-4a4b-8f5d-8c177101e4de'),
      },
    },
    {
      dateKey: '2026-12-03',
      home: 'greenfield',
      away: 'oak-grove',
      sources: { maxpreps: 'f82645be-b830-4c4d-9105-5b26bc2ced70' },
      neutral: {
        source: 'An Alisal Tournament game at Alisal High School, as MaxPreps’ own location note says (“Alisal Tournament”); MaxPreps lists Greenfield as host',
        url: mp('ca/basketball/game/greenfield-vs-oak-grove-san-jose/12-3-2026', 'f82645be-b830-4c4d-9105-5b26bc2ced70'),
      },
    },
    {
      dateKey: '2026-12-03',
      home: 'balboa-sf',
      away: 'san-mateo',
      sources: { maxpreps: 'bd7d3bfc-0fd6-44a1-ada1-a6ddd3e85610' },
      neutral: {
        source: 'A Lick-Wilmerding tournament game at Lick-Wilmerding High School, as MaxPreps’ own location note says (“Lick Wilmerding Tourney”); MaxPreps lists Balboa as host',
        url: mp('ca/basketball/game/balboa-san-francisco-vs-san-mateo/12-3-2026', 'bd7d3bfc-0fd6-44a1-ada1-a6ddd3e85610'),
      },
    },
    {
      dateKey: '2026-12-04',
      home: 'kipp-san-jose',
      away: 'oak-grove',
      sources: { maxpreps: '4763ac5f-78ea-4af0-beca-4a26bd17f7ad' },
      neutral: {
        source: 'An Alisal Tournament game at Alisal High School, as MaxPreps’ own location note says (“Alisal Tournament”); MaxPreps lists KIPP San Jose Collegiate as host',
        url: mp('ca/basketball/game/kipp-san-jose-collegiate-wes-vs-oak-grove-san-jose/12-4-2026', '4763ac5f-78ea-4af0-beca-4a26bd17f7ad'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'bellarmine',
      away: 'hayward',
      sources: { maxpreps: 'a08a5aa5-21d1-4d52-98f4-054c729f4b8c' },
      neutral: {
        source: 'A tournament game at San Leandro High School, as MaxPreps’ own location note says (“SIMPLY Basketball Showcase @ San Leandro HS”); MaxPreps lists Bellarmine College Prep as host',
        url: mp('ca/basketball/game/bellarmine-college-prep-san-jose-vs-hayward/12-5-2026', 'a08a5aa5-21d1-4d52-98f4-054c729f4b8c'),
      },
    },
    {
      dateKey: '2026-12-10',
      home: 'newark-memorial',
      away: 'san-jose',
      sources: { maxpreps: '87da4cf7-522f-4d4e-a030-45f9c821acfb' },
      neutral: {
        source: 'A tournament game at Washington High School (Fremont), as MaxPreps’ own location note says (“Washington High School - Fremont”); MaxPreps lists Newark Memorial as host',
        url: mp('ca/basketball/game/newark-memorial-vs-san-jose/12-10-2026', '87da4cf7-522f-4d4e-a030-45f9c821acfb'),
      },
    },
    {
      dateKey: '2026-12-10',
      home: 'sobrato',
      away: 'westmont',
      sources: { maxpreps: 'e344bedb-e273-4b69-a0f4-0d9ebbaa7f17' },
      neutral: {
        source: 'A Bob Hagen Tournament game at Gilroy High School, as MaxPreps’ own location note says (“Gilroy High School (Bob Hagen Tournament)”); MaxPreps lists Ann Sobrato as host',
        url: mp('ca/basketball/game/ann-sobrato-morgan-hill-vs-westmont-campbell/12-10-2026', 'e344bedb-e273-4b69-a0f4-0d9ebbaa7f17'),
      },
    },
    {
      dateKey: '2026-12-10',
      home: 'santa-teresa',
      away: 'santa-cruz',
      sources: { maxpreps: '0a6089ea-02d9-4a6e-94f1-81fcb24ad716' },
      neutral: {
        source: 'A tournament game at Los Gatos High School, as MaxPreps’ own location note says (“Los Gatos High Basketball Tournament”); MaxPreps lists Santa Teresa as host',
        url: mp('ca/basketball/game/santa-cruz-vs-santa-teresa-san-jose/12-10-2026', '0a6089ea-02d9-4a6e-94f1-81fcb24ad716'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'carmel',
      away: 'albany',
      sources: { maxpreps: '6086a223-f376-4162-a570-2ce45db905bb' },
      neutral: {
        source: 'A game at Pacific Grove High School, as MaxPreps’ own location note says (“Pacific Grove High School”); MaxPreps lists Carmel as host',
        url: mp('ca/basketball/game/albany-vs-carmel/12-11-2026', '6086a223-f376-4162-a570-2ce45db905bb'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'dublin',
      away: 'homestead',
      sources: { maxpreps: 'f53fff6d-b2a2-476a-9a7a-c02ddbaa6b14' },
      neutral: {
        source: 'A tournament game at Lynbrook High School, as MaxPreps’ own location note says (“Lynbrook HS (San Jose) Tournament”); MaxPreps lists Dublin as host',
        url: mp('ca/basketball/game/dublin-vs-homestead-cupertino/12-11-2026', 'f53fff6d-b2a2-476a-9a7a-c02ddbaa6b14'),
      },
    },
    // The note on Woodside's game of the next day puts the tournament at Liberty High School.
    {
      dateKey: '2026-12-11',
      home: 'woodside',
      away: 'heritage',
      sources: { maxpreps: 'f161eab1-d4ca-4d8f-87f1-b435654a63b4' },
      neutral: {
        source: 'A Stonebarger Tournament game, as MaxPreps’ own location note says (“Stonebarger Tourney”); MaxPreps lists Woodside as host',
        url: mp('ca/basketball/game/heritage-brentwood-vs-woodside/12-11-2026', 'f161eab1-d4ca-4d8f-87f1-b435654a63b4'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'marina-mariners',
      away: 'willow-glen',
      sources: { maxpreps: '20aa26e6-327d-4897-9550-08ad126404ab' },
      neutral: {
        source: 'A game of the tournament at Palma, as MaxPreps’ own location note says (“@ Palma Tournament”); MaxPreps lists Marina as host',
        url: mp('ca/basketball/game/marina-vs-willow-glen-san-jose/12-12-2026', '20aa26e6-327d-4897-9550-08ad126404ab'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'riordan',
      away: 'central-catholic',
      sources: { maxpreps: 'c98b1818-dd66-466d-b306-396b5193dd6f' },
      neutral: {
        source: 'An Elite 8 game at Saint Joseph High School (Santa Maria), as MaxPreps’ own location note says (“Elite 8 @ Saint Joseph (Santa Maria)”); MaxPreps lists Archbishop Riordan as host',
        url: mp('inter-state/basketball/game/archbishop-riordan-san-francisco-ca-vs-central-catholic-portland-or/12-12-2026', 'c98b1818-dd66-466d-b306-396b5193dd6f'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'elk-grove',
      away: 'gunn',
      sources: { maxpreps: '6c229ab6-6474-46e3-8ba4-f122be142f1d' },
      neutral: {
        source: 'A game of the tournament at Saint Francis, as MaxPreps’ own location note says (“@ Saint Francis Day 2”); MaxPreps lists Elk Grove as host',
        url: mp('ca/basketball/game/elk-grove-vs-gunn-palo-alto/12-12-2026', '6c229ab6-6474-46e3-8ba4-f122be142f1d'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'sacred-heart-cathedral',
      away: 'justin-siena',
      sources: { maxpreps: '4e613e7a-6e43-4ac4-b4ea-ffbcac9dac4d' },
      neutral: {
        source: 'A tournament game at De La Salle High School, as MaxPreps’ own location note says (“De La Salle HS”); MaxPreps lists Sacred Heart Cathedral as host',
        url: mp('ca/basketball/game/justin-siena-napa-vs-sacred-heart-cathedral-preparatory-san-francisco/12-12-2026', '4e613e7a-6e43-4ac4-b4ea-ffbcac9dac4d'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'balboa-sf',
      away: 'wallenberg',
      sources: { maxpreps: '492010fb-1cf7-48d5-8e66-44f63a10ab71' },
      neutral: {
        source: 'A Cardinal Classic game at Lowell High School, as MaxPreps’ own location note says (“Cardinal Classic”); MaxPreps lists Balboa as host',
        url: mp('ca/basketball/game/balboa-san-francisco-vs-wallenberg-san-francisco/12-12-2026', '492010fb-1cf7-48d5-8e66-44f63a10ab71'),
      },
    },
    {
      dateKey: '2026-12-17',
      home: 'castlemont',
      away: 'sacred-heart-cathedral',
      sources: { maxpreps: 'eba960b2-80cd-459a-b9cb-ddfefc8d066d' },
      neutral: {
        source: 'A tournament game at San Marin High School, as MaxPreps’ own location note says (“San Marin HS Tournament”); MaxPreps lists Castlemont as host',
        url: mp('ca/basketball/game/castlemont-oakland-vs-sacred-heart-cathedral-preparatory-san-francisco/12-17-2026', 'eba960b2-80cd-459a-b9cb-ddfefc8d066d'),
      },
    },
    {
      dateKey: '2026-12-17',
      home: 'aptos',
      away: 'san-luis-obispo',
      sources: { maxpreps: '3dc00de0-90b7-492a-a21e-f4996aae7595' },
      neutral: {
        source: 'A tournament game at Carmel High School, as MaxPreps’ own location note says (“Carmel High School”); MaxPreps lists Aptos as host',
        url: mp('ca/basketball/game/aptos-vs-san-luis-obispo/12-17-2026', '3dc00de0-90b7-492a-a21e-f4996aae7595'),
      },
    },
    {
      dateKey: '2026-12-17',
      home: 'st-helena',
      away: 'kipp-sf',
      sources: { maxpreps: 'd3b56841-e3a0-4879-8802-ee66f93f3508' },
      neutral: {
        source: 'A game of the St. Vincent’s tournament, as MaxPreps’ own location note says (“St Vincent Tournament”); MaxPreps lists St. Helena as host',
        url: mp('ca/basketball/game/kipp-sf-college-prep-san-francisco-vs-st-helena/12-17-2026', 'd3b56841-e3a0-4879-8802-ee66f93f3508'),
      },
    },
    {
      dateKey: '2026-12-19',
      home: 'foothill',
      away: 'sacred-heart-cathedral',
      sources: { maxpreps: '36d60d4c-2d98-4a50-9123-711698fa620d' },
      neutral: {
        source: 'A tournament game at San Marin High School, as MaxPreps’ own location note says (“San Marin HS Tournament”); MaxPreps lists Foothill as host',
        url: mp('ca/basketball/game/foothill-pleasanton-vs-sacred-heart-cathedral-preparatory-san-francisco/12-19-2026', '36d60d4c-2d98-4a50-9123-711698fa620d'),
      },
    },
    {
      dateKey: '2026-12-19',
      home: 'point-arena',
      away: 'kipp-sf',
      sources: { maxpreps: '036f1952-3ccb-4553-92e6-78cd03d6b490' },
      neutral: {
        source: 'A game of the St. Vincent’s tournament, as MaxPreps’ own location note says (“St. Vincent’s Tourney”); MaxPreps lists Point Arena as host',
        url: mp('ca/basketball/game/kipp-sf-college-prep-san-francisco-vs-point-arena/12-19-2026', '036f1952-3ccb-4553-92e6-78cd03d6b490'),
      },
    },
    {
      dateKey: '2026-12-19',
      home: 'placer',
      away: 'gunn',
      sources: { maxpreps: '91953daa-ef0a-4c10-b817-bc001c594162' },
      neutral: {
        source: 'A Don Nelson Tournament game at Dublin High School, as MaxPreps’ own location note says (“Don Nelson Tournament @ Dublin High School”); MaxPreps lists Placer as host',
        url: mp('ca/basketball/game/gunn-palo-alto-vs-placer-auburn/12-19-2026', '91953daa-ef0a-4c10-b817-bc001c594162'),
      },
    },
    {
      dateKey: '2026-12-04',
      home: 'cindy-avitia',
      away: 'sf-christian',
      sources: { maxpreps: '2b5392d9-3dd5-4979-918c-3d6b7d53510e' },
      neutral: {
        source: 'A tournament game at KIPP Esperanza, as MaxPreps’ own location note says (“@ KIPP Esperanza”); MaxPreps lists Cindy Avitia as host',
        url: mp('ca/basketball/game/cindy-avitia-san-jose-vs-san-francisco-christian/12-4-2026', '2b5392d9-3dd5-4979-918c-3d6b7d53510e'),
      },
    },
    {
      dateKey: '2026-12-28',
      home: 'canyon-crest-academy',
      away: 'stevenson',
      sources: { maxpreps: '6d3b4c52-8a7a-4b1b-bb8b-3e319b43120d' },
      neutral: {
        source: 'A game at Cathedral City High School, as MaxPreps’ own location note says (“Cathedral City HS”); MaxPreps lists Canyon Crest Academy as host',
        url: mp('ca/basketball/game/canyon-crest-academy-san-diego-vs-stevenson-pebble-beach/12-28-2026', '6d3b4c52-8a7a-4b1b-bb8b-3e319b43120d'),
      },
    },
    {
      dateKey: '2026-12-28',
      home: 'serra',
      away: 'las-lomas',
      sources: { maxpreps: 'f9675a17-e6fe-4b5b-9563-9fbfdcbd3085' },
      neutral: {
        source: 'A tournament game at Acalanes High School, as MaxPreps’ own location note says (“Acalanes HS”); MaxPreps lists Junípero Serra as host',
        url: mp('ca/basketball/game/junipero-serra-san-mateo-vs-las-lomas-walnut-creek/12-28-2026', 'f9675a17-e6fe-4b5b-9563-9fbfdcbd3085'),
      },
    },
    {
      dateKey: '2026-12-28',
      home: 'bellarmine',
      away: 'lathrop',
      sources: { maxpreps: 'b8758cde-ec43-4bec-ba24-0ad7f748a407' },
      neutral: {
        source: 'A tournament game at San Leandro High School, as MaxPreps’ own location note says (“San Leandro High School”); MaxPreps lists Bellarmine College Prep as host',
        url: mp('ca/basketball/game/bellarmine-college-prep-san-jose-vs-lathrop/12-28-2026', 'b8758cde-ec43-4bec-ba24-0ad7f748a407'),
      },
    },
    {
      dateKey: '2026-12-28',
      home: 'hayfork',
      away: 'saratoga',
      sources: { maxpreps: 'd6d54858-229a-4155-9298-e6efdd7a3b0b' },
      neutral: {
        source: 'A game of the Fort Bragg tournament, as MaxPreps’ own location note says (“Fort Bragg Tourney”); MaxPreps lists Hayfork as host',
        url: mp('ca/basketball/game/hayfork-vs-saratoga/12-28-2026', 'd6d54858-229a-4155-9298-e6efdd7a3b0b'),
      },
    },
    {
      dateKey: '2027-01-02',
      home: 'branham',
      away: 'yerba-buena',
      sources: { maxpreps: 'ea0dde61-469f-414c-8227-8a77c9d8557f' },
      neutral: {
        source: 'A game at Santa Teresa High School, as MaxPreps’ own location note says (“Santa Teresa High School”); MaxPreps lists Branham as host',
        url: mp('ca/basketball/game/branham-san-jose-vs-yerba-buena-san-jose/1-2-2027', 'ea0dde61-469f-414c-8227-8a77c9d8557f'),
      },
    },
    {
      dateKey: '2027-01-02',
      home: 'riordan',
      away: 'bakersfield-christian',
      sources: { maxpreps: '42e16eba-32ce-49d3-bde8-272ad0da809d' },
      neutral: {
        source: 'A game at Ohlone College, as MaxPreps’ own location note says (“Ohlone College”); MaxPreps lists Archbishop Riordan as host',
        url: mp('ca/basketball/game/archbishop-riordan-san-francisco-vs-bakersfield-christian/1-2-2027', '42e16eba-32ce-49d3-bde8-272ad0da809d'),
      },
    },
    {
      dateKey: '2027-01-18',
      home: 'notre-dame-prep',
      away: 'palma',
      sources: { maxpreps: '14100fbe-6565-41e4-9c77-5ed2e7653c89' },
      neutral: {
        source: 'A tournament game at De La Salle High School (Concord), as MaxPreps’ own location note says (“De La Salle (Concord, CA) High School”); MaxPreps lists Notre Dame Prep as host',
        url: mp('inter-state/basketball/game/notre-dame-prep-scottsdale-az-vs-palma-salinas-ca/1-18-2027', '14100fbe-6565-41e4-9c77-5ed2e7653c89'),
      },
    },
    {
      dateKey: '2027-01-23',
      home: 'riordan',
      away: 'destiny-christian-academy',
      sources: { maxpreps: 'c0d337b9-6de0-41ac-bf69-0963ee98cb92' },
      neutral: {
        source: 'A game at Salesian High School (Richmond), as MaxPreps’ own location note says (“Salesian HS - Richmond”); MaxPreps lists Archbishop Riordan as host',
        url: mp('ca/basketball/game/archbishop-riordan-san-francisco-vs-destiny-christian-academy-sacramento/1-23-2027', 'c0d337b9-6de0-41ac-bf69-0963ee98cb92'),
      },
    },

    // Inferred: these rows have no note. Both schools type each a tournament game, and MaxPreps names the tournament or
    // its gym on the same teams' other games of it, on the days around.
    {
      dateKey: '2026-12-02',
      home: 'fremont',
      away: 'leland',
      sources: { maxpreps: '77e5ee62-6891-452e-8339-cc6aaf90d56b' },
      neutral: {
        source: 'A game of the Gary Brinck Invitational at Westmont High School, which MaxPreps names on Leland’s and Fremont’s other games there; MaxPreps lists Fremont as host',
        url: mp('ca/basketball/game/fremont-sunnyvale-vs-leland-san-jose/12-2-2026', '77e5ee62-6891-452e-8339-cc6aaf90d56b'),
      },
    },
    {
      dateKey: '2026-12-03',
      home: 'international',
      away: 'thomas-more',
      sources: { maxpreps: '4b30d25a-662e-4a0d-92a5-32a6f9ecebe2' },
      neutral: {
        source: 'A game of the tournament at Redwood Christian, which MaxPreps names on Thomas More’s other games there; MaxPreps lists International as host',
        url: mp('ca/basketball/game/international-san-francisco-vs-more-san-jose/12-3-2026', '4b30d25a-662e-4a0d-92a5-32a6f9ecebe2'),
      },
    },
    {
      dateKey: '2026-12-04',
      home: 'wallenberg',
      away: 'san-mateo',
      sources: { maxpreps: '8491cf86-b85c-41e9-a1b7-0500797ce4c5' },
      neutral: {
        source: 'A game of the Lick-Wilmerding tournament, which MaxPreps names on San Mateo’s and Wallenberg’s other games there; MaxPreps lists Wallenberg as host',
        url: mp('ca/basketball/game/san-mateo-vs-wallenberg-san-francisco/12-4-2026', '8491cf86-b85c-41e9-a1b7-0500797ce4c5'),
      },
    },
    {
      dateKey: '2026-12-04',
      home: 'priory',
      away: 'south-fork',
      sources: { maxpreps: '9153daa7-49e3-4b41-89a9-2f611398e7ca' },
      neutral: {
        source: 'A game of the Redwood Classic at Anderson Valley High School, which MaxPreps names on South Fork’s and Cloverdale’s games there; MaxPreps lists Priory as host',
        url: mp('ca/basketball/game/priory-portola-valley-vs-south-fork-miranda/12-4-2026', '9153daa7-49e3-4b41-89a9-2f611398e7ca'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'valley-christian',
      away: 'windsor',
      sources: { maxpreps: '0059fe01-d524-425a-b1ca-226607c129c3' },
      neutral: {
        source: 'A game of the Vontoure Classic at De La Salle High School, which MaxPreps names on Valley Christian’s other games there; MaxPreps lists Valley Christian as host',
        url: mp('ca/basketball/game/valley-christian-san-jose-vs-windsor/12-5-2026', '0059fe01-d524-425a-b1ca-226607c129c3'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'christopher',
      away: 'damonte-ranch',
      sources: { maxpreps: '1cf1a308-ab20-4a68-882d-61d0a1708485' },
      neutral: {
        source: 'A game of the West Park Classic at West Park High School, which MaxPreps names on Christopher’s other games there; MaxPreps lists Christopher as host',
        url: mp('inter-state/basketball/game/christopher-gilroy-ca-vs-damonte-ranch-reno-nv/12-5-2026', '1cf1a308-ab20-4a68-882d-61d0a1708485'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'crystal-springs',
      away: 'san-mateo',
      sources: { maxpreps: 'c2a428ba-cea3-4a00-a666-724275f65427' },
      neutral: {
        source: 'A game of the Lick-Wilmerding tournament, which MaxPreps names on San Mateo’s and Crystal Springs Uplands’ other games there; MaxPreps lists Crystal Springs Uplands as host',
        url: mp('ca/basketball/game/crystal-springs-uplands-hillsborough-vs-san-mateo/12-5-2026', 'c2a428ba-cea3-4a00-a666-724275f65427'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'pacific-collegiate',
      away: 'kirby',
      sources: { maxpreps: 'e5404253-f851-4db5-b031-a2a8e1182970' },
      neutral: {
        source: 'A game of the Pescadero tournament, which MaxPreps names on Kirby Prep’s other games there; MaxPreps lists Pacific Collegiate as host',
        url: mp('ca/basketball/game/kirby-prep-santa-cruz-vs-pacific-collegiate-santa-cruz/12-5-2026', 'e5404253-f851-4db5-b031-a2a8e1182970'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'kipp-navigate',
      away: 'cindy-avitia',
      sources: { maxpreps: '9d1b623b-29f2-4754-9f83-b534856b6d4e' },
      neutral: {
        source: 'A game of the EPA Classic at KIPP Esperanza, which MaxPreps names on both teams’ other games there; MaxPreps lists KIPP Navigate College Prep as host',
        url: mp('ca/basketball/game/cindy-avitia-san-jose-vs-kipp-navigate-college-prep-san-jose/12-5-2026', '9d1b623b-29f2-4754-9f83-b534856b6d4e'),
      },
    },
    {
      dateKey: '2026-12-05',
      home: 'st-ignatius',
      away: 'san-ramon-valley',
      sources: { maxpreps: '7988d34f-506e-42f0-a52f-683223f02b74' },
      neutral: {
        source: 'A game of the Crusader Classic at Archbishop Riordan, which MaxPreps names on San Ramon Valley’s other games there; MaxPreps lists St. Ignatius as host',
        url: mp('ca/basketball/game/san-ramon-valley-the-wolves-danville-vs-st-ignatius-college-preparatory-san-francisco/12-5-2026', '7988d34f-506e-42f0-a52f-683223f02b74'),
      },
    },
    {
      dateKey: '2026-12-10',
      home: 'livermore',
      away: 'santa-clara',
      sources: { maxpreps: '93761896-c59d-4d0a-95b7-3938225371ff' },
      neutral: {
        source: 'A game of the Rob Vares Tournament at Washington High School (Fremont), which MaxPreps names on Santa Clara’s other games there; MaxPreps lists Livermore as host',
        url: mp('ca/basketball/game/livermore-vs-santa-clara/12-10-2026', '93761896-c59d-4d0a-95b7-3938225371ff'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'james-logan',
      away: 'gunn',
      sources: { maxpreps: 'bddb57f9-3def-4e80-9386-49d17f302431' },
      neutral: {
        source: 'A game of the tournament at Saint Francis, which MaxPreps names on Gunn’s other games there; MaxPreps lists James Logan as host',
        url: mp('ca/basketball/game/gunn-palo-alto-vs-james-logan-union-city/12-11-2026', 'bddb57f9-3def-4e80-9386-49d17f302431'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'san-jose',
      away: 'santa-clara',
      sources: { maxpreps: '59f9e33d-6513-40b6-ba7e-0283ebf63a37' },
      neutral: {
        source: 'A game of the Rob Vares Tournament at Washington High School (Fremont), which MaxPreps names on Santa Clara’s and San Jose’s other games there; MaxPreps lists San Jose as host',
        url: mp('ca/basketball/game/san-jose-vs-santa-clara/12-11-2026', '59f9e33d-6513-40b6-ba7e-0283ebf63a37'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'marina-mariners',
      away: 'arroyo-grande',
      sources: { maxpreps: '6e8fab9f-70c6-4219-90ba-66d670278d0b' },
      neutral: {
        source: 'A game of the tournament at Palma, which MaxPreps names on Marina’s other games there; MaxPreps lists Marina as host',
        url: mp('ca/basketball/game/arroyo-grande-vs-marina/12-11-2026', '6e8fab9f-70c6-4219-90ba-66d670278d0b'),
      },
    },
    {
      dateKey: '2026-12-11',
      home: 'santa-teresa',
      away: 'leland',
      sources: { maxpreps: '873979a1-0555-490f-bb04-c5621e8b809e' },
      neutral: {
        source: 'A game of the Los Gatos Wildcat Shootout at Los Gatos High School, which MaxPreps names on both teams’ other games there; MaxPreps lists Santa Teresa as host',
        url: mp('ca/basketball/game/leland-san-jose-vs-santa-teresa-san-jose/12-11-2026', '873979a1-0555-490f-bb04-c5621e8b809e'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'oak-grove',
      away: 'newark-memorial',
      sources: { maxpreps: '17abd508-5c4f-44c0-937d-46b912d8743e' },
      neutral: {
        source: 'A game of the Rob Vares Tournament at Washington High School (Fremont), which MaxPreps names on Oak Grove’s other games there; MaxPreps lists Oak Grove as host',
        url: mp('ca/basketball/game/newark-memorial-vs-oak-grove-san-jose/12-12-2026', '17abd508-5c4f-44c0-937d-46b912d8743e'),
      },
    },
    {
      dateKey: '2026-12-12',
      home: 'salinas',
      away: 'clovis-east',
      sources: { maxpreps: 'e8fcbd43-820d-4cfc-8530-c07b4c920a26' },
      neutral: {
        source: 'A game of the tournament at San Luis Obispo High School, which MaxPreps names on Clovis East’s other games there; MaxPreps lists Salinas as host',
        url: mp('ca/basketball/game/clovis-east-vs-salinas/12-12-2026', 'e8fcbd43-820d-4cfc-8530-c07b4c920a26'),
      },
    },
    {
      dateKey: '2026-12-17',
      home: 'castro-valley',
      away: 'gunn',
      sources: { maxpreps: 'cc460c01-30c7-433e-9062-94ab095333e1' },
      neutral: {
        source: 'A game of the Don Nelson Tournament at Dublin High School, which MaxPreps names on Gunn’s other games there; MaxPreps lists Castro Valley as host',
        url: mp('ca/basketball/game/castro-valley-vs-gunn-palo-alto/12-17-2026', 'cc460c01-30c7-433e-9062-94ab095333e1'),
      },
    },
    {
      dateKey: '2026-12-18',
      home: 'technology',
      away: 'kipp-sf',
      sources: { maxpreps: 'cc7418a0-e170-4343-b73e-472b78003561' },
      neutral: {
        source: 'A game of the St. Vincent’s tournament, which MaxPreps names on KIPP SF College Prep’s other games there; MaxPreps lists Technology as host',
        url: mp('ca/basketball/game/kipp-sf-college-prep-san-francisco-vs-technology-rohnert-park/12-18-2026', 'cc7418a0-e170-4343-b73e-472b78003561'),
      },
    },
    {
      dateKey: '2026-12-18',
      home: 'aptos',
      away: 'everett-alvarez',
      sources: { maxpreps: 'bea06db1-5fea-49cb-9afa-63d2dce79c73' },
      neutral: {
        source: 'A game of the Carmel Invitational at Carmel High School, which MaxPreps names on Aptos’ and Everett Alvarez’s other games there; MaxPreps lists Aptos as host',
        url: mp('ca/basketball/game/aptos-vs-everett-alvarez-salinas/12-18-2026', 'bea06db1-5fea-49cb-9afa-63d2dce79c73'),
      },
    },
    {
      dateKey: '2026-12-18',
      home: 'hayward',
      away: 'gunn',
      sources: { maxpreps: '9b1c4052-2ff5-469f-911d-67b356c11064' },
      neutral: {
        source: 'A game of the Don Nelson Tournament at Dublin High School, which MaxPreps names on Gunn’s other games there; MaxPreps lists Hayward as host',
        url: mp('ca/basketball/game/gunn-palo-alto-vs-hayward/12-18-2026', '9b1c4052-2ff5-469f-911d-67b356c11064'),
      },
    },
    {
      dateKey: '2026-12-19',
      home: 'aptos',
      away: 'monterey',
      sources: { maxpreps: '70f2f981-0cd2-41dc-af3f-f7cbe1f95987' },
      neutral: {
        source: 'A game of the Carmel Invitational at Carmel High School, which MaxPreps names on Aptos’ and Monterey’s other games there; MaxPreps lists Aptos as host',
        url: mp('ca/basketball/game/aptos-vs-monterey/12-19-2026', '70f2f981-0cd2-41dc-af3f-f7cbe1f95987'),
      },
    },
  ],
  rejected: {
    // The CCS calendar (src/catalog/sports/basketball.ts): scrimmages from Nov 16, sportsmanship games from Nov 19,
    // contests from Nov 23.
    '509d0eeb-c532-415b-9e40-140e72a224c1': 'El Camino at Woodside, Nov 18: a scrimmage (MaxPreps’ own note on the row says so), not a game',
    'ed0d0a77-5a73-459d-bc42-5623eb2781d1': 'Los Altos at Woodside, Nov 16, with no score: the CCS calendar allows only scrimmages before Nov 19',
    '0a84edba-5bc4-43bb-a330-df45f945f00b': 'Los Altos at Gunn, Nov 17, with no score: the CCS calendar allows only scrimmages before Nov 19',
    // The AAA's schedule as of Dec 22, 2026. Lincoln's own copy of the Jan 29 row (eadec33e) is deleted on MaxPreps.
    '9b16c1f0-4d4e-44f4-8876-df3b173737eb': 'Lincoln at Mission, Jan 29: the AAA’s schedule has Wallenberg at Mission at that hour (72e71112) and Lincoln and Mission only on Jan 8 and Feb 12',
    '93b2526f-0c39-42fe-bc64-b7d31cf7d171': 'June Jordan’s Jan 7 game with Burton: the AAA’s schedule marks every June Jordan game after its two forfeits as off',
    'f83713ae-95e0-481b-883f-240edbd3406a': 'June Jordan’s Jan 13 game at Sterne: the AAA’s schedule marks every June Jordan game after its two forfeits as off',
    '1c63347a-9ab2-47b4-9658-082b768a1354': 'June Jordan’s Feb 2 game at Burton: the AAA’s schedule marks every June Jordan game after its two forfeits as off',
    '33bd1e7c-8f9d-4262-b302-e7cd034403b8': 'June Jordan’s Feb 8 game with Sterne: the AAA’s schedule marks every June Jordan game after its two forfeits as off',
  },
  standIns: {
    'c9979302-9b5f-40c0-afd7-e61bde6c56f0': 'Varsity Opponent at Silicon Valley International with no date: an empty slot, which MaxPreps stores as Jan 1, 1900',
    // The game's listing is above.
    '48be38b3-81d2-48b4-876c-6dbf95538a47': 'Jefferson v “Non Varsity Opponent”, Feb 5 at a place to be announced: the PAL’s schedule has South San Francisco v Jefferson that night',
  },
};
