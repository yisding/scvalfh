/**
 * The Academic Athletic Association (the AAA), the San Francisco Section's one league, boys basketball 2026-27
 * (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=basketball`). Its teams are
 * src/catalog/teams/registry/basketball/aaa.ts.
 *
 * Sources, all read 2026-12-07, the schedule again 2026-12-24 as edited Dec 22
 * (src/catalog/leagues/config/sfs-sources.ts names the Section's own):
 *  - "AAA/CIFSF Boys Basketball (Varsity) Schedule (Winter 26/27)" (a Google Sheet linked from www.cifsf.org's
 *    Schedule & Dates page; AAA_SCHEDULE below): Division 1 (Blue: Balboa, KIPP SF, Lowell, Marshall, Wallenberg;
 *    Gold: Galileo, Lincoln, Mission, O'Connell, Washington), 13 games a team from Mon Dec 7, 2026 to Fri Feb 12,
 *    2027 (twice against its own group, once against the other); Division 2 (Burton, CAL, Jordan, Lycee, RASOTA,
 *    SFI, Sterne), a double round robin, 12 games a team, Dec 7 to Thu Feb 11. The sheet marks June Jordan's first two
 *    games forfeits and its other ten off (the ledger, src/domain/corrections/basketball.ts, records both), so the other
 *    six play 10 or 11 of the 12, and the games left the table counts are one or two too many.
 *    Then a play-in "for Playoff Berth" on Tue Feb 16 (no teams named), quarterfinals Wed Feb 17 (D1 #1 v D2 #2,
 *    D1 #4 v D1 #5, D1 #3 v D1 #6, D1 #2 v D2 #1, at the higher seeds), semifinals Tue Feb 23 and the
 *    championship Thu Feb 25, 7:00 pm, both at Kezar Pavilion. The sheet is not bundled: a league game is a game
 *    between two members of one division inside its league play (`classification: 'membership'`).
 *  - The Section's Bylaws (SFS_CONSTITUTION): Part XII §3(I) (the playoff field: no more than half the league,
 *    Division 2's top two as the bottom two seeds, and Division 1's top six where it has eight teams or more),
 *    Part I §31(B) (basketball standings by the share of games won), §28 (ties) and §31(C) (co-champions).
 *  - MaxPreps' "Academic 1" and "Academic 2" boys basketball leagues (team-context and standings): each division's
 *    knownCause says how they differ from the AAA's.
 */

import type { LeagueConfig } from '../shape';
import { SFS_CONSTITUTION, SFS_CONSTITUTION_NAME, SFS_PLAYOFF_DATES, SFS_SCHEDULE_PAGE } from '../sfs-sources';

const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit';
const BYLAWS = SFS_CONSTITUTION_NAME;
const COMPUTED = 'This table is computed from the AAA’s own 2026-27 schedule.';
const ASAWA_ID = '74050c39-4859-4770-8b9d-6bb15829471d';

