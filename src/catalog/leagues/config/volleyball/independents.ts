/**
 * The CCS independents, girls volleyball 2026 (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=volleyball`): its LeagueConfig, a group of
 * schools in no league, as the basketball build's (src/catalog/leagues/config/basketball/independents.ts). Its teams are
 * src/catalog/teams/registry/volleyball/independents.ts. Added at the owner's request (2026-12-13), with the PAL, the SCCAL, the
 * PCAL, the PSAL and the AAA.
 *
 * Sources, read 2026-12-13:
 *  - The CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026"; sha256 f8e7c635…;
 *    CCS_ALIGNMENT below): thirteen "Associate Members", placed in no league. Nine field a girls varsity volleyball
 *    team with 2026 matches on MaxPreps (Apostles Lutheran, Calvary Christian Academy, Granada Islamic, Hillbrook,
 *    "Kahn Lab School" [sic], Rise University Prep, Silicon Valley International, St. Abraham's Classical Christian
 *    Academy, and the Waldorf School of the Peninsula); Stratford Prep plays in the PSAL's Coastal division. The CCS's
 *    document says nothing of an associate member's playoff eligibility.
 *  - MaxPreps' team-context and schedules: no team is in a MaxPreps league, and their 2026 schedules hold matches
 *    between two of them from Sep 1 to Oct 29 (Rise University Prep plays none of the others; Khan Lab's match at
 *    St. Abraham's on Oct 29 is after the CCS's league season and is not counted).
 *
 * So this is a group, not a league (`independents: true`): it sits last in LEAGUES, every count of "leagues" leaves
 * it out (LEAGUES_PROPER), and copy names it separately. Its table counts every match between two of the nine inside
 * the CCS's league season (tournament and postseason rows left out), ordered by the share of matches won; there is no
 * fixed schedule (gamesPerTeam null). No MaxPreps table to compare, no postseason. The citations claim no rule: there
 * is no league to have written one.
 */

import type { LeagueConfig } from '../shape';

const CCS_ALIGNMENT = 'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf';
const CCS_VOLLEYBALL_CALENDAR = 'https://cifccs.org/calendar/Girls_Volleyball';

export const CCS_INDEPENDENTS_VOLLEYBALL: LeagueConfig = {
  id: 'independents', sectionId: 'ccs',
  // As in the basketball build: the chip says 'Independents' and sits in the switcher's Central Coast Section group;
  // prose names the group in full.
  name: 'CCS independents', shortName: 'Independents',
  independents: true,
  standaloneName: 'the CCS independents',
  cities: 'Aptos, Menlo Park, Mountain View, San Francisco, San Jose and Santa Clara',
  alignmentSource: 'the CCS’s 2026-27 league placement (its associate members, placed in no league)',
  officialUrl: CCS_VOLLEYBALL_CALENDAR,
  links: [
    { label: 'CCS League Placement and Classification by Sport 2026-27 (PDF)', href: CCS_ALIGNMENT },
  ],
  // si.com is not read for volleyball.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'The CCS independents are nine CCS associate members in no volleyball league. The table counts their matches against each other.',
  divisions: [
    {
      id: 'ccs-independents', leagueId: 'independents', label: 'Independents', searchAliases: ['CCS independents', 'Independents', 'independent', 'associate members'],
      // No MaxPreps league holds any of the nine, so nothing is requested.
      maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null,
      // No fixed schedule: some pairs meet twice, some once, many not at all.
      expectedTeams: 9, gamesPerTeam: null,
      // The CCS's league season: the first allowed contest (Thu Aug 27) to its end of league play (Wed Oct 28, the eve
      // of the CCS entry deadline: CCS block keyDates.endOfLeagueSeason).
      leaguePlay: { first: '2026-08-27', last: '2026-10-28' },
      official: {
        mode: 'none',
        note: 'No league gathers these nine schools: the CCS lists them as associate members and places them in no league, and MaxPreps puts none of them in one. The table counts every match between two of the nine in the CCS’s league season, whether or not MaxPreps marks it as a league match, and orders them by the share of those matches won.',
      },
      maxprepsTeamCount: 0,
      maxprepsMissing: [
        'apostles-lutheran', 'calvary-christian-sj', 'granada-islamic', 'hillbrook', 'khan-lab', 'rise-university-prep',
        'silicon-valley-international', 'st-abrahams', 'waldorf-peninsula',
      ],
      maxprepsExtraRows: {},
      reportedTrust: 'informational',
      knownCause: null,
      home: { miniRows: 5, lineAfter: null, lineLabel: null },
      ladderLine: null,
    },
  ],
  rules: {
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'site', gamesWord: 'league',
    // Every match between two of the nine counts (src/domain/games/classify.ts 'membership'); tournament (2) and postseason (4)
    // rows never do.
    classification: 'membership', excludeContestTypes: [2, 4],
    postseasonFrom: null, leagueGameOverrides: [],
    matcher: 'two-phase',
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: 'this site’s share of matches won (there is no league to publish a standings rule)',
      pointsShort: 'site win %',
      order: 'no league exists to order the table; this site orders it by the share of matches won',
      doubleRoundRobin: 'no league schedule exists: a match here is any match between two of the nine on MaxPreps’ schedules outside a tournament',
      overtime: 'National Federation rules: a varsity match is the best of five sets, so no match ends level',
      coChampions: 'no league names a champion; teams level at the top are shown level',
      stages: {
        // Volleyball has no tied match, so the copy never says "tie" (scripts/checks/lib/copy/other-sport-words.ts).
        'no-rule': 'No league exists, so no rule separates teams level in the table, and they are left level',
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
        legend: 'No league, so no league berth: the CCS’s placement document names no playoff route for an associate member' },
    ],
    note: 'The CCS independents have no league, so no league sends them to the CCS playoffs. The CCS’s 2026-27 placement document lists them as associate members and says nothing of their playoff eligibility; this site marks no playoff route for them.',
    citations: {
      noPlayoffs: 'CCS League Placement and Classification by Sport 2026-27 (“Associate Members (13)”, placed in no league; no playoff route is named)',
    },
    sourceLabel: 'CCS League Placement 2026-27',
    sourceUrl: CCS_ALIGNMENT,
  },
  phases: [{ phase: 'regular', through: 'league-play' }],
  keyDates: [{ id: 'league-play-ends', date: '2026-10-28', label: 'End of the CCS league season' }],
  officialChanges: null,
};
