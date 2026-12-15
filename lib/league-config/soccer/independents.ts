/**
 * The CCS independents, girls soccer 2026-27 (lib/leagues.ts, `SCVAL_SPORT=soccer`): its LeagueConfig, a group of
 * schools in no league, as the basketball and volleyball builds' (lib/league-config/basketball/independents.ts). Its
 * teams are lib/registry/soccer/independents.ts. Added at the owner's request (2026-12-15).
 *
 * Unlike the other builds' groups, these two schools are not CCS associate members: each is a league member in other
 * sports (Oakwood the PCAL's, Luis Valdez Leadership Academy the PSAL's), but neither league fields its girls soccer
 * team. Sources, read 2026-12-15:
 *  - The CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026"; sha256 f8e7c635…;
 *    CCS_ALIGNMENT below): its girls soccer page places neither school in any league (the PCAL's four divisions and
 *    the PSAL's two hold 41 schools, none of them Oakwood or Luis Valdez), and names no independents for the sport.
 *  - The PCAL's and the PSAL's own 2026-27 girls soccer schedules (lib/league-config/soccer/pcal.ts, psal.ts, read
 *    2026-11-25): neither school is on them.
 *  - MaxPreps' schedules: the two meet twice (Nov 30, Dec 2) and play the build's teams 13 more times. MaxPreps still
 *    files Oakwood in its "PCAL - Santa Lucia" table (team-context, read 2026-12-15) and marks Oakwood's games with
 *    Marina (Dec 7) and Anzar (Dec 10) as league games; the PCAL's schedule has neither, so they count for no table
 *    here (the PCAL's league games are its fixtures). Luis Valdez is in no MaxPreps league.
 *
 * So this is a group, not a league (`independents: true`): it sits last in LEAGUES, every count of "leagues" leaves
 * it out (LEAGUES_PROPER), and copy names it separately. Its table counts every game between the two inside the
 * CCS's league season (tournament and postseason rows left out), ordered by this site's 3-1-0 points, as the field
 * hockey build's LA independents are; there is no fixed schedule (gamesPerTeam null). No MaxPreps table to compare,
 * no postseason. The citations claim no rule: there is no league to have written one.
 */

import type { LeagueConfig } from '../shape';

const CCS_ALIGNMENT = 'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf';
const CCS_SOCCER_INDEX = 'https://cifccs.org/sports/soccer/index';

export const CCS_INDEPENDENTS_SOCCER: LeagueConfig = {
  id: 'independents', sectionId: 'ccs',
  // As in the basketball and volleyball builds: the chip says 'Independents' and sits in the switcher's Central Coast
  // Section group; prose names the group in full.
  name: 'CCS independents', shortName: 'Independents',
  independents: true,
  standaloneName: 'the CCS independents',
  cities: 'Morgan Hill and San Jose',
  alignmentSource: 'the CCS’s 2026-27 league placement (its girls soccer page places neither school in a league)',
  officialUrl: CCS_SOCCER_INDEX,
  links: [
    { label: 'CCS League Placement and Classification by Sport 2026-27 (PDF)', href: CCS_ALIGNMENT },
  ],
  // si.com files neither in a league table this season; their team ids are harvested from si.com's team search.
  sblive: { leagueSlugs: [], backfill: true },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'The CCS independents are two CCS schools whose leagues field no girls soccer team for them: Oakwood (a PCAL school) and Luis Valdez Leadership Academy (a PSAL school). The table counts their games against each other.',
  divisions: [
    {
      id: 'ccs-independents', leagueId: 'independents', label: 'Independents', searchAliases: ['CCS independents', 'Independents', 'independent'],
      // MaxPreps puts Luis Valdez in no league, and Oakwood in a PCAL table the PCAL's schedule does not bear out, so
      // nothing is requested.
      maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null,
      // No fixed schedule: the two meet as often as they choose to (twice so far).
      expectedTeams: 2, gamesPerTeam: null,
      // The CCS's league season: the first allowed contest (Mon Nov 23, as the section's seasonWindow notes) to its end
      // of league play (Wed Feb 17, the eve of the CCS entry deadline: CCS block keyDates.endOfLeagueSeason).
      leaguePlay: { first: '2026-11-23', last: '2027-02-17' },
      official: {
        mode: 'none',
        note: 'No league gathers these two schools: the CCS’s placement puts neither in a girls soccer league, and neither is on its usual league’s girls soccer schedule (the PCAL’s for Oakwood, the PSAL’s for Luis Valdez). MaxPreps lists Oakwood in the PCAL’s Santa Lucia table, which the PCAL’s schedule does not bear out. The table counts every game between the two in the CCS’s league season, whether or not MaxPreps marks it as a league game, and orders them by this site’s 3-1-0 points.',
      },
      maxprepsTeamCount: 0,
      maxprepsMissing: ['luis-valdez', 'oakwood'],
      maxprepsExtraRows: {},
      reportedTrust: 'informational',
      knownCause: null,
      home: { miniRows: 2, lineAfter: null, lineLabel: null },
      ladderLine: null,
    },
  ],
  rules: {
    points: { win: 3, tie: 1, loss: 0 }, orderBy: 'points', orderScope: 'site', gamesWord: 'league',
    // Every game between the two counts (lib/classify.ts 'membership'); tournament (2) and postseason (4) rows never do.
    classification: 'membership', excludeContestTypes: [2, 4],
    postseasonFrom: null, leagueGameOverrides: [],
    matcher: 'two-phase',
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: 'this site’s 3-1-0 points (there is no league to publish a points rule)',
      pointsShort: 'site 3-1-0',
      order: 'no league exists to order the table; this site orders it by its own 3-1-0 points',
      doubleRoundRobin: 'no league schedule exists: a game here is any game between the two on MaxPreps’ schedules outside a tournament',
      overtime: 'No league rule on overtime applies, so this site records each game as it is reported, a level game as a tie',
      coChampions: 'no league names a champion; teams level on points at the top are shown level',
      stages: {
        'no-rule': 'No league exists, so no rule breaks this tie and it is left as it is',
      },
    },
    coChampionsLabel: 'CCS independents co-leaders',
    unresolvedSuffix: '',
  },
  postseason: {
    kind: 'no-postseason',
    ladder: [
      { divisions: '*', places: [1, 99], status: 'no-postseason', label: 'No league postseason',
        phrase: 'no league postseason', badge: 'None',
        legend: 'No league, so no league berth: the CCS’s placement document places neither school in a girls soccer league' },
    ],
    note: 'The CCS independents have no girls soccer league, so no league sends them to the CCS playoffs. The CCS’s 2026-27 placement document places neither school in one and says nothing of a route for them; this site marks no playoff route for them.',
    citations: {
      noPlayoffs: 'CCS League Placement and Classification by Sport 2026-27 (girls soccer: neither Oakwood nor Luis Valdez is placed in a league; no playoff route is named)',
    },
    sourceLabel: 'CCS League Placement 2026-27',
    sourceUrl: CCS_ALIGNMENT,
  },
  phases: [{ phase: 'regular', through: 'league-play' }],
  keyDates: [{ id: 'league-play-ends', date: '2027-02-17', label: 'End of the CCS league season' }],
  officialChanges: null,
};