export const AAA_BASKETBALL_LEAGUE: LeagueConfig = {
  id: 'aaa', sectionId: 'sfs',
  name: 'Academic Athletic Association', shortName: 'AAA',
  cities: 'San Francisco',
  alignmentSource: 'its official schedule',
  officialUrl: SFS_SCHEDULE_PAGE,
  links: [
    { label: 'AAA boys varsity basketball schedule (Google Sheet)', href: AAA_SCHEDULE },
    { label: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)', href: SFS_PLAYOFF_DATES },
    { label: `${BYLAWS} (Google Doc)`, href: SFS_CONSTITUTION },
  ],
  // si.com's standings slugs (read 2026-12-07 from the teams' own si.com standings pages): used only to harvest team
  // ids and for the daily league scoreboards, never for membership; si.com's tables are an older alignment (its D2
  // holds Marshall and O'Connell). Its scores cross-check MaxPreps' and fill its gaps (DATA-SOURCES §5.2).
  sblive: {
    leagueSlugs: ['2106-academic-athletic-association-aaa-d1', '2107-academic-athletic-association-aaa-d2'],
    backfill: true,
  },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'Ruth Asawa SOTA (the AAA’s RASOTA) fields the team The Academy - San Francisco did until 2025-26: SFUSD moved The Academy to Wallenberg’s campus for 2026-27, kept athletics at the McAteer campus the two schools shared and shifted the CIF license to Ruth Asawa SOTA. MaxPreps and si.com still list the team as The Academy - San Francisco.',
  divisions: [
    {
      id: 'aaa-d1', leagueId: 'aaa', label: 'Division 1', searchAliases: ['AAA Division 1', 'AAA D1', 'Academic 1'],
      maxprepsLeagueId: '23a918cc-7575-442d-84fe-9505c6fd295b',
      maxprepsName: 'Academic 1', maxprepsSlug: 'academic-1',
      // 13 games a team: twice against the four others of its group (Blue or Gold), once against the five of the other.
      expectedTeams: 10, gamesPerTeam: null,
      leaguePlay: { first: '2026-12-07', last: '2027-02-12' },
      official: {
        mode: 'none', scheduleUrl: AAA_SCHEDULE,
        note: 'The AAA keeps its Division 1 boys basketball schedule in a Google Sheet it edits through the season, so this site does not copy it. A league game here is a game between two Division 1 teams from December 7, 2026 to February 12, 2027: each plays the four others of its group (Blue or Gold) twice and the five of the other group once, 13 games.',
      },
      // Read 2026-12-07: MaxPreps' "Academic 1" table also lists Ruth Asawa SOTA (as The Academy), a Division 2 team.
      maxprepsTeamCount: 11, maxprepsMissing: [],
      maxprepsExtraRows: {
        [ASAWA_ID]: 'Ruth Asawa SOTA (MaxPreps’ The Academy - San Francisco), a Division 2 team in the AAA’s 2026-27 schedule (MaxPreps’ “Academic 1”, read 2026-12-07)',
      },
      reportedTrust: 'records-only',
      knownCause: `MaxPreps’ Academic 1 table lists Ruth Asawa SOTA (as The Academy - San Francisco), which plays in Division 2, so its league records here can differ from ours. ${COMPUTED}`,
      home: { miniRows: 7, lineAfter: 6, lineLabel: 'Playoff line' },
      ladderLine: { after: 6, label: 'Playoff line' },
    },
    {
      id: 'aaa-d2', leagueId: 'aaa', label: 'Division 2', searchAliases: ['AAA Division 2', 'AAA D2', 'Academic 2'],
      maxprepsLeagueId: 'fd3c0c32-d999-4ddf-bf9d-b2c37fa50ed8',
      maxprepsName: 'Academic 2', maxprepsSlug: 'academic-2',
      expectedTeams: 7, gamesPerTeam: 12,
      leaguePlay: { first: '2026-12-07', last: '2027-02-11' },
      official: {
        mode: 'none', scheduleUrl: AAA_SCHEDULE,
        note: 'The AAA keeps its Division 2 boys basketball schedule in a Google Sheet it edits through the season, so this site does not copy it. A league game here is a game between two Division 2 teams from December 7, 2026 to February 11, 2027, the dates of the schedule’s double round robin of 12 games. The schedule has June Jordan forfeiting its first two and playing none of the rest, so each other team has one or two fewer games left than this table counts, and June Jordan has none. MaxPreps does not list every game on the schedule yet.',
      },
      // Read 2026-12-07: MaxPreps lists Ruth Asawa SOTA (as The Academy) in its Academic 1 table.
      maxprepsTeamCount: 6, maxprepsMissing: ['ruth-asawa-sota'], maxprepsExtraRows: {},
      reportedTrust: 'records-only',
      knownCause: `MaxPreps lists Ruth Asawa SOTA (as The Academy - San Francisco) in its Academic 1 table, so its Academic 2 table has six teams and leaves Ruth Asawa SOTA’s games out of the others’ league records. It records neither of June Jordan’s two forfeits. ${COMPUTED}`,
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'Playoff line' },
      ladderLine: { after: 2, label: 'Playoff line' },
    },
  ],
  rules: {
    // Part I §31(B): basketball standings are by percentage, the share of games won; there are no ties.
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'division',
    // A game between two members of one division inside its league play counts; members also meet in preseason
    // tournaments, which MaxPreps types 2 (tournament). The postseason opens after Division 1's last league day.
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2027-02-13', leagueGameOverrides: [],
    // Two rows on MaxPreps that the AAA's schedule (as edited Dec 22, 2026) does not have: a team of one group plays a
    // team of the other once.
    nonLeagueGames: {
      '546cb8cc-a39b-4257-8997-49cb5dd3439d': 'The AAA’s schedule has Galileo at Lowell once, on January 20, so this second game counts in no table.',
      'fb916934-d4e3-4674-8715-8472c62bef84': 'The AAA’s schedule has Lincoln at Lowell once, on January 15, so this second game counts in no table.',
    },
    matcher: 'two-phase',
    // §28(B): the regular-season winner between two teams, the record among three or more, then the records against
    // the teams above and below on the ladder, then lots. Only the first two are computed; a tie that reaches the
    // later steps stays level.
    tiebreaks: { default: ['head-to-head', 'coin-flip'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'until-decided',
    citations: {
      points: `${BYLAWS} Part I §31(B) (basketball standings by percentage: games won over games played)`,
      pointsShort: 'AAA Bylaws §31(B)',
      order: `${BYLAWS} Part I §31(B) (the highest percentage is champion) and §28 (ties)`,
      doubleRoundRobin: 'AAA boys varsity basketball schedule 2026-27 (Division 1: 13 league games each, twice against its own group of five and once against the other; Division 2: a double round robin, 12 games each)',
      overtime: `${BYLAWS} Part XII §3(L) (National Federation rules: a game level after four quarters goes to overtime periods until one team leads, so no game ends level)`,
      coChampions: `${BYLAWS} Part I §31(C) (teams tied for first are co-champions; where all of them enter the playoffs, the AAA recognizes the playoff winner as champion)`,
      stages: {
        'head-to-head': `${BYLAWS} Part I §28(B)(1-2) (the regular-season winner between two teams; the record among three or more)`,
        'coin-flip': `${BYLAWS} Part I §28(B)(3-8) (the records against the teams above and below on the ladder, then a selection by lot — we compute none of these, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— AAA Bylaws §28 settles it by the records against the teams above and below, then by lot',
  },
  postseason: {
    kind: 'unbracketed-tournament',
    name: 'AAA/CIF San Francisco City Section playoffs',
    qualifiers: 8,
    qualifiersByDivision: { 'aaa-d1': 6, 'aaa-d2': 2 },
    published: {
      field: 'Division 1’s top six and Division 2’s top two',
      format: 'quarterfinals at the higher seeds Wed Feb 17 (Division 2’s champion at Division 1’s No. 2, its runner-up at No. 1), semifinals Tue Feb 23 and the final Thu Feb 25, both at Kezar Pavilion',
    },
    sourceLabel: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)',
    ladder: [
      { divisions: ['aaa-d1'], places: [1, 6], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top six in Division 1 — the AAA/CIF San Francisco City Section playoffs (Bylaws Part XII §3(I))' },
      { divisions: ['aaa-d1'], places: [7, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '7th or lower in Division 1 — no playoff place' },
      { divisions: ['aaa-d2'], places: [1, 2], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top two in Division 2 — the City playoffs’ bottom two seeds (Bylaws Part XII §3(I)(2))' },
      { divisions: ['aaa-d2'], places: [3, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '3rd or lower in Division 2 — no playoff place' },
    ],
    dates: { first: '2027-02-16', last: '2027-02-25' },
    citations: {
      qualification: `${BYLAWS} Part XII §3(I) (no more than half the league advances; Division 2’s top two take the bottom two seeds and, with ten teams in Division 1, its top six the rest)`,
      format: 'AAA boys varsity basketball schedule 2026-27 (an eight-team bracket: quarterfinals Feb 17, semifinals Feb 23, the championship Feb 25 at Kezar Pavilion; a play-in “for Playoff Berth” Feb 16, teams not named)',
      seeding: 'AAA boys varsity basketball schedule 2026-27 (D1 #1 v D2 #2, D1 #4 v D1 #5, D1 #3 v D1 #6, D1 #2 v D2 #1, the winners of the first two and of the last two meeting in the semifinals)',
      eligibility: `${BYLAWS} Part I §27(I) (a playoff game is played at the higher seed’s site or a neutral one)`,
      noFurtherPath: 'The City playoffs end the AAA’s season; the CIF NorCal Regional playoffs follow from Mar 2, and this site does not cover them',
    },
    site: null,
    streams: [],
    admission: null,
    note: 'The AAA/CIF San Francisco City Section playoffs take Division 1’s top six and Division 2’s top two: quarterfinals at the higher seeds Wed Feb 17, semifinals Tue Feb 23 and the championship Thu Feb 25 at Kezar Pavilion. The schedule also lists a play-in for a playoff berth on Tue Feb 16, with no teams named. This site draws no bracket for it; each playoff game is listed as MaxPreps posts it.',
    bracket: null,
    sourceUrl: SFS_PLAYOFF_DATES,
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2027-02-25' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2027-02-12', label: 'Last AAA league games' },
    { id: 'playoffs-start', date: '2027-02-17', label: 'City playoffs quarterfinals' },
    { id: 'final', date: '2027-02-25', label: 'City championship, Kezar Pavilion' },
  ],
  officialChanges: null,
};
