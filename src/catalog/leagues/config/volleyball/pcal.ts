/**
 * The Pacific Coast Athletic League (CCS), girls volleyball 2026 (src/catalog/leagues/leagues.ts,
 * `SCVAL_SPORT=volleyball`). Its teams are src/catalog/teams/registry/volleyball/pcal.ts.
 *
 * Sources, all read 2026-12-13:
 *  - PCAL Sports Rules – Girls Volleyball, "As Amended by PCAL Board of Managers Sept 2026" (RULES below), linked from
 *    pcalathletics.org/governance/: four divisions (§1.4), a double round robin (§1.5.1), National Federation rules
 *    (§1.6.1), no league tournament (§1.7), co- and tri-champions (§1.8) and the seven CCS automatic qualifiers (§1.9).
 *  - The PCAL By-Laws, "As Revised thru May 21, 2025" (BYLAWS below), Article 23.3: the tiebreakers for a CCS berth.
 *  - The four 2026 schedules linked from pcalathletics.org/girls-volleyball/ (one PDF a division: Gabilan and Mission
 *    "BOM APPROVED", Cypress "FINAL.Rev 1", Santa Lucia "FINAL. Revised. Chartwell Drop", Aug 14, 2026): every division
 *    a double round robin. Gabilan, Mission and Cypress (eight teams each) play Tue Sep 15 to Wed Oct 28, fourteen
 *    matches a team; Santa Lucia (seven, with byes) Thu Sep 3 to Tue Oct 27, twelve. Each sheet gives the CCS's last
 *    league day (Wed Oct 28) and seeding meeting (Thu Oct 29). The PDFs are not bundled: a league match is a match
 *    between two members of one division inside its league play (`classification: 'membership'`).
 *  - The CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026"): the same alignment, with
 *    Chartwell still in Santa Lucia; the league's revised schedule drops it, so it is not a member here.
 *  - MaxPreps' four "Pacific Coast - <division>" girls volleyball leagues (team-context and standings, read
 *    2026-12-13): the league's alignment, less Everett Alvarez and Greenfield (Cypress), which MaxPreps puts in no
 *    league. Its records are short of the schedules in every division.
 *
 * The league published no 2026 standings or champions (pcalathletics.org's newest champions page is 2024-25's).
 */

import type { LeagueConfig } from '../shape';

const PCAL_SITE = 'https://pcalathletics.org/';
const PCAL_GIRLS_VOLLEYBALL = 'https://pcalathletics.org/girls-volleyball/';
const PDF = 'https://pcalathletics.org/wp-content/pdf/';
const GABILAN_SCHEDULE = `${PDF}Girls-Volleyball.PCAL-Gabilan.2026.Final_.pdf`;
const MISSION_SCHEDULE = `${PDF}Girls-Volleyball.PCAL-Mission.2026.Final_.pdf`;
const CYPRESS_SCHEDULE = `${PDF}Girls-Volleyball.PCAL-Cypress.2026.Final-Rev-1.pdf`;
const SANTA_LUCIA_SCHEDULE = `${PDF}Girls-Volleyball.PCAL-Santa-Lucia.2026.Rev-2Chartwell-Drop.pdf`;
const PCAL_VOLLEYBALL_RULES = `${PDF}Sports-Rules-Girls-Volleyball-Final-Rev-Sep-2026.pdf`;
const PCAL_BYLAWS = `${PDF}PCAL-By-Laws.Final_.Rev-May-2025-2.pdf`;
const RULES = 'PCAL Sports Rules – Girls Volleyball (Sept 2026)';
const BYLAWS = 'PCAL By-Laws (rev. May 2025)';
const note = (division: string, dates: string) =>
  `The PCAL publishes its ${division} girls volleyball schedule as a PDF on pcalathletics.org, and this site does not copy it. A league match here is a match between two ${division} teams ${dates}, the dates of the schedule’s double round robin, or one of its matches the schools moved outside them.`;
const COMPUTED = 'This table is computed from the PCAL’s own 2026 schedule.';
const SHORT = `MaxPreps’ table is missing league matches the PCAL’s schedule has, so its records here can be short of ours. ${COMPUTED}`;

