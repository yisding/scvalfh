/**
 * The Peninsula Athletic League (CCS), girls volleyball 2026 (lib/leagues.ts, `SCVAL_SPORT=volleyball`). Its teams are
 * lib/registry/volleyball/pal.ts. Added with the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents at the
 * owner's request (2026-12-13).
 *
 * Sources, all read 2026-12-13:
 *  - The CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026", CCS_ALIGNMENT), girls
 *    volleyball: the Bay (Aragon, Burlingame, Capuchino, Carlmont, Half Moon Bay, Hillsdale, Menlo-Atherton,
 *    Sequoia) and the Ocean (El Camino, Jefferson, Mills, San Mateo, South San Francisco, Terra Nova, Westmoor,
 *    Woodside). MaxPreps' "Peninsula - Bay" and "Peninsula - Ocean" tables list the same sixteen.
 *  - The PAL Constitution (a PDF linked from pal.smcoe.org/about; PAL_CONSTITUTION): Article XI (teams tied for first
 *    are co-champions unless a sport's bylaws say otherwise) and Article XIII (automatic qualifiers enter before any
 *    league mate seeking an at-large berth).
 *  - The PAL Basketball Bylaws §10.3 and the PAL Soccer Bylaws §8.1, which both send "Bay #1, Bay #2, Bay #3 and
 *    Ocean #1" to the CCS (lib/league-config/basketball/pal.ts and soccer/pal.ts cite them).
 *  - MaxPreps' match lists for the sixteen teams: each division a double round robin, fourteen matches a team on
 *    Tuesdays and Thursdays from Thu Sep 10 to Tue Oct 27, 2026. A league match is a match between two members of one
 *    division inside those dates (`classification: 'membership'`); the divisions' Saturday tournament meetings are
 *    MaxPreps tournament contests and are left out.
 *
 * Not read: pal.smcoe.org answers scripts with 403, and its girls volleyball schedule and Volleyball Bylaws (Google
 * Drive files it links) are indexed nowhere else, so neither was found. The automatic berths are therefore the PAL's
 * rule in its other sports, and no tiebreak is computed (`citations` say so).
 */

import type { LeagueConfig } from '../shape';

const PAL_SITE = 'https://pal.smcoe.org/';
const PAL_STANDINGS = 'https://pal.smcoe.org/standings';
const PAL_SCHEDULES = 'https://pal.smcoe.org/current/schedules';
const PAL_CONSTITUTION = 'https://resources.finalsite.net/images/v1752753422/smcoeorg/lmo1dpychorh7gdemce2/Constitution.pdf';
const CCS_ALIGNMENT = 'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf';
const note = (division: string) =>
  `The PAL publishes its ${division} girls volleyball schedule on its own site, which this site could not read, so it is not copied. A league match here is a match between two ${division} teams from September 10 to October 27, 2026, the dates of the division’s double round robin.`;

