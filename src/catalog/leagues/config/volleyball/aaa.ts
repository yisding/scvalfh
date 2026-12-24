/**
 * The Academic Athletic Association (the AAA), the San Francisco Section's one league, girls volleyball 2026
 * (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=volleyball`). Its teams are src/catalog/teams/registry/volleyball/aaa.ts. Added with the PAL, the
 * SCCAL, the PCAL, the PSAL and the CCS independents at the owner's request (2026-12-13).
 *
 * Sources, all read 2026-12-13 (src/catalog/leagues/config/sfs-sources.ts names the Section's own):
 *  - "2026-2027 AAA/CIF SF City Section Girls Volleyball (Varsity) Schedule" (a Google Sheet linked from www.cifsf.org's
 *    Schedule & Dates page; AAA_SCHEDULE below): "Double Round Robin (Regular Season) + 6 Playoff Games (2 Byes) +
 *    Championship". Division 1 (Balboa, Galileo, ICA, Lincoln, Lowell, Mission, Washington): 12 matches a team, Tue
 *    Sep 1 to Fri Oct 23, 2026. Division 2 (Burton, CAL Academy, KIPP SF, Marshall, O'Connell, SFI, Sterne,
 *    Wallenberg): 14 matches a team, Wed Sep 2 to Wed Oct 21. No match between the divisions. RASOTA (Ruth Asawa SOTA)
 *    fields only a JV team this season. The sheet is not bundled: a league match is a match between two members of
 *    one division inside its league play (`classification: 'membership'`).
 *  - The Section's Bylaws (SFS_CONSTITUTION): Part XII §19 ("VOLLEYBALL (Revised, August 2025)": two divisions, a
 *    double round robin within each, §19(B)(1)(e); the girls' playoffs, §19(C): Division 1's top four seeded 1 to 4
 *    and Division 2's top two seeded 5 and 6, a first round, semifinals and a championship; the State CIF
 *    tournament, §19(K)), Part I §31(B) (standings by percentage), §28(B) (ties) and §31(C) (co-champions).
 *  - SFS_PLAYOFF_DATES: Round 1 Wed Oct 28 at the higher seeds, semifinals Fri Oct 30, and the City Championship Tue
 *    Nov 3 at 7:00 pm at City College of San Francisco.
 *  - The Section's standings (www.cifsf.org/standings/, read through the JSON the page draws them from): the 2026
 *    final tables, Lincoln 11-1 in Division 1 and Wallenberg 13-1 in Division 2.
 *  - MaxPreps' "Academic Athletic Association" girls volleyball league (team-context and standings): one table for
 *    both divisions, which leaves out CAL Academy (no MaxPreps volleyball team) and Sterne (a team in no league),
 *    and lists The Academy - San Francisco (Ruth Asawa SOTA's MaxPreps team) at 0-0. MaxPreps carries no league
 *    match of CAL Academy's or Sterne's, so neither is in the registry (DATA_QUALITY.notCovered says so), and the
 *    other Division 2 teams' records here lack their matches against those two.
 */

import type { LeagueConfig } from '../shape';
import { SFS_CONSTITUTION, SFS_CONSTITUTION_NAME, SFS_PLAYOFF_DATES, SFS_SCHEDULE_PAGE } from '../sfs-sources';

const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1dWBZC5vUx4Law3ikCArFCAk1Nf-O-RUIxhwlIndi4JU/edit';
const SFS_STANDINGS = 'https://www.cifsf.org/standings/';
const BYLAWS = SFS_CONSTITUTION_NAME;
const COMPUTED = 'This table is computed from the AAA’s own 2026 schedule.';
const note = (division: string, dates: string) =>
  `The AAA keeps its ${division} girls volleyball schedule in a Google Sheet it edits through the season, so this site does not copy it. A league match here is a match between two ${division} teams ${dates}, the dates of the schedule’s double round robin.`;
const D2_ROW = (name: string) =>
  `${name}, a Division 2 team in the AAA’s 2026 schedule (MaxPreps’ “Academic Athletic Association” is one table for both divisions, read 2026-12-13)`;

