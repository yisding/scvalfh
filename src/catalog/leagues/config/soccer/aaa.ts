/**
 * The Academic Athletic Association (the AAA), the San Francisco Section's one league, girls soccer 2026-27
 * (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=soccer`). Its teams are src/catalog/teams/registry/soccer/aaa.ts. Added at the owner's request
 * (2026-12-07), with the AAA's boys basketball.
 *
 * Sources, all read 2026-12-07 (src/catalog/leagues/config/sfs-sources.ts names the Section's own):
 *  - "AAA/CIF SF City Section Girls Soccer (Varsity) Schedule - (Winter 2026-2027)" (a Google Sheet linked from
 *    www.cifsf.org's Schedule & Dates page; AAA_SCHEDULE below): Division I (Balboa, Galileo, ICA, Lincoln, Lowell,
 *    Washington), a double round robin, 10 games a team, Fri Jan 8 to Wed Feb 17, 2027; Division II (Burton,
 *    CAL Academy, Marshall, Mission, O'Connell, RASOTA, SFI), a double round robin, 12 games a team, Wed Jan 6 to
 *    Fri Feb 19. Then Round I Mon Feb 22 (D1 #5 at D1 #4, D2 #1 at D1 #3, D2 #2 at D1 #2), semifinals Wed Feb 24
 *    (D1 #1 hosts the winner of #4 v #5) and the City Championship Sat Feb 27, 11:00 am, at Negoesco Stadium,
 *    University of San Francisco. The sheet is not bundled: a league game is a game between two members of one
 *    division inside its league play (`classification: 'membership'`).
 *  - The Section's Bylaws (SFS_CONSTITUTION): Part XII §13(C) (the playoff field: no more than half the league,
 *    Division 2's top two as the bottom two seeds; with six teams in Division 1 the bylaw names its top four, and the
 *    schedule seeds five, a seven-team field, half of 13 rounded up), Part I §31(A) (3-1-0 points), Part XII §13(K)
 *    (soccer's own tiebreakers) and Part I §31(C) (co-champions).
 *  - MaxPreps' "Academic Athletic Association" girls soccer league (team-context and standings): one table for both
 *    divisions, which also lists KIPP SF and Wallenberg, schools with no girls soccer team in the AAA's schedule.
 */

import type { LeagueConfig } from '../shape';
import { SFS_CONSTITUTION, SFS_CONSTITUTION_NAME, SFS_PLAYOFF_DATES, SFS_SCHEDULE_PAGE } from '../sfs-sources';

const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1K6TbT9iNPB8CdP_rVRsEJoAgSTpzNGI-9Sr_rxOTxMs/edit';
const BYLAWS = SFS_CONSTITUTION_NAME;
const COMPUTED = 'This table is computed from the AAA’s own 2026-27 schedule.';
const note = (division: string, dates: string) =>
  `The AAA keeps its ${division} girls soccer schedule in a Google Sheet it edits through the season, so this site does not copy it. A league game here is a game between two ${division} teams ${dates}, the dates of the schedule’s double round robin.`;
const D2_ROW = (name: string) =>
  `${name}, a Division II team in the AAA’s 2026-27 schedule (MaxPreps’ “Academic Athletic Association” is one table for both divisions, read 2026-12-07)`;
const NO_TEAM_ROW = (name: string) =>
  `${name}, which has no girls soccer team in the AAA’s 2026-27 schedule (MaxPreps’ “Academic Athletic Association”, read 2026-12-07)`;

