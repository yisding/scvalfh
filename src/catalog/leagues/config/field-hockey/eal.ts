/** The EAL (Northern Section): its LeagueConfig (docs/LEAGUE-RULES.md), listed in LEAGUES by src/catalog/leagues/leagues.ts. */

import { NS_GUIDELINES_URL } from '../sections';
import type { LeagueConfig } from '../shape';

const NS_FH = 'CIF Northern Section Field Hockey Guidelines 2026-28';
// NS_GUIDELINES_URL (above) is the same document's PDF.

export const EAL: LeagueConfig = {
  id: 'eal', sectionId: 'ns',
  name: 'Eastern Athletic League', shortName: 'EAL',
  cities: 'Chico, Corning, Susanville, Davis and Fair Oaks',
  alignmentSource: 'MaxPreps’ table and league flag',
  officialUrl: 'https://www.cifns.org/sports/fh/index',
  links: [
    { label: 'CIF Northern Section field hockey', href: 'https://www.cifns.org/sports/fh/index' },
    { label: 'Northern Section Field Hockey Guidelines 2026-28 (PDF)', href: NS_GUIDELINES_URL },
  ],
  sblive: { leagueSlugs: ['4190-eastern-athletic'], backfill: true },
  officialCodes: {},
  officialNames: {},
  // Red Bluff is still a 0-0-0 row in MaxPreps' table but is not fielding a varsity team in 2026 (Wilcox/York precedent).
  withdrawnNames: ['Red Bluff', 'RED BLUFF', 'Red Bluff High School', 'Red Bluff Spartans', 'Red Bluff Union High School'],
  membershipNote: 'Chico, Corning, Lassen and Pleasant Valley are Northern Section schools; Davis and Bella Vista are Sac-Joaquin Section schools that play field hockey in the EAL.',
  divisions: [
    {
      // One division (Guidelines §I: "All participating schools are considered to be in the same division").
      id: 'eal', leagueId: 'eal', label: 'EAL', searchAliases: ['Eastern Athletic', 'Eastern Athletic League'],
      maxprepsLeagueId: '60959b47-b0cf-4d7d-b054-d8ea140870ef',
      maxprepsName: 'Eastern Athletic', maxprepsSlug: 'eastern-athletic',
      expectedTeams: 6, gamesPerTeam: 10,
      leaguePlay: { first: '2026-08-24', last: '2026-10-28' },
      // No league or Section schedule exists. The umpires' grid is NOT official and is never linked or bundled.
      official: {
        mode: 'none',
        note: 'The EAL publishes no schedule or standings document of its own. Its league games are the games MaxPreps marks as league games; on Oct 4 all 30 of them matched, by date and home side, the 2026 league grid posted on the EAL/SRL umpires’ site (fieldhockeyumpires.org).',
      },
      // MaxPreps lists 7 rows: the six members plus Red Bluff (7 + 0 − 1 = 6).
      maxprepsTeamCount: 7, maxprepsMissing: [],
      maxprepsExtraRows: {
        '4d3da788-bbe2-4ab9-b854-d95aa9786cda': 'Red Bluff: a 0-0-0 row with no games; not fielding a varsity team in 2026',
      },
      reportedTrust: 'records-only',
      knownCause: 'MaxPreps orders the EAL table by winning percentage; the EAL decides its title on points (Northern Section Field Hockey Guidelines §VII.C.2) and publishes no standings, so MaxPreps’ places can differ from ours. MaxPreps also lists Red Bluff, which is not fielding a varsity team in 2026.',
      home: { miniRows: 6, lineAfter: null, lineLabel: null },
      // Every team is inside the Super Regional's top six, so there is no line to draw.
      ladderLine: null,
    },
  ],
  rules: {
    points: { win: 3, tie: 1, loss: 0 }, orderBy: 'points', orderScope: 'title', gamesWord: 'league',
    // No official document: MaxPreps' league flag, as for SCVAL. 5 = the 2025 EAL tournament's contestType.
    classification: 'contest-type', excludeContestTypes: [2, 4, 5],
    postseasonFrom: '2026-10-30', leagueGameOverrides: [],
    matcher: 'two-phase',
    // The Guidelines use points only for the title and break no tie in the league table; a tie for
    // first means co-champions (§VII.C).
    tiebreaks: { default: ['no-rule'] },
    multiTeam: 'partition-restart', h2hUnmet: 'skip', drawNumbers: null, leagueOvertime: 'shootout',
    citations: {
      points: `${NS_FH} §VII.C.2 (to decide the league championship: 3 points for a win, 1 for a tie, 0 for a loss)`,
      pointsShort: 'NS Guidelines §VII.C.2',
      order: `${NS_FH} §VII.C.2 (points decide the league championship; the Guidelines give no rule for ordering the league table — the §III.E.1 Super Regional seeding criteria are not applied here — so this site orders the whole table by the same points)`,
      doubleRoundRobin: `${NS_FH} §III.A.1 (double round robin; in 2026 six teams play ten league games each)`,
      overtime: `${NS_FH} §VII.E.4 (varsity: a 10-minute sudden-victory period, then 1 v 1s until there is a winner, so a league game cannot end level)`,
      coChampions: `${NS_FH} §VII.C (“In the case of a tie, duplicate awards will be given”)`,
      stages: {
        'no-rule': 'The Northern Section’s Field Hockey Guidelines break no tie in the league table: a tie for first means co-champions (§VII.C), and the Super Regional seeding criteria (§III.E.1) are the coaches’ to apply, so this tie is left as it is',
      },
    },
    coChampionsLabel: 'EAL co-champions',
    unresolvedSuffix: '',
  },
  postseason: {
    kind: 'unbracketed-tournament', name: 'Super Regional', qualifiers: 6,
    dates: { first: '2026-10-30', last: '2026-10-31' },
    ladder: [
      { divisions: '*', places: [1, 6], status: 'tournament', label: 'Super Regional place',
        phrase: 'a Super Regional place', badge: 'Top 6', legend: 'Places 1-6 — the Super Regional, Oct 30-31 (the top six qualify)' },
      { divisions: '*', places: [7, 99], status: 'below-line', label: 'Outside the top six',
        phrase: 'outside the top six', badge: 'Below line', legend: '7th or lower — outside the Super Regional’s top six' },
    ],
    citations: {
      qualification: `${NS_FH} §III.E.1 and §IV (the top six EAL/SRL schools compete; varsity only)`,
      format: `${NS_FH} §IV (“The format will be determined at the preseason tournament meeting”; none is published)`,
      seeding: `${NS_FH} §III.E.1 (“Seeding will be based on League record, Head-to-Head Goal differential (Capped at six (6) per game, Goal against, Coin flip.”) — quoted as written; this site does not apply it`,
      eligibility: `${NS_FH} §VII.J (a school without all its scores reported by noon the day after the last contest of the season is not eligible for the playoffs)`,
      noFurtherPath: `${NS_FH} §V and §VI (NorCal and State qualification: “Not Applicable”)`,
    },
    // The Section's page is unreachable (CloudFront 403, 2026-10-29); the NFHS Network's CIFNS field hockey page lists
    // "2026 CIFNS Field Hockey Postseason Tournament - Part 1" (8:30 AM PDT) and "- Part 2" (1:30 PM PDT) at Pleasant
    // Valley High School, Chico, on Sat Oct 31, both created 2026-10-27; nothing lists a game on Fri Oct 30, so the
    // official Oct 30-31 window stays and the site is attributed to the listing. The umpires' grid (not official) says
    // "Oct 31 Sat Super Regional". 2025's was at Pleasant Valley on Sat Nov 1 (NFHS "2025 CIFNS Field Hockey Regional").
    site: {
      label: 'Pleasant Valley High School, Chico',
      day: '2026-10-31',
      basis: 'the NFHS Network’s CIFNS listing',
      url: 'https://www.nfhsnetwork.com/associations/cifns/field-hockey',
    },
    streams: [
      { label: 'Part 1, Sat Oct 31, 8:30 AM PT', href: 'https://www.nfhsnetwork.com/events/pleasant-valley-high-school-chico-ca/gam320ba3745d' },
      { label: 'Part 2, Sat Oct 31, 1:30 PM PT', href: 'https://www.nfhsnetwork.com/events/pleasant-valley-high-school-chico-ca/gamf48300713a' },
    ],
    admission: `There is no admission fee (${NS_FH}, Game Management §VII).`,
    // Past tense from 2026-11-03: the Super Regional was played on Sat Oct 31 (MaxPreps lists both games, the second
    // "Super regional championship"), so the note reads as a finished event.
    note: 'The Northern Section’s field hockey postseason was the Super Regional, on Sat Oct 31: all six EAL teams played, the top two with byes into the semifinals. The first round and one semifinal were at Chico High School and Pleasant Valley High School; the rest of the day was at Pleasant Valley. MaxPreps lists two of its seven games, so the others are shown from the day’s game schedule, with the winner where a source names one and no score where none is published. There was no admission fee. There is no NorCal or State path.',
    // The day's game schedule (a Google Sheet headed "10/31/2026 games", given by the owner on 2026-11-14; home is
    // listed first). The pairing numbers it prints (3v6, 4v5) are not shown: the site names no seed for the event.
    bracket: {
      source: {
        label: 'Super Regional game schedule (Google Sheet)',
        url: 'https://docs.google.com/spreadsheets/d/110pWPbVlFahEQNPYEvQkd_ColS3kDTEQS5uI87v9s8k/edit?gid=0#gid=0',
        retrievedOn: '2026-11-14',
      },
      games: [
        { id: 'r1-a', round: 'first-round', date: '2026-10-31', time: '08:30', venue: 'Chico High School', home: { team: 'chico' }, away: { team: 'corning' } },
        { id: 'r1-b', round: 'first-round', date: '2026-10-31', time: '08:30', venue: 'Pleasant Valley High School', home: { team: 'lassen' }, away: { team: 'bella-vista' } },
        { id: 'sf-a', round: 'semifinal', date: '2026-10-31', time: '10:00', venue: 'Chico High School', home: { team: 'davis' }, away: { winnerOf: 'r1-a' } },
        { id: 'sf-b', round: 'semifinal', date: '2026-10-31', time: '10:00', venue: 'Pleasant Valley High School', home: { team: 'pleasant-valley' }, away: { winnerOf: 'r1-b' } },
        { id: 'fifth', round: 'fifth-place', date: '2026-10-31', time: '12:30', venue: 'Pleasant Valley High School', home: { loserOf: 'r1-a' }, away: { loserOf: 'r1-b' } },
        { id: 'third', round: 'third-place', date: '2026-10-31', time: '13:30', venue: 'Pleasant Valley High School', home: { loserOf: 'sf-a' }, away: { loserOf: 'sf-b' } },
        { id: 'final', round: 'final', date: '2026-10-31', time: '14:30', venue: 'Pleasant Valley High School', home: { winnerOf: 'sf-b' }, away: { winnerOf: 'sf-a' } },
      ],
    },
    sourceUrl: NS_GUIDELINES_URL,
  },
  phases: [
    { phase: 'regular', through: 'league-play' },
    { phase: 'tournament', through: '2026-10-31' },
  ],
  keyDates: [
    { id: 'league-play-ends', date: '2026-10-28', label: 'Last EAL league games' },
    { id: 'super-regional', date: '2026-10-30', label: 'Super Regional, Oct 30–31 (games listed Sat Oct 31 at Pleasant Valley, Chico)' },
  ],
  officialChanges: null,
};
