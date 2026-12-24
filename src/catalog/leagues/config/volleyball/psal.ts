/**
 * The Private School Athletic League (CCS), girls volleyball 2026 (src/catalog/leagues/leagues.ts,
 * `SCVAL_SPORT=volleyball`). Its teams are src/catalog/teams/registry/volleyball/psal.ts.
 *
 * Sources, all read 2026-12-13:
 *  - The PSAL Constitution ("Adopted 8-18-2016", footer "9/2025"; a Google Doc linked from the league's site,
 *    sites.google.com/almaheights.org/psal, Governance; CONSTITUTION below): co-champions (§401.c), the tiebreakers for
 *    PSAL or CCS advancement (§406) and the volleyball article (Article 18: a varsity match is three games out of five,
 *    §1802.b), which gives no CCS berth count.
 *  - "PSAL Girls Volleyball 2026" (a Google Sheet linked from the same page, "as of 1/22/2026"): four divisions of six,
 *    each a double round robin of ten matches a team, Tue Sep 22 to Thu Oct 22, 2026 (the Coastal from Tue Sep 15),
 *    then "PSAL TOURNAMENT - 10/26-28/2026". The sheet is not bundled: a league match is a match between two members
 *    of one division inside its league play (`classification: 'membership'`).
 *  - "PSAL VB Playoffs Guide- 2026" (a Google Doc linked from the Board of Managers' 9/24/26 agenda; GUIDE below): the
 *    Bay's first two places are the league's first two CCS automatic qualifiers; the North, Coastal and South champions
 *    and the Coastal's second-place team play a first round on Mon Oct 26, and its two winners join the Bay's 3rd to
 *    6th in the PSAL tournament on Wed Oct 28, whose two winners "earn AQ". It seeds partly on CCS points, which this
 *    site does not compute, so no pairing is drawn.
 *  - The CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026"): the same four divisions.
 *  - MaxPreps' four "Private School - <division>" girls volleyball leagues (team-context and standings, read
 *    2026-12-13): the league's alignment. Its South and Coastal tables each count one match more than the schedule
 *    (North Valley Baptist and Pescadero show eleven), so their records can differ from ours.
 *
 * The league published no 2026 standings or champions.
 */

import type { LeagueConfig } from '../shape';

const PSAL_SITE = 'https://sites.google.com/almaheights.org/psal';
const PSAL_GOVERNANCE = 'https://sites.google.com/almaheights.org/psal/governance';
const PSAL_VOLLEYBALL_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1Aj0XoDtvdaFbhIA-GSj1_7b8qYGv8sotUdLKZkbHUHc/edit';
const PSAL_CONSTITUTION = 'https://docs.google.com/document/d/1MIpTtsVq3pCI8JnFN3hhHrTyVpNEhE3irPqsdII64SM/edit';
const PSAL_VOLLEYBALL_PLAYOFFS = 'https://docs.google.com/document/d/1N5-_OuRBJoSRFBp-H7An7uXT0KDWOxN_jUStMLxMkMU/edit';
const CONSTITUTION = 'PSAL Constitution';
const GUIDE = 'PSAL VB Playoffs Guide 2026';
const note = (division: string, dates: string) =>
  `The PSAL keeps its ${division} girls volleyball schedule in a Google Sheet, so this site does not copy it. A league match here is a match between two ${division} teams ${dates}, the dates of the schedule’s double round robin, or one of its matches the schools moved outside them; the PSAL tournament that follows is not league play.`;
const ONE_MORE = (team: string) =>
  `MaxPreps’ table counts one match more than the PSAL’s schedule (${team} shows eleven league matches of ten), so its league records here can differ from ours. This table is computed from the PSAL’s own 2026 schedule.`;