export const AAA_SOCCER_LEAGUE: LeagueConfig = {
  id: 'aaa', sectionId: 'sfs',
  name: 'Academic Athletic Association', shortName: 'AAA',
  cities: 'San Francisco',
  alignmentSource: 'its official schedule',
  officialUrl: SFS_SCHEDULE_PAGE,
  links: [
    { label: 'AAA girls varsity soccer schedule (Google Sheet)', href: AAA_SCHEDULE },
    { label: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)', href: SFS_PLAYOFF_DATES },
    { label: `${BYLAWS} (Google Doc)`, href: SFS_CONSTITUTION },
  ],
  // si.com's standings slugs (read 2026-12-07 from the teams' own si.com standings pages): used only to harvest team ids
  // and for the daily league scoreboards, never for membership; si.com's tables are an older alignment. Its scores
  // cross-check MaxPreps' and backfill under D2's rules (src/ingest/crosscheck/backfill.ts).
  sblive: {
    leagueSlugs: ['3739-academic-athletic-association-aaa-d1', '29555-academic-athletic-association-aaa-d2'],
    backfill: true,
  },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'Ruth Asawa SOTA (the AAA’s RASOTA) fields the team The Academy - San Francisco did until 2025-26: SFUSD moved The Academy to Wallenberg’s campus for 2026-27, kept athletics at the McAteer campus the two schools shared and shifted the CIF license to Ruth Asawa SOTA. MaxPreps and si.com still list the team as The Academy - San Francisco.',
  divisions: [
    {
      id: 'aaa-d1', leagueId: 'aaa', label: 'Division I', searchAliases: ['AAA Division I', 'AAA Division 1', 'AAA D1'],
      // MaxPreps' one table for the league; its Division II rows and two schools with no team are known extra rows.
      maxprepsLeagueId: '466d9b99-a7ea-46ab-97a6-3e19226ee837',
      maxprepsName: 'Academic Athletic Association', maxprepsSlug: 'academic-athletic-association',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2027-01-08', last: '2027-02-17' },
      official: { mode: 'none', scheduleUrl: AAA_SCHEDULE, note: note('Division I', 'from January 8 to February 17, 2027') },
      maxprepsTeamCount: 15, maxprepsMissing: [],
      maxprepsExtraRows: {
        'feb89b14-0af4-4872-92b0-428bb67d71ed': D2_ROW('Burton'),
        '8d1223dd-ea49-4f2f-964b-16751caa8238': D2_ROW('City Arts and Leadership Academy'),
        '5d645474-afc8-430b-8723-3dad06ef8854': D2_ROW('Marshall'),
        '33f2fb06-f7d6-45db-804d-06ef97fd258a': D2_ROW('Mission'),
        '86208533-284d-4eff-a8c1-eefe598e3a10': D2_ROW('O’Connell'),
        '26181128-698f-4d19-aee1-083d0b762ec5': D2_ROW('San Francisco International'),
        '74050c39-4859-4770-8b9d-6bb15829471d': D2_ROW('Ruth Asawa SOTA (MaxPreps’ The Academy - San Francisco)'),
        '6d0ef7d8-f13e-4931-a4d9-6e7c0db0b990': NO_TEAM_ROW('KIPP SF College Prep'),
        'feef61ab-6a43-442c-8d86-75512d7fadf6': NO_TEAM_ROW('Wallenberg'),
      },
      reportedTrust: 'records-only',
      knownCause: `MaxPreps keeps one table for both AAA divisions, so a Division I team’s league record there is its record against the whole AAA. ${COMPUTED}`,
      home: { miniRows: 6, lineAfter: 5, lineLabel: 'Playoff line' },
      ladderLine: { after: 5, label: 'Playoff line' },
    },
    {
      id: 'aaa-d2', leagueId: 'aaa', label: 'Division II', searchAliases: ['AAA Division II', 'AAA Division 2', 'AAA D2'],
      // MaxPreps' one AAA table is configured on Division I (its rows here are that division's extra rows), so this
      // division requests none and every member is one it omits.
      maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null,
      expectedTeams: 7, gamesPerTeam: 12,
      leaguePlay: { first: '2027-01-06', last: '2027-02-19' },
      official: { mode: 'none', scheduleUrl: AAA_SCHEDULE, note: note('Division II', 'from January 6 to February 19, 2027') },
      maxprepsTeamCount: 0,
      maxprepsMissing: ['burton', 'city-arts-leadership', 'marshall-sf', 'mission-sf', 'oconnell', 'ruth-asawa-sota', 'sf-international'],
      maxprepsExtraRows: {},
      reportedTrust: 'records-only',
      knownCause: `MaxPreps keeps one table for both AAA divisions (this site compares it with Division I), so Division II has no MaxPreps table of its own. ${COMPUTED}`,
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'Playoff line' },
      ladderLine: { after: 2, label: 'Playoff line' },
    },
  ],
  rules: {
    // Part I §31(A): a sport whose games may end level is decided on points, 3 for a win and 1 for a tie.
    points: { win: 3, tie: 1, loss: 0 }, orderBy: 'points', orderScope: 'table', gamesWord: 'division',
    // A game between two members of one division inside its league play counts. The postseason opens after
    // Division II's last league day (Fri Feb 19).
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2027-02-20', leagueGameOverrides: [],
    matcher: 'two-phase',
    // §13(K): the regular-season winner between two teams (if they split, the goal difference between them, capped at
    // 4 a game), the record among three or more (then their capped goal difference), the records against the teams
    // above and below, the other division, then a drawing. Only head-to-head is computed; a tie that reaches the
    // capped goal difference or the later steps stays level.
    tiebreaks: { default: ['head-to-head', 'coin-flip'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: `${BYLAWS} Part I §31(A) (a win is 3 points, a tie 1 point, a loss 0 points)`,
      pointsShort: 'AAA Bylaws §31(A)',
      order: `${BYLAWS} Part I §31(A) (the most points is champion) and Part XII §13(K) (ties)`,
      doubleRoundRobin: 'AAA girls varsity soccer schedule 2026-27 (double round robin: 10 league games each in Division I, 12 in Division II)',
      overtime: `${BYLAWS} Part XII §13 (the soccer bylaw provides no overtime for a league game) and Part I §31(A) (a tie scores 1 point), so a level game stands as a tie`,
      coChampions: `${BYLAWS} Part I §31(C) (teams tied for first are co-champions; where all of them enter the playoffs, the AAA recognizes the playoff winner as champion)`,
      stages: {
        'head-to-head': `${BYLAWS} Part XII §13(K)(1-2) (the regular-season winner between two teams; the record among three or more)`,
        'coin-flip': `${BYLAWS} Part XII §13(K)(1-6) (the goal difference between the tied teams, capped at 4 a game, the records against the teams above and below, against the other division, then a drawing — we compute none of these, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— AAA Bylaws §13(K) settles it by capped goal difference, the records against other teams, then a drawing',
  },
  postseason: {
    kind: 'unbracketed-tournament',
    name: 'AAA/CIF San Francisco City Section playoffs',
    qualifiers: 7,
    qualifiersByDivision: { 'aaa-d1': 5, 'aaa-d2': 2 },
    published: {
      field: 'Division I’s top five and Division II’s top two',
      format: 'Round I at the higher seeds Mon Feb 22 (Division I’s No. 1 waits for the semifinals), semifinals Wed Feb 24 and the City Championship Sat Feb 27 at Negoesco Stadium, University of San Francisco',
    },
    sourceLabel: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)',
    ladder: [
      { divisions: ['aaa-d1'], places: [1, 5], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top five in Division I — the AAA/CIF San Francisco City Section playoffs (the AAA’s 2026-27 schedule)' },
      { divisions: ['aaa-d1'], places: [6, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '6th in Division I — no playoff place' },
      { divisions: ['aaa-d2'], places: [1, 2], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top two in Division II — the City playoffs’ bottom two seeds (Bylaws Part XII §13(C))' },
      { divisions: ['aaa-d2'], places: [3, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '3rd or lower in Division II — no playoff place' },
    ],
    dates: { first: '2027-02-22', last: '2027-02-27' },
    citations: {
      qualification: `${BYLAWS} Part XII §13(C) (no more than half the league advances, Division II’s top two taking the bottom two seeds) and the AAA’s 2026-27 girls soccer schedule (Division I’s top five, seeds 1 to 5)`,
      format: 'AAA girls varsity soccer schedule 2026-27 (a seven-team bracket: Round I Feb 22, semifinals Feb 24, the City Championship Feb 27 at Negoesco Stadium)',
      seeding: 'AAA girls varsity soccer schedule 2026-27 (D1 #5 at D1 #4, D2 #1 at D1 #3, D2 #2 at D1 #2; semifinals: the winners of the last two meet, and D1 #1 hosts the winner of the first)',
      eligibility: `${BYLAWS} Part I §27(I) (a playoff game is played at the higher seed’s site or a neutral one) and Part XII §13(G) (a player must have played one regular-season game)`,
      noFurtherPath: 'The City playoffs end the AAA’s season; the CIF NorCal Regional playoffs follow from Mar 2, and this site does not cover them',
    },
    site: null,
    streams: [],
    admission: null,
    note: 'The AAA/CIF San Francisco City Section playoffs take Division I’s top five and Division II’s top two: Round I at the higher seeds Mon Feb 22, with Division I’s champion waiting for the semifinals Wed Feb 24, and the City Championship Sat Feb 27 at Negoesco Stadium, University of San Francisco. This site draws no bracket for it; each playoff game is listed as MaxPreps posts it.',
    bracket: null,
    sourceUrl: SFS_PLAYOFF_DATES,
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2027-02-27' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2027-02-19', label: 'Last AAA league games' },
    { id: 'playoffs-start', date: '2027-02-22', label: 'City playoffs, Round I' },
    { id: 'final', date: '2027-02-27', label: 'City Championship, Negoesco Stadium' },
  ],
  officialChanges: null,
};
