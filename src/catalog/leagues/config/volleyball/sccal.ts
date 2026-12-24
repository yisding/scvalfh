/**
 * The Santa Cruz Coast Athletic League (CCS), girls volleyball 2026 (src/catalog/leagues/leagues.ts, `SCVAL_SPORT=volleyball`). Its
 * teams are src/catalog/teams/registry/volleyball/sccal.ts. Added with the PAL, the PCAL, the PSAL, the AAA and the CCS independents
 * at the owner's request (2026-12-13).
 *
 * Sources, all read 2026-12-13 (none prints a revision date; the dates given are the server's Last-Modified):
 *  - SCCAL Article XLV – Boys and Girls Volleyball (BYLAWS below; 31 Jul 2024), the Policy Section "SCCAL Automatic
 *    Qualifiers to CCS" (POLICY; 31 Jul 2024) and "SCCAL Tournaments Format" (TOURNAMENT; 31 Jul 2024), all linked
 *    from sccal.org/constitution-and-sport-by-laws/. Sections cited as the documents number them.
 *  - "SCCAL 2026-27 Girls Volleyball (7 teams)", linked from sccal.org/sports-schedules/ (1 Jun 2026): a double round
 *    robin of twelve matches a team on Tuesdays and Thursdays, Tue Sep 8 to Thu Oct 22, 2026, then the SCCAL tournament
 *    (Mon Oct 26 to Wed Oct 28, the top six: sccal.org/sccal-tournaments/) and the CCS seeding meeting Thu Oct 29.
 *  - The CCS's League Placement and Classification by Sport 2026-27 ("Updated: 9/29/2026"): the same seven schools,
 *    Mt. Madonna among them (it fields no girls soccer or boys basketball team).
 *  - MaxPreps' "Santa Cruz Coast" girls volleyball league (leagues/{id}/v1 and its standings): the same seven, with 40
 *    of the schedule's 42 league matches (Scotts Valley shows ten).
 *  - The league's 2026-27 champions page (sccal.org/2024-25-fall-sccal-league-champions/): girls volleyball, Harbor.
 *    The league publishes no standings.
 */

import type { LeagueConfig } from '../shape';

const SCCAL_SITE = 'https://sccal.org/';
const SCCAL_SCHEDULES = 'https://sccal.org/sports-schedules/';
const SCCAL_BYLAWS_PAGE = 'https://sccal.org/constitution-and-sport-by-laws/';
const SCCAL_TOURNAMENTS = 'https://sccal.org/sccal-tournaments/';
const SCCAL_VOLLEYBALL_SCHEDULE = 'https://sccal.org/wp-content/uploads/pdf/2026-2027-SCCAL-Girls-Volleyball.pdf';
const SCCAL_VOLLEYBALL_BYLAWS = 'https://sccal.org/wp-content/uploads/pdf/ARTICLE-XLV-BG-Volleyball.pdf';
// The article is titled “Boys and Girls Volleyball”; the site names no other program (scripts/checks/lib/copy/other-sport-words.ts).
const BYLAWS = 'SCCAL Article XLV – Volleyball';
const POLICY = 'SCCAL Policy Section, Automatic Qualifiers to CCS';
const TOURNAMENT = 'SCCAL Policy Section, Tournaments Format';