export const AAA_VOLLEYBALL_LEAGUE: LeagueConfig = {
  id: 'aaa', sectionId: 'sfs',
  name: 'Academic Athletic Association', shortName: 'AAA',
  cities: 'San Francisco',
  alignmentSource: 'its official schedule',
  officialUrl: SFS_SCHEDULE_PAGE,
  links: [
    { label: 'AAA girls varsity volleyball schedule (Google Sheet)', href: AAA_SCHEDULE },
    { label: 'AAA/CIF San Francisco City Section standings', href: SFS_STANDINGS },
    { label: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)', href: SFS_PLAYOFF_DATES },
    { label: `${BYLAWS} (Google Doc)`, href: SFS_CONSTITUTION },
  ],
  // si.com is not read for volleyball: no league slugs, no backfill.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote:
    'Division 2 also has CAL Academy (City Arts and Leadership Academy) and Sterne. MaxPreps carries none of their league matches, so they have no page here, and the other Division 2 teams’ records here leave out their matches against those two. Ruth Asawa SOTA fields only a JV team this season.',
  divisions: [
    {
      id: 'aaa-d1', leagueId: 'aaa', label: 'Division 1', searchAliases: ['AAA Division 1', 'AAA Division I', 'AAA D1'],
      // MaxPreps' one table for the league; its Division 2 rows and Ruth Asawa SOTA's 0-0 row are known extra rows.
      maxprepsLeagueId: '38894297-93c3-4e27-a7db-cc7d64c17e32',
      maxprepsName: 'Academic Athletic Association', maxprepsSlug: 'academic-athletic-association',
      expectedTeams: 7, gamesPerTeam: 12,
      leaguePlay: { first: '2026-09-01', last: '2026-10-23' },
      official: { mode: 'none', scheduleUrl: AAA_SCHEDULE, note: note('Division 1', 'from September 1 to October 23, 2026') },
      maxprepsTeamCount: 14, maxprepsMissing: [],
      maxprepsExtraRows: {
        'feb89b14-0af4-4872-92b0-428bb67d71ed': D2_ROW('Burton'),
        '6d0ef7d8-f13e-4931-a4d9-6e7c0db0b990': D2_ROW('KIPP SF College Prep'),
        '5d645474-afc8-430b-8723-3dad06ef8854': D2_ROW('Marshall'),
        '86208533-284d-4eff-a8c1-eefe598e3a10': D2_ROW('O’Connell'),
        '26181128-698f-4d19-aee1-083d0b762ec5': D2_ROW('San Francisco International'),
        'feef61ab-6a43-442c-8d86-75512d7fadf6': D2_ROW('Wallenberg'),
        '74050c39-4859-4770-8b9d-6bb15829471d': 'Ruth Asawa SOTA (MaxPreps’ The Academy - San Francisco), which fields only a JV girls volleyball team in 2026 (MaxPreps’ “Academic Athletic Association”, read 2026-12-13: 0-0)',
      },
      reportedTrust: 'records-only',
      knownCause: `MaxPreps keeps one table for both AAA divisions, and its records there count matches this site does not (they appear to include the City playoffs), so a Division 1 team’s league record there can differ from ours. ${COMPUTED}`,
      home: { miniRows: 5, lineAfter: 4, lineLabel: 'Playoff line' },
      ladderLine: { after: 4, label: 'Playoff line' },
    },
    {
      id: 'aaa-d2', leagueId: 'aaa', label: 'Division 2', searchAliases: ['AAA Division 2', 'AAA Division II', 'AAA D2'],
      // MaxPreps' one AAA table is configured on Division 1 (its rows here are that division's extra rows), so this
      // division requests none and every member is one it omits.
      maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null,
      // The AAA's Division 2 has eight teams; MaxPreps carries no league match of CAL Academy's or Sterne's (the
      // league's membershipNote), so the registry holds six and none plays fourteen matches that this site can see.
      expectedTeams: 6, gamesPerTeam: null,
      leaguePlay: { first: '2026-09-02', last: '2026-10-21' },
      official: { mode: 'none', scheduleUrl: AAA_SCHEDULE, note: note('Division 2', 'from September 2 to October 21, 2026') },
      maxprepsTeamCount: 0,
      maxprepsMissing: ['burton', 'kipp-sf', 'marshall-sf', 'oconnell', 'sf-international', 'wallenberg'],
      maxprepsExtraRows: {},
      reportedTrust: 'records-only',
      knownCause: `MaxPreps keeps one table for both AAA divisions (this site compares it with Division 1), so Division 2 has no MaxPreps table of its own. MaxPreps also carries none of CAL Academy’s or Sterne’s matches, so the records here leave out every match against them: the AAA’s own table (cifsf.org) is the complete one. ${COMPUTED}`,
      home: { miniRows: 3, lineAfter: 2, lineLabel: 'Playoff line' },
      ladderLine: { after: 2, label: 'Playoff line' },
    },
  ],
  rules: {
    // Part I §31(B): standings of a round-robin league whose matches cannot end level are by percentage, the share of
    // matches won.
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'division',
    // A match between two members of one division inside its league play counts. The postseason opens after
    // Division 1's last league day (Fri Oct 23).
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2026-10-24', leagueGameOverrides: [],
    matcher: 'two-phase',
    // §28(B): the regular-season winner between two teams, the record among three or more, then the records against
    // the teams above and below on the ladder (and for volleyball, §28(B)(8)(g), the games won and lost among three
    // or more), then lots. Only the first two are computed; a tie that reaches the later steps stays level.
    tiebreaks: { default: ['head-to-head', 'coin-flip'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: `${BYLAWS} Part I §31(B) (round-robin standings not decided on points are by percentage: matches won over matches played)`,
      pointsShort: 'AAA Bylaws §31(B)',
      order: `${BYLAWS} Part I §31(B) (the highest percentage is champion) and §28 (ties)`,
      doubleRoundRobin: `${BYLAWS} Part XII §19(B)(1)(e) and the AAA girls varsity volleyball schedule 2026 (a double round robin within each division: 12 league matches each in Division 1, 14 in Division 2)`,
      overtime: 'National Federation rules (Part XI §2): a varsity match is the best of five sets, so no match ends level',
      coChampions: `${BYLAWS} Part I §31(C) (teams tied for first are co-champions; where all of them enter the playoffs, the AAA recognizes the playoff winner as champion)`,
      stages: {
        'head-to-head': `${BYLAWS} Part I §28(B)(1-2) (the regular-season winner between two teams; the record among three or more)`,
        'coin-flip': `${BYLAWS} Part I §28(B)(3-8) (the records against the teams above and below on the ladder, for volleyball the games won less games lost among three or more, then a selection by lot — we compute none of these, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— AAA Bylaws §28 settles it by the records against the teams above and below, then by lot',
  },
  postseason: {
    kind: 'unbracketed-tournament',
    name: 'AAA/CIF San Francisco City Section playoffs',
    qualifiers: 6,
    qualifiersByDivision: { 'aaa-d1': 4, 'aaa-d2': 2 },
    published: {
      field: 'Division 1’s top four and Division 2’s top two',
      format: 'Round 1 at Division 1’s No. 3 and No. 4 Wed Oct 28 (Division 1’s top two wait for the semifinals), semifinals Fri Oct 30 and the City Championship Tue Nov 3 at City College of San Francisco',
    },
    sourceLabel: 'AAA/CIF San Francisco City Section playoff dates (Google Sheet)',
    ladder: [
      { divisions: ['aaa-d1'], places: [1, 4], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top four in Division 1 — the AAA/CIF San Francisco City Section playoffs, seeds 1 to 4 (Bylaws Part XII §19(C)(2)(a))' },
      { divisions: ['aaa-d1'], places: [5, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '5th or lower in Division 1 — no playoff place' },
      { divisions: ['aaa-d2'], places: [1, 2], status: 'tournament', label: 'City playoffs',
        phrase: 'the City playoffs', badge: 'Playoffs',
        legend: 'Top two in Division 2 — the City playoffs’ seeds 5 and 6 (Bylaws Part XII §19(C)(2)(b))' },
      { divisions: ['aaa-d2'], places: [3, 99], status: 'below-line', label: 'Below the playoff line',
        phrase: 'below the playoff line', badge: 'Out',
        legend: '3rd or lower in Division 2 — no playoff place' },
    ],
    dates: { first: '2026-10-28', last: '2026-11-03' },
    citations: {
      qualification: `${BYLAWS} Part XII §19(C)(2) (Division 1’s top four and Division 2’s top two)`,
      format: `${BYLAWS} Part XII §19(C)(1) and (5) and the AAA/CIF San Francisco City Section playoff dates (a first round Oct 28, semifinals Oct 30, the City Championship Nov 3 at City College of San Francisco)`,
      seeding: `${BYLAWS} Part XII §19(C)(3-4) (Division 1 #3 hosts Division 2 #2 and #4 hosts Division 2 #1; in the semifinals Division 1 #1 hosts the winner of #4 v Division 2 #1, and #2 the other winner)`,
      eligibility: `${BYLAWS} Part I §27(I) (a playoff match is played at the higher seed’s site or a neutral one)`,
      noFurtherPath: `The City playoffs end the AAA’s season; its teams go on to the CIF NorCal Regional playoffs from Nov 10 under the State CIF’s qualification rules (${BYLAWS} Part XII §19(K)), which this site lists as MaxPreps posts them`,
    },
    site: null,
    streams: [],
    admission: null,
    note: 'The AAA/CIF San Francisco City Section playoffs take Division 1’s top four and Division 2’s top two: a first round at Division 1’s No. 3 and No. 4 Wed Oct 28, with Division 1’s top two waiting for the semifinals Fri Oct 30, and the City Championship Tue Nov 3 at City College of San Francisco. This site draws no bracket for it; each playoff match is listed as MaxPreps posts it.',
    bracket: null,
    sourceUrl: SFS_PLAYOFF_DATES,
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2026-11-03' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-23', label: 'Last AAA league matches' },
    { id: 'playoffs-start', date: '2026-10-28', label: 'City playoffs, Round 1' },
    { id: 'final', date: '2026-11-03', label: 'City Championship, City College of San Francisco' },
  ],
  officialChanges: null,
};