export const PSAL_VOLLEYBALL_LEAGUE: LeagueConfig = {
  id: 'psal', sectionId: 'ccs',
  name: 'Private School Athletic League', shortName: 'PSAL',
  cities: 'San Francisco, the Peninsula, the South Bay and the coast from Pacifica to Pescadero',
  alignmentSource: 'its official schedule',
  officialUrl: PSAL_SITE,
  links: [
    { label: 'PSAL governance and schedules', href: PSAL_GOVERNANCE },
    { label: 'PSAL girls volleyball schedule (Google Sheet)', href: PSAL_VOLLEYBALL_SCHEDULE },
    { label: 'PSAL volleyball playoffs guide (Google Doc)', href: PSAL_VOLLEYBALL_PLAYOFFS },
    { label: 'PSAL Constitution (Google Doc)', href: PSAL_CONSTITUTION },
  ],
  // si.com is not read for volleyball: no league slugs, no backfill.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote: null,
  divisions: [
    {
      // `psal-` ids: the PAL has a Bay.
      id: 'psal-bay', leagueId: 'psal', label: 'Bay', searchAliases: ['PSAL Bay', 'Private School Bay'],
      maxprepsLeagueId: '0f429cdc-f301-44f5-a62a-2f547c69810d',
      maxprepsName: 'Private School - Bay', maxprepsSlug: 'private-school--bay',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2026-09-22', last: '2026-10-22' },
      official: { mode: 'none', scheduleUrl: PSAL_VOLLEYBALL_SCHEDULE, note: note('Bay', 'from September 22 to October 22, 2026') },
      maxprepsTeamCount: 6, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: null,
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 2, label: 'Automatic-berth line' },
    },
    {
      id: 'psal-coastal', leagueId: 'psal', label: 'Coastal', searchAliases: ['PSAL Coastal', 'PSAL Coast', 'Private School Coastal'],
      maxprepsLeagueId: '8c07835b-a940-4d8d-a497-baa55aba1d28',
      maxprepsName: 'Private School - Coastal', maxprepsSlug: 'private-school--coastal',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2026-09-15', last: '2026-10-22' },
      official: { mode: 'none', scheduleUrl: PSAL_VOLLEYBALL_SCHEDULE, note: note('Coastal', 'from September 15 to October 22, 2026') },
      maxprepsTeamCount: 6, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only',
      knownCause: ONE_MORE('Pescadero'),
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'PSAL tournament line' },
      ladderLine: { after: 2, label: 'PSAL tournament line' },
    },
    {
      id: 'psal-north', leagueId: 'psal', label: 'North', searchAliases: ['PSAL North', 'Private School North'],
      maxprepsLeagueId: 'ce039598-3175-483e-aed4-ec6f233bd646',
      maxprepsName: 'Private School - North', maxprepsSlug: 'private-school--north',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2026-09-22', last: '2026-10-22' },
      official: { mode: 'none', scheduleUrl: PSAL_VOLLEYBALL_SCHEDULE, note: note('North', 'from September 22 to October 22, 2026') },
      maxprepsTeamCount: 6, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: null,
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'PSAL tournament line' },
      ladderLine: { after: 1, label: 'PSAL tournament line' },
    },
    {
      id: 'psal-south', leagueId: 'psal', label: 'South', searchAliases: ['PSAL South', 'Private School South'],
      maxprepsLeagueId: 'a93f2ade-0bae-4a1a-895b-44c59701177f',
      maxprepsName: 'Private School - South', maxprepsSlug: 'private-school--south',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2026-09-22', last: '2026-10-22' },
      official: { mode: 'none', scheduleUrl: PSAL_VOLLEYBALL_SCHEDULE, note: note('South', 'from September 22 to October 22, 2026') },
      maxprepsTeamCount: 6, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only',
      knownCause: ONE_MORE('North Valley Baptist'),
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'PSAL tournament line' },
      ladderLine: { after: 1, label: 'PSAL tournament line' },
    },
  ],
  rules: {
    // Champions are "determined based upon PSAL round-robin play" (§401.a): a win is one and nothing else counts,
    // ordered on the share of league matches won.
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'division',
    // A match between two members of one division inside its league play counts; members also meet in tournaments,
    // which MaxPreps types 2 (tournament). The PSAL tournament opens on Mon Oct 26 ("No league games are allowed after
    // October 23", the league's 2026-27 calendar).
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2026-10-23',
    // Matches of the schedule played outside their division's days. MaxPreps types each a league match on both sides
    // and has no other row of that leg; with them every Bay, Coastal and South team has its ten.
    leagueGameOverrides: [
      'd44930fd-769f-47ff-b614-a4f2ef05040c', // Bay: Design Tech at Thomas More, on the schedule Oct 1, played Oct 23
      'a593c52c-a923-4746-9bdb-7ff79d8b60a9', // Coastal: KIPP San Jose at Kehillah, on the schedule Sep 15, played Sep 14
      '9706520d-bda3-4a65-85f4-f4d1da3e7e9d', // South: ACE Charter at Cristo Rey San Jose, on the schedule Sep 22, played Sep 21
      'df4f3c9f-9ab4-44ab-9b7d-84820ee13ced', // South: Latino College Prep at North Valley Baptist, on the schedule Oct 20, played Sep 10
      '1a6ac890-69d5-4907-8b30-fde6d970c7c0', // South: Summit Tahoma at Latino College Prep, on the schedule Oct 6, played Sep 15
    ],
    matcher: 'two-phase',
    // §406: head-to-head, then a play-in game if time permits, the second-round record, head-to-head against the
    // next-highest finisher, the second-round winner and a drawing. Only the first is computed.
    tiebreaks: { default: ['head-to-head', 'coin-flip'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: `${CONSTITUTION} §401(a) (champions are determined by PSAL round-robin play)`,
      pointsShort: 'PSAL Constitution §401(a)',
      order: `${CONSTITUTION} §401(a) and §403 (the round robin’s results, recorded by the league matrix)`,
      doubleRoundRobin: 'PSAL girls volleyball schedule 2026 (double round robin: 10 league matches each in all four divisions)',
      overtime: `${CONSTITUTION} §1802(b) (“A varsity match shall consist of a team winning 3 out of 5 games”, so no match ends level)`,
      coChampions: `${CONSTITUTION} §401(c) (a tie for first place means co-champions; a play-in, if time permits, decides the higher seed)`,
      stages: {
        'head-to-head': `${CONSTITUTION} §406(a) (head-to-head competition)`,
        'coin-flip': `${CONSTITUTION} §406(b-f) (a play-in game if time permits, then the second-round record, head-to-head against the next-highest finisher, the second-round winner and a drawing — we compute none of these, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— PSAL Constitution §406 settles it by a play-in match or the later steps, ending in a drawing',
  },
  postseason: {
    kind: 'ccs-ladder', autoBerths: 4,
    citation: `${GUIDE} (the Bay’s first and second places are automatic qualifiers; the North, Coastal and South champions and the Coastal’s second-place team play a first round on Oct 26, whose winners meet the Bay’s 3rd to 6th in the PSAL tournament on Oct 28, and its two winners earn the other two) and ${CONSTITUTION} §406 (ties are broken “for PSAL or CCS advancement”)`,
    ladder: [
      { divisions: ['psal-bay'], places: [1, 2], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Places 1-2 — automatic CCS qualifier' },
      { divisions: ['psal-bay'], places: [3, 99], status: 'play-in', label: 'PSAL tournament',
        phrase: 'the PSAL tournament for the league’s other two berths', badge: 'Tournament',
        legend: '3rd to 6th — the PSAL tournament (October 28) decides the league’s 3rd and 4th CCS berths' },
      { divisions: ['psal-coastal'], places: [1, 2], status: 'play-in', label: 'PSAL tournament',
        phrase: 'the PSAL tournament for the league’s other two berths', badge: 'Tournament',
        legend: 'Places 1-2 — the PSAL tournament’s first round (October 26), then its final day (October 28), for the league’s 3rd and 4th CCS berths' },
      { divisions: ['psal-north', 'psal-south'], places: [1, 1], status: 'play-in', label: 'PSAL tournament',
        phrase: 'the PSAL tournament for the league’s other two berths', badge: 'Tournament',
        legend: 'Division champion — the PSAL tournament’s first round (October 26), then its final day (October 28), for the league’s 3rd and 4th CCS berths' },
      { divisions: ['psal-coastal'], places: [3, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '3rd or lower — not in the PSAL tournament (at-large is the CCS committee’s call)' },
      { divisions: ['psal-north', 'psal-south'], places: [2, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '2nd or lower — not in the PSAL tournament (at-large is the CCS committee’s call)' },
    ],
    pairings: [],
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2026-11-07' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-22', label: 'Last PSAL league matches' },
    { id: 'ccs-seeding', date: '2026-10-29', label: 'CCS seeding meeting' },
  ],
  officialChanges: null,
};
