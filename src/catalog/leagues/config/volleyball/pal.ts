/**
 * The Peninsula Athletic League (CCS), girls volleyball 2026 (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=volleyball`). Its teams are
 * src/catalog/teams/registry/volleyball/pal.ts. Added with the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents at the
 * owner's request (2026-12-13).
 *
 * Sources, read 2026-12-13 unless noted:
 *  - The CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026", CCS_ALIGNMENT), girls
 *    volleyball: the Bay (Aragon, Burlingame, Capuchino, Carlmont, Half Moon Bay, Hillsdale, Menlo-Atherton,
 *    Sequoia) and the Ocean (El Camino, Jefferson, Mills, San Mateo, South San Francisco, Terra Nova, Westmoor,
 *    Woodside). MaxPreps' "Peninsula - Bay" and "Peninsula - Ocean" tables list the same sixteen.
 *  - The PAL Constitution (a PDF linked from pal.smcoe.org/about; PAL_CONSTITUTION): Article XI (teams tied for first
 *    are co-champions unless a sport's bylaws say otherwise) and Article XIII (automatic qualifiers enter before any
 *    league mate seeking an at-large berth).
 *  - The PAL Volleyball Bylaws (PAL_VOLLEYBALL_BYLAWS), verified 2026-12-14, §§8–9: girls' automatic CCS berths
 *    go to the top three Bay teams and the Ocean champion. The procedure for teams level applies to CCS
 *    representation, not to shared league titles.
 *  - MaxPreps' match lists for the sixteen teams: each division a double round robin, fourteen matches a team on
 *    Tuesdays and Thursdays from Thu Sep 10 to Tue Oct 27, 2026. A league match is a match between two members of one
 *    division inside those dates (`classification: 'membership'`); the divisions' Saturday tournament meetings are
 *    MaxPreps tournament contests and are left out.
 *
 * The PAL girls volleyball schedule was not read. No CCS qualification tiebreak is computed here; the
 * site's match records do not establish a complete set of matches, sets and points for both divisions.
 */

import type { LeagueConfig } from '../shape';

const PAL_SITE = 'https://pal.smcoe.org/';
const PAL_STANDINGS = 'https://pal.smcoe.org/standings';
const PAL_SCHEDULES = 'https://pal.smcoe.org/current/schedules';
const PAL_CONSTITUTION = 'https://resources.finalsite.net/images/v1752753422/smcoeorg/lmo1dpychorh7gdemce2/Constitution.pdf';
const PAL_VOLLEYBALL_BYLAWS = 'https://drive.google.com/file/d/18HkelcZsuZ0IUzZqonld9vcULS2r_oun/view?usp=sharing';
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
    { label: 'PAL Volleyball Bylaws (PDF)', href: PAL_VOLLEYBALL_BYLAWS },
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
    // PAL Volleyball Bylaws §9 separates teams level for CCS qualification, not for league titles.
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: 'PAL Constitution Article XI (league champions by the order of finish in league play) and the National Federation rules it plays under (a match is won or lost)',
      pointsShort: 'PAL Constitution Article XI',
      order: 'PAL Volleyball Bylaws §9.1.1 ranks teams by league matches won; this table shows win percentage for the available results',
      doubleRoundRobin: 'MaxPreps’ PAL girls volleyball match lists, 2026 (a double round robin: 14 league matches each in the Bay and the Ocean)',
      overtime: 'PAL Volleyball Bylaws §13.2.1: a varsity match is the best of five sets, so no match ends level',
      coChampions: 'PAL Volleyball Bylaws §8.1.1.1 and PAL Constitution Article XI: teams level for first share the division title',
      stages: {
        // Volleyball has no tied match, so the copy never says "tie" (scripts/checks/lib/copy/other-sport-words.ts).
        'no-rule': 'PAL Volleyball Bylaws §9 separates teams level only for automatic CCS qualification; this table does not calculate that order',
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— the PAL’s Volleyball Bylaws settle it',
  },
  postseason: {
    kind: 'ccs-ladder', autoBerths: 4,
    citation: 'PAL Volleyball Bylaws §§8.1 and 9.1: girls’ automatic CCS berths go to the top three Bay teams and the Ocean champion. PAL Constitution Article XIII gives automatic qualifiers priority over league mates seeking at-large berths.',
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