export const PCAL_VOLLEYBALL_LEAGUE: LeagueConfig = {
  id: 'pcal', sectionId: 'ccs',
  name: 'Pacific Coast Athletic League', shortName: 'PCAL',
  cities: 'Monterey County, San Benito County, south Santa Cruz County and Morgan Hill',
  alignmentSource: 'its official schedules',
  officialUrl: PCAL_SITE,
  links: [
    { label: 'PCAL girls volleyball schedules', href: PCAL_GIRLS_VOLLEYBALL },
    { label: 'PCAL Sports Rules – Girls Volleyball (PDF)', href: PCAL_VOLLEYBALL_RULES },
    { label: 'PCAL By-Laws (PDF)', href: PCAL_BYLAWS },
  ],
  // si.com is not read for volleyball: no league slugs, no backfill.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote: null,
  divisions: [
    {
      id: 'gabilan', leagueId: 'pcal', label: 'Gabilan', searchAliases: ['PCAL Gabilan', 'Pacific Coast Gabilan'],
      maxprepsLeagueId: 'b3b6e766-4727-4da8-bb66-41583fa80fd2',
      // MaxPreps' names, spacing and all (scripts/season/discover-season.ts compares them exactly).
      maxprepsName: 'Pacific Coast  - Gabilan', maxprepsSlug: 'pacific-coast--gabilan',
      expectedTeams: 8, gamesPerTeam: 14,
      leaguePlay: { first: '2026-09-15', last: '2026-10-28' },
      official: { mode: 'none', scheduleUrl: GABILAN_SCHEDULE, note: note('Gabilan', 'from September 15 to October 28, 2026') },
      maxprepsTeamCount: 8, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: SHORT,
      home: { miniRows: 4, lineAfter: 3, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 3, label: 'Automatic-berth line' },
    },
    {
      id: 'mission', leagueId: 'pcal', label: 'Mission', searchAliases: ['PCAL Mission', 'Pacific Coast Mission'],
      maxprepsLeagueId: 'c129171d-494a-418b-a324-32a2dda4bfcd',
      maxprepsName: 'Pacific Coast - Mission ', maxprepsSlug: 'pacific-coast--mission',
      expectedTeams: 8, gamesPerTeam: 14,
      leaguePlay: { first: '2026-09-15', last: '2026-10-28' },
      official: { mode: 'none', scheduleUrl: MISSION_SCHEDULE, note: note('Mission', 'from September 15 to October 28, 2026') },
      maxprepsTeamCount: 8, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: SHORT,
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 2, label: 'Automatic-berth line' },
    },
    {
      id: 'cypress', leagueId: 'pcal', label: 'Cypress', searchAliases: ['PCAL Cypress', 'Pacific Coast Cypress'],
      maxprepsLeagueId: '41b35a82-65de-47ca-bb6a-f8c608d2c996',
      maxprepsName: 'Pacific Coast  - Cypress', maxprepsSlug: 'pacific-coast--cypress',
      expectedTeams: 8, gamesPerTeam: 14,
      leaguePlay: { first: '2026-09-15', last: '2026-10-28' },
      official: { mode: 'none', scheduleUrl: CYPRESS_SCHEDULE, note: note('Cypress', 'from September 15 to October 28, 2026') },
      // Read 2026-12-13: MaxPreps puts Everett Alvarez and Greenfield in no league.
      maxprepsTeamCount: 6, maxprepsMissing: ['everett-alvarez', 'greenfield'], maxprepsExtraRows: {},
      reportedTrust: 'records-only',
      knownCause: `MaxPreps puts Everett Alvarez and Greenfield in no league, so its Cypress table has six teams and leaves their matches out of the others’ league records; most of its other records are short of the schedule too. ${COMPUTED}`,
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 1, label: 'Automatic-berth line' },
    },
    {
      id: 'santa-lucia', leagueId: 'pcal', label: 'Santa Lucia', searchAliases: ['PCAL Santa Lucia', 'Pacific Coast Santa Lucia'],
      maxprepsLeagueId: '0a8cc3f3-7c52-4cb4-81b3-48017c36e78e',
      maxprepsName: 'Pacific Coast - Santa Lucia', maxprepsSlug: 'pacific-coast--santa-lucia',
      expectedTeams: 7, gamesPerTeam: 12,
      leaguePlay: { first: '2026-09-03', last: '2026-10-27' },
      official: { mode: 'none', scheduleUrl: SANTA_LUCIA_SCHEDULE, note: note('Santa Lucia', 'from September 3 to October 27, 2026') },
      maxprepsTeamCount: 7, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: SHORT,
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 1, label: 'Automatic-berth line' },
    },
  ],
  rules: {
    // "Each of the four Divisions shall have a league champion, determined by the league round robin results" (§1.8):
    // a win is one and nothing else counts, ordered on the share of league matches won.
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'division',
    // A match between two members of one division inside its league play counts; members also meet in tournaments,
    // which MaxPreps types 2 (tournament). The league holds no tournament (§1.7).
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2026-10-29',
    // Matches of the schedules played before their division's first day. MaxPreps types each a league match on both
    // sides and has no other row of that leg.
    leagueGameOverrides: [
      '74b13238-caaf-49b1-8847-c5aac0495120', // Gabilan: Pacific Grove at Monte Vista Christian, on the schedule Oct 20, played Sep 9
      '5ae88f3d-06dc-456b-9baa-315fec5fa3a9', // Santa Lucia: Monterey Bay Academy at Trinity Christian, on the schedule Sep 3, listed Sep 1
    ],
    // Santa Lucia: a third match of a pair whose two on the schedule are both on MaxPreps, on a day the schedule gives
    // the two schools a bye. MaxPreps types each a league match.
    nonLeagueGames: {
      '448eebe3-9a43-45ed-a868-a15af3f1f21c': 'The PCAL’s schedule has Ceiba and Trinity Christian on September 28 and October 27 and gives both a bye on September 18, so this match counts in no table.',
      '6c7c879a-282a-4778-834f-16f5e3de00e4': 'The PCAL’s schedule has Anzar and Trinity Christian on September 22 and October 19 and gives both a bye on October 6, so this match counts in no table.',
    },
    matcher: 'two-phase',
    // BYLAWS §23.3 (RULES §1.9 sends every tie for a berth there), as in the winter builds: head-to-head, then the
    // record against the teams placed above and below; CCS points and the coin flip or blind draw are not computed.
    tiebreaks: { default: ['head-to-head', 'record-vs-placed', 'ccs-points'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: `${RULES} §1.8 (each division’s league champion is “determined by the league round robin results”)`,
      pointsShort: 'PCAL volleyball rules §1.8',
      order: `${RULES} §1.8-1.9 and ${BYLAWS} §23.2 (the final division standings of the double round robin)`,
      doubleRoundRobin: `${RULES} §1.5.1 and the 2026 schedules (double round robin: 14 league matches each in the Gabilan, Mission and Cypress, 12 in the Santa Lucia)`,
      overtime: `${RULES} §1.6.1 (National Federation rules: a varsity match is the best of five sets, so no match ends level)`,
      coChampions: `${RULES} §1.8 and ${BYLAWS} §22.3 (two teams level for first are co-champions, three are tri-champions)`,
      stages: {
        'head-to-head': `${BYLAWS} §23.3.1(a), §23.3.2(a-b) and §23.3.3(a) (head-to-head in league contests; three level: three-way, then two-way)`,
        'record-vs-placed': `${BYLAWS} §23.3.3(b-c) and §23.3.1(b) (the record against each team placed above, from the champion down, then against each team placed below, in order of finish)`,
        'ccs-points': `${BYLAWS} §23.3 (CCS points where a sport seeds on them, then a coin flip or blind draw by the Commissioner — we compute neither, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions (tri-champions when three are level)',
    unresolvedSuffix: '— PCAL By-Laws §23.3 end in CCS points, then a coin flip or blind draw by the Commissioner',
  },
  postseason: {
    kind: 'ccs-ladder', autoBerths: 7,
    citation: `${RULES} §1.9 (“PCAL has been allotted seven automatic qualifiers to the CCS playoffs for Girls Volleyball”: the Gabilan’s top three, the Mission’s top two, and the Cypress’s and the Santa Lucia’s top finishers)`,
    ladder: [
      { divisions: ['gabilan'], places: [1, 3], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Places 1-3 — automatic CCS qualifier' },
      { divisions: ['gabilan'], places: [4, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '4th or lower — no automatic berth (at-large is the CCS committee’s call)' },
      { divisions: ['mission'], places: [1, 2], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Places 1-2 — automatic CCS qualifier' },
      { divisions: ['mission'], places: [3, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '3rd or lower — no automatic berth (at-large is the CCS committee’s call)' },
      { divisions: ['cypress', 'santa-lucia'], places: [1, 1], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Division champion — automatic CCS qualifier' },
      { divisions: ['cypress', 'santa-lucia'], places: [2, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '2nd or lower — no automatic berth (at-large is the CCS committee’s call)' },
    ],
    pairings: [],
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2026-11-07' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-28', label: 'Last PCAL league matches' },
    { id: 'ccs-seeding', date: '2026-10-29', label: 'CCS seeding meeting' },
  ],
  officialChanges: null,
};
