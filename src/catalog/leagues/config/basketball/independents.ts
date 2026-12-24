/**
 * The CCS independents, boys basketball 2026-27 (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=basketball`): its LeagueConfig, a group
 * of schools in no league, as the field hockey build's LA independents (src/catalog/leagues/config/field-hockey/independents.ts). Its teams
 * are src/catalog/teams/registry/basketball/independents.ts. Added at the owner's request (2026-12-07), with the AAA.
 *
 * Sources, read 2026-12-07:
 *  - The CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026"; sha256 f8e7c635…;
 *    CCS_ALIGNMENT below): thirteen "Associate Members", placed in no league. Eight field a boys varsity basketball
 *    team on MaxPreps (Apostles Lutheran, Calvary Christian Academy, Chesterton Academy, Granada Islamic, Hillbrook,
 *    "Kahn Lab School" [sic], Rise University Prep, Silicon Valley International); a ninth, Stratford Prep, plays in
 *    the PSAL's South division. The CCS's document says nothing of an associate member's playoff eligibility.
 *  - MaxPreps' team-context and schedules: no team is in a MaxPreps league, and their 2026-27 schedules hold 21
 *    games between two of them (Rise University Prep plays none of the others).
 *
 * So this is a group, not a league (`independents: true`): it sits last in LEAGUES, every count of "leagues" leaves
 * it out (LEAGUES_PROPER), and copy names it separately. Its table counts every game between two of the eight
 * inside the CCS's league season (tournament and postseason rows left out), ordered by the share of games won;
 * there is no fixed schedule (gamesPerTeam null). No MaxPreps table to compare, no postseason. The citations claim
 * no rule: there is no league to have written one.
 */

import type { LeagueConfig } from '../shape';

const CCS_ALIGNMENT = 'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf';
const CCS_BASKETBALL_CALENDAR = 'https://cifccs.org/calendar/Basketball';

export const CCS_INDEPENDENTS_BASKETBALL: LeagueConfig = {
  id: 'independents', sectionId: 'ccs',
  // The short name is the chip's and the table's label. 'CCS' would read as the Section itself, and the AAA's
  // pages (another section's) may not name the CCS (scripts/checks/assert-copy.ts), so the chip says 'Independents' and
  // sits in the switcher's Central Coast Section group; prose names the group in full.
  name: 'CCS independents', shortName: 'Independents',
  independents: true,
  // Alone as a control's target or a sentence's subject the group is 'the CCS independents'.
  standaloneName: 'the CCS independents',
  cities: 'Menlo Park, Mountain View, San Francisco, San Jose and Santa Clara',
  alignmentSource: 'the CCS’s 2026-27 league placement (its associate members, placed in no league)',
  officialUrl: CCS_BASKETBALL_CALENDAR,
  links: [
    { label: 'CCS League Placement and Classification by Sport 2026-27 (PDF)', href: CCS_ALIGNMENT },
  ],
  // si.com files none of the eight in a league; their team ids are harvested from si.com's team search, not a league page.
  sblive: { leagueSlugs: [], backfill: true },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'The CCS independents are eight CCS associate members in no basketball league. The table counts their games against each other.',
  divisions: [
    {
      id: 'ccs-independents', leagueId: 'independents', label: 'Independents', searchAliases: ['CCS independents', 'Independents', 'independent', 'associate members'],
      // No MaxPreps league holds any of the eight, so nothing is requested.
      maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null,
      // No fixed schedule: some pairs meet twice, some once, many not at all.
      expectedTeams: 8, gamesPerTeam: null,
      // The CCS's league season: the first allowed contest (Mon Nov 23) to its end of league play (Tue Feb 16, the eve
      // of the CCS entry deadline: CCS block keyDates.endOfLeagueSeason).
      leaguePlay: { first: '2026-11-23', last: '2027-02-16' },
      official: {
        mode: 'none',
        note: 'No league gathers these eight schools: the CCS lists them as associate members and places them in no league, and MaxPreps puts none of them in one. The table counts every game between two of the eight in the CCS’s league season, whether or not MaxPreps marks it as a league game, and orders them by the share of those games won.',
      },
      maxprepsTeamCount: 0,
      maxprepsMissing: [
        'apostles-lutheran', 'calvary-christian-sj', 'chesterton-st-james', 'granada-islamic', 'hillbrook', 'khan-lab',
        'rise-university-prep', 'silicon-valley-international',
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
    // Every game between two of the eight counts (src/domain/games/classify.ts 'membership'); tournament (2) and postseason (4)
    // rows never do.
    classification: 'membership', excludeContestTypes: [2, 4],
    postseasonFrom: null, leagueGameOverrides: [],
    matcher: 'two-phase',
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'until-decided',
    citations: {
      points: 'this site’s share of games won (there is no league to publish a standings rule)',
      pointsShort: 'site win %',
      order: 'no league exists to order the table; this site orders it by the share of games won',
      doubleRoundRobin: 'no league schedule exists: a game here is any game between two of the eight on MaxPreps’ schedules outside a tournament',
      overtime: 'National Federation rules: a game level after four quarters goes to overtime until one team leads, so no game ends level',
      coChampions: 'no league names a champion; teams level at the top are shown level',
      stages: {
        // Basketball has no tied game, so the copy never says "tie" (scripts/checks/lib/copy/other-sport-words.ts).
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
  keyDates: [{ id: 'league-play-ends', date: '2027-02-16', label: 'End of the CCS league season' }],
  officialChanges: null,
};