export const PAL_VOLLEYBALL_LEAGUE: LeagueConfig = {
  id: 'pal', sectionId: 'ccs',
  name: 'Peninsula Athletic League', shortName: 'PAL',
  cities: 'San Mateo County, from Atherton to Daly City',
  alignmentSource: 'the CCS’s league placement',
  officialUrl: PAL_SITE,
  links: [
    { label: 'PAL schedules', href: PAL_SCHEDULES },
    { label: 'PAL standings', href: PAL_STANDINGS },
    { label: 'PAL Constitution (PDF)', href: PAL_CONSTITUTION },
    { label: 'CCS League Placement and Classification by Sport 2026-27 (PDF)', href: CCS_ALIGNMENT },
  ],
  // si.com is not read for volleyball: no league slugs, no backfill.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote: null,
  divisions: [
    {
      id: 'bay', leagueId: 'pal', label: 'Bay', searchAliases: ['PAL Bay', 'Peninsula Bay'],
      maxprepsLeagueId: '782ca6cc-ab05-4899-8e56-aadf5bd70292',
      maxprepsName: 'Peninsula - Bay', maxprepsSlug: 'peninsula--bay',
      expectedTeams: 8, gamesPerTeam: 14,
      leaguePlay: { first: '2026-09-10', last: '2026-10-27' },
      official: { mode: 'none', scheduleUrl: PAL_SCHEDULES, note: note('Bay') },
      maxprepsTeamCount: 8, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'full', knownCause: null,
      home: { miniRows: 4, lineAfter: 3, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 3, label: 'Automatic-berth line' },
    },
    {
      id: 'ocean', leagueId: 'pal', label: 'Ocean', searchAliases: ['PAL Ocean', 'Peninsula Ocean'],
      maxprepsLeagueId: 'ddf5d854-e1e3-469d-a48f-19669d649079',
      maxprepsName: 'Peninsula - Ocean', maxprepsSlug: 'peninsula--ocean',
      // Fourteen matches a team are scheduled; MaxPreps lists 53 of the division's 56 (neither Terra Nova–El Camino
      // meeting, one of Woodside's two with El Camino), so three teams play fewer here.
      expectedTeams: 8, gamesPerTeam: 14,
      leaguePlay: { first: '2026-09-10', last: '2026-10-27' },
      official: { mode: 'none', scheduleUrl: PAL_SCHEDULES, note: note('Ocean') },
      maxprepsTeamCount: 8, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only',
      knownCause: 'MaxPreps lists 53 of the Ocean’s 56 league matches: neither Terra Nova–El Camino meeting and one of Woodside’s two with El Camino are on it, so those three teams’ records are short here and there.',
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 1, label: 'Automatic-berth line' },
    },
  ],
  rules: {
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'league',
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2026-10-28', leagueGameOverrides: [],
    matcher: 'two-phase',
    // The PAL's volleyball bylaws, which would order teams level in the table, were not read: none is computed.
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: 'PAL Constitution Article XI (league champions by the order of finish in league play) and the National Federation rules it plays under (a match is won or lost)',
      pointsShort: 'PAL Constitution Article XI',
      order: 'The order of finish in league play: the PAL’s Volleyball Bylaws, which say how teams level are separated, are on its own site, which this site could not read',
      doubleRoundRobin: 'MaxPreps’ PAL girls volleyball match lists, 2026 (a double round robin: 14 league matches each in the Bay and the Ocean)',
      overtime: 'National Federation rules (PAL Constitution): a varsity match is the best of five sets, so no match ends level',
      coChampions: 'PAL Constitution Article XI (“All teams tying for first place at the conclusion of league play will be declared co-champions unless stated in the special ruling sections of their bylaws”)',
      stages: {
        // Volleyball has no tied match, so the copy never says "tie" (scripts/copy-rules.ts).
        'no-rule': 'The PAL’s Volleyball Bylaws, which separate teams level in the table, could not be read, so teams level are left level',
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— the PAL’s Volleyball Bylaws settle it',
  },
  postseason: {
    kind: 'ccs-ladder', autoBerths: 4,
    citation: 'The PAL’s bylaws for two of its other sports, §10.3 and §8.1 (“Bay #1, Bay #2, Bay #3 and Ocean #1” are the CCS automatic qualifiers; the PAL’s Volleyball Bylaws could not be read) and PAL Constitution Article XIII (automatic qualifiers enter before any league mate seeking an at-large berth)',
    ladder: [
      { divisions: ['bay'], places: [1, 3], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Places 1-3 — automatic CCS qualifier' },
      { divisions: ['bay'], places: [4, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '4th or lower — no automatic berth (at-large is the CCS committee’s call)' },
      { divisions: ['ocean'], places: [1, 1], status: 'aq', label: 'Automatic qualifier',
        phrase: 'automatic qualifier', badge: 'AQ', legend: 'Division champion — automatic CCS qualifier' },
      { divisions: ['ocean'], places: [2, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ', legend: '2nd or lower — no automatic berth (at-large is the CCS committee’s call)' },
    ],
    pairings: [],
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2026-11-07' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-27', label: 'Last PAL league matches' },
    { id: 'ccs-seeding', date: '2026-10-29', label: 'CCS seeding meeting' },
  ],
  officialChanges: null,
};