export const SCCAL_VOLLEYBALL_LEAGUE: LeagueConfig = {
  id: 'sccal', sectionId: 'ccs',
  name: 'Santa Cruz Coast Athletic League', shortName: 'SCCAL',
  cities: 'Santa Cruz County and Watsonville',
  alignmentSource: 'its official schedule',
  officialUrl: SCCAL_SITE,
  links: [
    { label: 'SCCAL schedules', href: SCCAL_SCHEDULES },
    { label: 'SCCAL girls volleyball schedule (PDF)', href: SCCAL_VOLLEYBALL_SCHEDULE },
    { label: 'SCCAL volleyball by-laws (Article XLV, PDF)', href: SCCAL_VOLLEYBALL_BYLAWS },
    { label: 'SCCAL tournaments', href: SCCAL_TOURNAMENTS },
    { label: 'SCCAL constitution, by-laws and policies', href: SCCAL_BYLAWS_PAGE },
  ],
  // si.com is not read for volleyball: no league slugs, no backfill.
  sblive: { leagueSlugs: [], backfill: false },
  officialCodes: {},
  officialNames: {},
  withdrawnNames: [],
  membershipNote: null,
  divisions: [
    {
      id: 'sccal', leagueId: 'sccal', label: 'SCCAL', searchAliases: ['Santa Cruz Coast Athletic League', 'Santa Cruz Coast'],
      maxprepsLeagueId: '387f9dc6-804c-46b7-8aea-e1d7f6625fbc',
      maxprepsName: 'Santa Cruz Coast', maxprepsSlug: 'santa-cruz-coast',
      expectedTeams: 7, gamesPerTeam: 12,
      leaguePlay: { first: '2026-09-08', last: '2026-10-22' },
      official: {
        mode: 'none', scheduleUrl: SCCAL_VOLLEYBALL_SCHEDULE,
        note: 'The SCCAL publishes its girls volleyball schedule as a PDF on sccal.org, and this site does not copy it. A league match here is a match between two SCCAL teams from September 8 to October 22, 2026, the dates of the schedule’s double round robin; the SCCAL tournament that follows is not league play.',
      },
      maxprepsTeamCount: 7, maxprepsMissing: [], maxprepsExtraRows: {}, reportedTrust: 'records-only', knownCause: null,
      home: { miniRows: 3, lineAfter: 1, lineLabel: 'Automatic-berth line' },
      ladderLine: { after: 1, label: 'Automatic-berth line' },
    },
  ],
  rules: {
    // "The league champion is the team with the best record in SCCAL play" (§E.1): a win is one and nothing else
    // counts, ordered on the share of league matches won.
    points: { win: 1, tie: 0, loss: 0 }, orderBy: 'win-pct', orderScope: 'table', gamesWord: 'league',
    // A match between two of the seven inside league play counts; members also meet in tournaments, which MaxPreps
    // types 2 (tournament). The postseason opens with the SCCAL tournament on Mon Oct 26.
    classification: 'membership', excludeContestTypes: [2, 4], postseasonFrom: '2026-10-26', leagueGameOverrides: [],
    matcher: 'two-phase',
    // BYLAWS §K.2.b.i steps 1-4, the article's own list; the coin toss is not computed, so a tie that reaches it stays level.
    tiebreaks: { default: ['head-to-head', 'record-vs-placed', 'coin-flip'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'none',
    citations: {
      points: `${BYLAWS} §E.1 (“The league champion is the team with the best record in SCCAL play”)`,
      pointsShort: 'SCCAL Art. XLV §E.1',
      order: `${BYLAWS} §E.1 (the best record in SCCAL play) and ${TOURNAMENT} §1.a (the other places by their finish in the regular season)`,
      doubleRoundRobin: 'SCCAL 2026-27 girls volleyball schedule (double round robin: 12 league matches each)',
      overtime: `${BYLAWS} §C.4 (“Matches will be 3 out of 5 for Varsity”, rally scoring, so no match ends level)`,
      coChampions: `${BYLAWS} §E.1 and §K.1 (teams with the same SCCAL record are co-champions; the tournament champion is not a league co-champion, §E.3.b)`,
      stages: {
        'head-to-head': `${BYLAWS} §K.2.b.i step 1 (“Head-to-head competition against each other”)`,
        'record-vs-placed': `${BYLAWS} §K.2.b.i steps 2-3 (head-to-head competition against the league finishers above, then against the remaining league finishers in descending order)`,
        'coin-flip': `${BYLAWS} §K.2.b.i step 4 (a coin toss, or a drawing for three or more teams, by the League Commissioner — we do not compute it, so the teams stay level)`,
      },
    },
    coChampionsLabel: 'Co-champions',
    unresolvedSuffix: '— SCCAL Article XLV §K.2.b settles it by a coin toss or a drawing',
  },
  postseason: {
    kind: 'ccs-ladder', autoBerths: 2,
    citation: `${BYLAWS} §E.2-3 and §K.2.a (the regular season champion is the league’s #1 seed for the CCS playoffs, and the end-of-season SCCAL tournament’s winner takes the 2nd automatic berth; if the champion also wins it, the second-place team does; ${POLICY} §1.a-b says the same for every sport with a tournament) and ${TOURNAMENT} §1.a.iv (with seven teams, the 7th-place team does not play in the tournament)`,
    ladder: [
      { divisions: ['sccal'], places: [1, 1], status: 'aq', label: 'League’s #1 CCS seed',
        phrase: 'the league’s #1 CCS seed', badge: '#1 seed', legend: 'League champion — the SCCAL’s #1 seed to the CCS' },
      { divisions: ['sccal'], places: [2, 6], status: 'play-in', label: 'SCCAL tournament',
        phrase: 'the SCCAL tournament for the league’s 2nd berth', badge: 'Tournament',
        legend: 'Places 2-6 — the SCCAL tournament (October 26-28) decides the league’s 2nd CCS berth; if the champion wins it, the 2nd-place team takes the berth' },
      { divisions: ['sccal'], places: [7, 99], status: 'no-aq-route', label: 'No automatic berth',
        phrase: 'no automatic berth', badge: 'No AQ',
        legend: '7th — not in the SCCAL tournament, so no automatic berth (at-large is the CCS committee’s call)' },
    ],
    pairings: [],
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'playoffs', through: '2026-11-07' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-22', label: 'Last SCCAL league matches' },
    { id: 'ccs-seeding', date: '2026-10-29', label: 'CCS seeding meeting' },
  ],
  officialChanges: null,
};
