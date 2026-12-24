/**
 * Everything /teams/[slug] needs, derived once per page (the /teams index is teams-index-view.ts; the team's
 * pending pairing, next official fixture and Last/Next predicates are team-schedule.ts).
 *
 * The page reads the snapshot ONLY through src/store/season/snapshot.ts and every printed score comes from
 * src/domain/games/score's renderScore (the form chips' `0–7`) or src/site/shared/games/describe-game's describeGame —
 * nothing here PRINTS `game.home.score`. The only arithmetic in this file is counting
 * fixtures and finding the games either side of "today", and "today" is always
 * `localDateKey(snapshot.fetchedAt)` (getToday()), never Date.now(), so the build is
 * reproducible (BUILD-BRIEF).
 */

import { getGames, getOfficialFixtures } from '../../../store/season/games';
import { getHeadToHead } from '../../../store/season/head-to-head';
import { getStandingContext, getStandingFor, type StandingContext } from '../../../store/season/standings';
import { getTeamForm, type FormGame } from '../../../store/season/team-form';
import { getTeams } from '../../../store/season/teams';
import { getToday } from '../../../store/season/snapshot';
import { getLeagueTournament, isPlayoffPictureReady } from '../../../store/season/postseason';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { getTeamPostseasonLine, type TeamPostseasonLine } from '../playoffs/team-postseason-line';
import { SPORT_TIEBREAK_TAG } from '../../../catalog/sports/deciders';
import { dateSpan, monthDay, shortDate, timeOfDayPT } from '../../../core/dates';
import { ordinal } from '../../../core/words';
import { recordString } from '../../../domain/games/record-words';
import { renderScore, sideOutcome } from '../../../domain/games/score';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { mapsSearchHref } from '../../words/maps-search-href';
import { noMoreGamesSentence } from '../../words/no-more-games';
import { gameHref } from '../../../domain/games/game-id';
import { ccsLastDay, requireCcs } from '../../../catalog/leagues/config/sections';
import { SDS_BRACKETS_FILE } from '../../../store/postseason/sds-brackets-file';
import type { LeagueRules, PostseasonConfig } from '../../../catalog/leagues/config/shape';
import { getDivision, getLeague, getRegion, regionOf, sectionOf } from '../../../catalog/leagues/leagues';
import { divisionHeading, standingsLabel } from '../../../catalog/leagues/league-names';
import { pairingWindow, leaguePlayEnds } from '../../../catalog/leagues/league-rules';
import { pinLabel } from '../../words/pin-label';
import { pairingsHref } from '../../../domain/postseason/postseason-kind';
import { outcomesFor, pairingDatesLabel } from '../../../domain/standings/ladder';
import type { DivisionId, LeagueId, SectionId, TeamSlug } from '../../../model/ids';
import type { Game, OfficialFixture, Outcome, Record3 } from '../../../model/game';
import type { LeagueTournamentProjection } from '../../../model/postseason';
import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import { gameAddress } from '../../../store/season/venue';
import { getEloBoardForTeam } from '../leaders/elo-board';
import { getBracketPlace } from '../../shared/brackets/bracket-place';
import { winnerOf } from '../../../domain/postseason/game-winner';
import type { FormEntry } from '../../shared/games/FormStrip';
import { describeGame, tiebreakRuleOf } from '../../shared/games/describe-game';
import { maxPrepsLabel } from '../../words/maxpreps-label';
import { SPORT, SPORT_AUDIENCE } from '../../../catalog/sports/current';
import {
  fixtureOpponent,
  inOpenPairing,
  isPlayedBy,
  isUpcomingFrom,
  nextOfficialFixture,
  pendingPairingFor,
  playedPairing,
  type PendingPairing,
} from './team-schedule';

/** One opponent in this team's table that it has not beaten yet (DESIGN §3.7). */
export interface UnbeatenOpponent {
  slug: TeamSlug;
  name: string;
  shortName: string;
  /** League record against this opponent, from our point of view. */
  record: Record3;
  /** Games already played against them. */
  played: number;
  /** Remaining league meetings that are in the feed. */
  remaining: number;
  /** The next meeting's date key, when one is scheduled. */
  nextDate: string | null;
  /**
   * Official fixtures against them with no published contest, dated BEFORE today: the meeting's day
   * has passed and no source has its result. Never a result itself.
   */
  unreportedFixtures: number;
  /**
   * The earliest official fixture against them with no published contest dated today or later
   * (YYYY-MM-DD), or null. Not "unreported": its day has not come, and the fixture list marks it
   * Upcoming.
   */
  nextFixtureDate: string | null;
}

/**
 * The team page's Elo card (DESIGN §20): this team's rating from src/domain/ratings/ratings.ts, and its place on
 * /leaders' Elo board when the board lists it, read off that board so the two cannot disagree.
 */
export interface TeamEloView {
  /** Whole Elo points; null when the team has neither a final this season nor a start from last. */
  elo: number | null;
  /** This season's finals its rating counts: every final against one of the covered leagues' teams. */
  games: number;
  /** Rated from last season alone: no counted final yet this season. */
  preseason: boolean;
  /** Played this season, but fewer games than the Elo board's minimum, so not on the board yet. */
  provisional: boolean;
  /** The season the ratings start from ("2025-26"); null when every team starts at average. */
  seededFrom: string | null;
  /**
   * Whether THIS team started from its rating in `seededFrom`. False for a team with no counted
   * final last season against the five leagues' teams (a program new to the registry, or one
   * whose games then were all forfeits or unscored): it started at average, even when every other
   * team was seeded.
   */
  seeded: boolean;
  /** The Elo board's minimum games. */
  minGames: number;
  /** Its place in the board's top 10, as the board prints it; null when the board does not list it. */
  boardPlace: { rank: number; tied: boolean } | null;
  /**
   * Its region's board on /leaders (DESIGN-socal §2.3): `/leaders#elo-rating` for a NorCal team,
   * `/leaders#elo-rating-socal` for a SoCal one. The rating itself is from the one fit over every team.
   */
  boardHref: string;
  /** 'NorCal' | 'SoCal': whose board the place is on. */
  boardRegion: string;
  /** Every team the one fit covers (the registry: 102), for "on one scale with every covered team". */
  fitTeams: number;
}

/**
 * The Elo card for one team, read off its region's board as /leaders prints it (getEloBoardForTeam), so the
 * two cannot disagree.
 */
function teamElo(team: Team): TeamEloView {
  const slug = team.slug;
  const board = getEloBoardForTeam(team);
  const rating = board.ratingBySlug.get(slug);
  const row = board.board.rows.find((r) => r.team.slug === slug);
  const minGames = board.minimum.min;
  const games = rating?.games ?? 0;
  return {
    elo: rating?.elo ?? null,
    games,
    preseason: rating !== undefined && games === 0,
    provisional: rating !== undefined && games > 0 && games < minGames,
    seededFrom: board.seededFrom,
    seeded: rating?.seeded ?? false,
    minGames,
    boardPlace: row ? { rank: row.rank, tied: row.tied } : null,
    boardHref: `/leaders#${board.board.id}`,
    boardRegion: getRegion(regionOf(team.league)).shortName,
    fitTeams: getTeams().length,
  };
}

/** The league facts a team page writes into its copy, all from config (src/catalog/leagues/leagues.ts). */
export interface TeamLeagueCopy {
  id: LeagueId;
  /** 'SCVAL' */
  shortName: string;
  /** 'Santa Clara Valley Athletic League' */
  name: string;
  section: SectionId;
  postseasonKind: PostseasonConfig['kind'];
  /**
   * The name of the league's own postseason event ('MCAL tournament' is `${short} tournament`;
   * 'Super Regional' for an unbracketed league; 'San Diego Section playoffs'); null for a CCS ladder,
   * whose event is CCS's, and for a league with no postseason (the Sunset).
   */
  postseasonName: string | null;
  /** 'division' (SCVAL, BVAL) | 'league' (PCAL, MCAL, EAL): the noun for a game in this team's table. */
  gamesWord: 'division' | 'league';
  /**
   * How a game becomes a league game here (`rules.classification`): the official schedule, MaxPreps' league
   * flag ('contest-type': the EAL, the Sunset), or every game between two division members ('membership':
   * the San Diego leagues), so an empty league log says the right thing.
   */
  classification: LeagueRules['classification'];
  /** 'Article VI §1 (double round robin; …)' */
  doubleRoundRobin: string;
  /** The last official league date ('2026-10-28'). */
  leaguePlayEnds: string;
  /**
   * `The SCVAL league season ends Wed Oct 28 and the SCVAL crossover is Fri Oct 30.` — the end-of-season
   * sentence of TeamNextGame (SPEC §10.5).
   */
  seasonEndSentence: string;
  /**
   * `CCS seeds the field on Mon Nov 2; we list each CCS game as MaxPreps posts it.` | `We will list a playoff game as soon as MCAL posts the
   * bracket.` | `We will not guess a bracket: the Super Regional’s format and site are not published yet.`
   */
  bracketSentence: string;
}

export interface TeamPageView {
  team: Team;
  standing: Standing | undefined;
  league: TeamLeagueCopy;
  division: DivisionId;
  /** null for a single-division league (PCAL, MCAL, EAL): never rendered as a division label. */
  divisionHeading: string | null;
  /** `divisionHeading ?? league short`: what "of N in …" names. */
  scopeLabel: string;
  divisionSize: number;
  /** `Red-Tailed Hawks · MCAL · Mill Valley` | `Pirates · De Anza · SCVAL · San Jose` */
  identityLine: string;
  /** PinControl's accessible name, from src/site/words/pin-label.ts. */
  pinLabel: string;
  /** `/standings/<league>#<division>` */
  standingsHref: string;
  /** `SCVAL standings` (SectionHeader / the link draws the arrow). */
  standingsLabel: string;
  /** The division's official schedule (config); null when the league publishes none (`official.mode` 'none'). */
  officialScheduleUrl: string | null;
  /** false ⇒ every number renders as an em dash, never 0-0-0 (DESIGN §8). */
  hasResults: boolean;
  /** GP counted / scheduled, games left and the points ceiling (src/store/season/standings.ts §5.10). */
  context: StandingContext | undefined;
  /** getTeamPostseasonLine(slug): null for a team with no results (never placed by merit). */
  postseasonLine: TeamPostseasonLine | null;
  /** The status chip is accent only for a sole automatic berth or bye. */
  postseasonAccent: boolean;
  /** Games that count for this team's table (`countsFor !== null`), date order, played and scheduled. */
  leagueLog: Game[];
  /** Every other contest (non-league and postseason), date order — never interleaved with the league log (DESIGN §5.4). */
  nonLeagueLog: Game[];
  /** How many of `nonLeagueLog` are postseason games (crossover, play-in, tournament, CCS). */
  postseasonCount: number;
  /** getTeamForm().leagueGames — what MarginStrip takes. */
  marginEntries: FormGame[];
  /** The most recent game at or before today that has been played — final OR score-pending. */
  last: Game | null;
  /** The next scheduled, live or postponed contest at or after today. */
  next: Game | null;
  /** Official fixtures with no published contest. */
  officialFixtures: OfficialFixture[];
  leaguePlayed: number;
  /**
   * The league's scheduled count for this team (config gamesPerTeam); null for a league with no fixed
   * schedule (the Sunset), where every reader prints the bare count, never "of N".
   */
  leagueScheduled: number | null;
  unbeaten: UnbeatenOpponent[];
  /** Last five league finals, oldest first, each linking to its game page. */
  formEntries: FormEntry[];
  /** Everything the NEXT card prints, derived here so TeamNextGame stays presentational. */
  nextCard: NextCard;
  /** The Elo card under the stat tiles. */
  elo: TeamEloView;
  today: string;
}

/** The latest earlier final against the next opponent, worded from this team's side. */
export interface EarlierMeeting {
  contestId: string;
  outcome: Outcome;
  /** 'Earlier: lost 0–7 at home, Sep 10' */
  text: string;
}

/** One external link pill on the NEXT card. */
export interface NextChip {
  href: string;
  label: string;
}

/** The opponent half of the NEXT card, shared by the contest and the official-fixture branches. */
interface NextOpponent {
  /** 'Today · Fri Oct 2', 'Fri Oct 2' or 'Date TBA'. */
  dateLabel: string;
  versus: 'vs' | 'at';
  /** The registry team when the opponent is one of the site's teams; it draws the 32px monogram. */
  opponent: Team | undefined;
  /** `shortName` for a registry team, the source name for anyone else. */
  opponentName: string;
  /** '3-3-1 · 4th in El Camino' — registry opponents only, null for everyone else. */
  record: string | null;
}

export type NextCard =
  | (NextOpponent & {
      kind: 'game';
      game: Game;
      /** Venue name, 'Neutral site' or '<City>, CA' — or null when we cannot say honestly. */
      place: string | null;
      earlier: EarlierMeeting | null;
      /** Directions, NFHS stream, Tickets, MaxPreps game (box score once final): only links that exist. */
      chips: NextChip[];
      /**
       * A fixture from the league's official schedule dated BEFORE this game, which no source has
       * published as a contest. The fixture list marks it Upcoming, so the card names it rather
       * than let the page contradict itself; it does not take Next's place (a contest has a time
       * and a page). `timeLabel` is the league's published start ('4:00 PM PT'), when it gives one.
       */
      officialBefore: {
        dateLabel: string;
        timeLabel: string | null;
        versus: 'vs' | 'at';
        opponentName: string;
      } | null;
    })
  | (NextOpponent & { kind: 'official'; fixture: OfficialFixture })
  /** A CCS league's crossover or play-in the team is seated in that MaxPreps has not listed yet (pendingPairingFor). */
  | (NextOpponent & { kind: 'pairing'; pairing: PendingPairing })
  | {
      kind: 'none';
      /** 'No more games on Archbishop Mitty’s published schedule.' (noMoreGamesSentence; MyTeamCard prints the same words inline, keeping src/site/words/no-more-games out of its bundle). */
      heading: string;
      /** The league's end-of-season sentence (the team's own crossover or play-in, once played) and when the next game comes. */
      body: string;
    };

/** The empty Next card's sentences (TeamNextGame), from the league copy and the team's own played pairing. */
function noneCard(team: Team, league: TeamLeagueCopy): Extract<NextCard, { kind: 'none' }> {
  let seasonEnd = league.seasonEndSentence;
  const played = league.postseasonKind === 'ccs-ladder' ? playedPairing(team) : null;
  if (played) {
    // 'The SCVAL league season ended Wed Oct 28 and Archbishop Mitty played the SCVAL crossover Thu Oct 29.'
    const cut = seasonEnd.search(/ and the \S+ (crossover|play-in) (is|runs|was) /);
    const ended = cut < 0 ? seasonEnd.replace(/\.$/, '') : seasonEnd.slice(0, cut);
    seasonEnd = `${ended} and ${team.name} played ${played.word} ${shortDate(played.dateKey)}.`;
  }
  return { kind: 'none', heading: noMoreGamesSentence(team.name), body: `${seasonEnd} ${league.bracketSentence}` };
}

/** `of 8 in De Anza` | `of 9 in MCAL` — the words after the place ordinal. */
export function placeScope(divisionSize: number, scopeLabel: string): string {
  return `of ${divisionSize} in ${scopeLabel}`;
}

/**
 * The PLACE tile's sub-line. The tile's own value is the ordinal ('6th', or 'T-6th' with 'tied for
 * 6th' spoken when the team is level on points), so this one completes that sentence: 'of 8 in De
 * Anza'. The tie lives in the value, as it does on the identity card above ('T-7th of 8 in El
 * Camino'), so one page never writes a shared place two ways.
 */
export function placeSub(view: TeamPageView): string {
  return placeScope(view.divisionSize, view.scopeLabel);
}

/**
 * `<mascot> girls varsity field hockey · <division heading> · <league short> · <city>`; single-division
 * leagues drop the heading. The sport is named here, under the h1 (the school's name alone), because
 * nothing else in the page's opening text said which sport this school page is about.
 */
export function identityLine(team: Pick<Team, 'mascot' | 'city' | 'division'>, leagueShort: string): string {
  const heading = divisionHeading(team.division);
  return [`${team.mascot} ${SPORT_AUDIENCE}`, heading, leagueShort, team.city]
    .filter((p): p is string => !!p)
    .join(' · ');
}

/**
 * The league copy for a team page, from config, the day and (for a league tournament) how far it has got.
 *
 * `today` (getToday(), never Date.now()) sets the tense: "The MCAL league season ended Thu Oct 22" once the last
 * league date has passed, "ends" until then, and "the MCAL tournament started Mon Oct 26" from its first round's
 * day. `tournamentStatus` (src/store/season/postseason.ts getLeagueTournament(...).status) turns
 * the MCAL promise "We will list a playoff game as soon as MCAL posts the bracket." into a pointer once the bracket
 * is seeded or under way. Both are optional: without them the sentences are the timeless ones (present tense, the
 * promise), which is what a caller with no day in hand gets.
 */
export function leagueCopy(
  leagueId: LeagueId,
  today?: string,
  tournamentStatus?: LeagueTournamentProjection['status'],
): TeamLeagueCopy {
  const league = getLeague(leagueId);
  const ps = league.postseason;
  const ends = leaguePlayEnds(league.id);
  const past = today !== undefined && today > ends;
  const base = {
    id: league.id,
    shortName: league.shortName,
    name: league.name,
    section: league.sectionId,
    gamesWord: league.rules.gamesWord,
    classification: league.rules.classification,
    doubleRoundRobin: league.rules.citations.doubleRoundRobin,
    leaguePlayEnds: ends,
  };
  const ended = `The ${league.shortName} league season ${past ? 'ended' : 'ends'} ${shortDate(ends)}`;
  switch (ps.kind) {
    case 'ccs-ladder': {
      const first = ps.pairings[0];
      // The crossover / play-in's tense follows the day like the league season's: 'was' once its last day has passed
      // (the pairings' window: two 2026 SCVAL crossovers moved a day ahead of the schedule).
      const pairingsOver =
        today !== undefined && ps.pairings.length > 0 && ps.pairings.every((p) => today > pairingWindow(p).last);
      // Under way (its first day has passed, its last not): 'runs', so a day already played is not told as to come.
      const started = today !== undefined && ps.pairings.some((p) => today > pairingWindow(p).first);
      const be = pairingsOver ? 'was' : started ? 'runs' : 'is';
      let after = '';
      // 'is Thu Oct 29 and Fri Oct 30' when a crossover moved off the schedule's day (the pairings' window).
      if (first?.tag === 'scval-crossover') after = ` and the ${league.shortName} crossover ${be} ${pairingDatesLabel(ps.pairings)}`;
      else if (first?.tag === 'bval-play-in') after = ` and the ${league.shortName} play-in ${be} ${shortDate(first.date)}`;
      // When the next game comes: the CCS seeding meeting's date, in the day's tense (never "as soon as CCS publishes
      // the bracket", which named no day).
      const seeding = requireCcs().keyDates.seedingMeeting.slice(0, 10);
      const seeded = today !== undefined && today >= seeding;
      // Once the last finals day has passed there is no CCS game left to list: the sentence points to the bracket.
      const finals = ccsLastDay(requireCcs().keyDates);
      const over = today !== undefined && today > finals;
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: null,
        seasonEndSentence: `${ended}${after}.`,
        bracketSentence: over
          ? `CCS played its finals ${shortDate(finals)}; the bracket and every result are on the playoffs page.`
          : `CCS ${seeded ? 'seeded' : 'seeds'} the field on ${shortDate(seeding)}; we list each CCS game as MaxPreps posts it.`,
      };
    }
    case 'league-tournament': {
      // The tournament starts with its first round that is always played: MCAL's 6th-place play-in (Fri Oct 23) is
      // `optional` (only when two teams are level and neither swept the other), so the start is the quarterfinals,
      // Mon Oct 26 (2026 play-off sheet). In 2026 no play-in was needed.
      const firstRound = [...ps.rounds].filter((r) => !r.optional).sort((a, b) => a.date.localeCompare(b.date))[0];
      // Its tense follows the day like the league season's: "started" from the first round's day.
      const started = firstRound !== undefined && today !== undefined && today >= firstRound.date;
      const after = firstRound ? ` and the ${ps.name} ${started ? 'started' : 'starts'} ${shortDate(firstRound.date)}` : '';
      // Once the seeds are set the bracket is drawn on the tournament page with every result (DESIGN §24.13).
      const drawn = tournamentStatus === 'seeded' || tournamentStatus === 'in-progress' || tournamentStatus === 'complete';
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}${after}.`,
        bracketSentence: drawn
          ? `The bracket and results are on the ${ps.name} page.`
          : `We will list a playoff game as soon as ${league.shortName} posts the bracket.`,
      };
    }
    case 'unbracketed-tournament': {
      // No bracket will be drawn: the sentences state the published dates and say the rest is not known. Past tense
      // once the event's last day has passed (2026-11-03: Pleasant Valley's page still said it "follows").
      const over = today !== undefined && today > ps.dates.last;
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}; the ${ps.name} ${over ? 'followed' : 'follows'}, ${dateSpan(ps.dates.first, ps.dates.last)}.`,
        bracketSentence: over
          ? `Its games and results, as MaxPreps posts them, are on the playoffs page.`
          : ps.published
            ? `${ps.published.field} play it: ${ps.published.format}. We list each ${ps.name} game as MaxPreps posts it.`
            : ps.site
              ? `No pairings are published; we list each ${ps.name} game as MaxPreps posts it.`
              : `We will not guess a bracket: the ${ps.name}\u2019s format and site are not published yet.`,
      };
    }
    case 'no-postseason': {
      // The Sunset and the LA independents: their postseason is the Tournament of Champions (CIF-SS holds
      // none, Blue Book 2011.1, 3500.2), and the note says so. Both end with the Section's last allowable contest (leaguePlay.last).
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: null,
        // The LA independents' last day is the Southern Section's last allowable contest (their leaguePlay.last), the
        // CCS independents' the CCS's end of league play (theirs).
        seasonEndSentence: league.independents
          ? league.sectionId === 'ss'
            ? `The independents’ season ${past ? 'ended' : 'ends'} ${shortDate(ends)}, the Southern Section’s last allowable contest.`
            : `The independents’ regular season ${past ? 'ended' : 'ends'} ${shortDate(ends)}, the end of the ${sectionOf(league.id).shortName}’s league season.`
          : `The ${league.shortName} season ${past ? 'ended' : 'ends'} ${shortDate(ends)}.`,
        bracketSentence: ps.note,
      };
    }
    case 'section-playoffs': {
      // The San Diego Section draws its brackets after its seeding meeting (config keyDates), and this site
      // projects no seed (DESIGN-socal §2.4), so the sentence says when the brackets come, nothing more.
      const seeding = league.keyDates.find((d) => d.id === 'seeding-meeting');
      const when = seeding ? ` after its ${shortDate(seeding.date)} seeding meeting` : '';
      // Past tense once the last finals day has passed; once the brackets are transcribed (data/field-hockey/sds-brackets-2026.json)
      // they are on the playoffs page, so the sentence points there rather than promising them.
      const over = today !== undefined && today > ps.dates.last;
      const drawn = SDS_BRACKETS_FILE.divisions.length > 0 && today !== undefined && (!seeding || today >= seeding.date);
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}; the ${ps.name} ${over ? 'followed' : 'follow'}, ${dateSpan(ps.dates.first, ps.dates.last)}.`,
        bracketSentence: over && drawn
          ? `The Section’s brackets and every result are on the playoffs page.`
          : drawn
            ? `The Section’s brackets are on the playoffs page; we list each playoff game as MaxPreps posts it.`
            : `We will list a playoff game as soon as it is on the schedule; the Section posts its brackets on its ${SPORT.noun} page${when}.`,
      };
    }
  }
}

function byDate(a: Game, b: Game): number {
  return a.dateLocal.localeCompare(b.dateLocal);
}

function outcomeFor(game: Game, teamId: string): Outcome | null {
  return sideOutcome(game, game.home.teamId === teamId ? 'home' : 'away');
}

/** The chip label's score, from this team's side: '0–7'. */
function scorePair(game: Game, teamId: string): string | undefined {
  const score = renderScore(game);
  if (score.kind !== 'final') return undefined;
  return game.home.teamId === teamId ? `${score.home}–${score.away}` : `${score.away}–${score.home}`;
}

function buildUnbeaten(team: Team, leagueLog: Game[], today: string): UnbeatenOpponent[] {
  const opponents = getTeams(team.division).filter((t) => t.slug !== team.slug);
  const fixtures = getOfficialFixtures({ slug: team.slug });

  return opponents
    .map((opponent): UnbeatenOpponent => {
      const meetings = leagueLog.filter(
        (g) => g.home.slug === opponent.slug || g.away.slug === opponent.slug,
      );
      const record: Record3 = { w: 0, l: 0, t: 0 };
      let played = 0;
      let remaining = 0;
      let nextDate: string | null = null;
      for (const game of meetings) {
        const outcome = outcomeFor(game, team.id);
        if (outcome) {
          played += 1;
          if (outcome === 'W') record.w += 1;
          else if (outcome === 'L') record.l += 1;
          else record.t += 1;
        } else {
          remaining += 1;
          if (game.dateKey >= today && (nextDate === null || game.dateKey < nextDate)) {
            nextDate = game.dateKey;
          }
        }
      }
      // Its official-only fixtures, split by the day: a past one is unreported, a future one is
      // just not published as a contest yet.
      const officialOnly = fixtures.filter(
        (f) => f.awaySlug === opponent.slug || f.homeSlug === opponent.slug,
      );
      const nextFixture = nextOfficialFixture(officialOnly, today);
      return {
        slug: opponent.slug,
        name: opponent.name,
        shortName: opponent.shortName,
        record,
        played,
        remaining,
        nextDate,
        unreportedFixtures: officialOnly.filter((f) => f.dateKey < today).length,
        nextFixtureDate: nextFixture ? nextFixture.dateKey : null,
      };
    })
    .filter((o) => o.record.w === 0)
    // Soonest meeting first — "who is left" is a calendar question. The date is the one the row
    // shows: the next published meeting, else the next official-only fixture. Opponents with
    // nothing left to play sort after the ones we can still beat, then alphabetically.
    .sort((a, b) => {
      const aNext = a.nextDate ?? a.nextFixtureDate;
      const bNext = b.nextDate ?? b.nextFixtureDate;
      if (aNext && bNext) return aNext.localeCompare(bNext);
      if (aNext) return -1;
      if (bNext) return 1;
      return a.shortName.localeCompare(b.shortName);
    });
}

/** 'Today · Fri Oct 2' when the day is `today` (getToday(), never the clock), else 'Fri Oct 2'. */
function dateLabelFor(dateKey: string, dateLocal: string, today: string): string {
  return dateKey === today ? `Today \u00b7 ${shortDate(dateLocal)}` : shortDate(dateLocal);
}

/**
 * The opponent's league standing in one line: '3-3-1 · 4th in El Camino', 'tied 7th in El Camino'
 * when the place is shared, 'no league results yet' before they have one (never 0-0-0). Only a
 * registry team has a standing; an opponent outside the registry gets null and the card prints
 * no line at all.
 *
 * The scope is league-aware: an opponent from the page's own league is placed in its division
 * heading (or the league's short name for a one-table league: '2nd in MCAL'); one from another
 * league names that league too ('4th in SCVAL El Camino'), so a cross-league opponent's place is
 * never read as a place in this team's table. A single-division league (PCAL, MCAL, EAL) never
 * gets a division label.
 */
export function opponentRecordLine(opponent: Team | undefined, leagueId: LeagueId): string | null {
  if (!opponent) return null;
  const standing = getStandingFor(opponent.slug);
  if (!standing || !standing.hasReportedResults) return 'no league results yet';
  const place = `${standing.tiebreak.shared ? 'tied ' : ''}${ordinal(standing.computed.place)}`;
  const heading = divisionHeading(opponent.division);
  const short = getLeague(opponent.league).shortName;
  const scope =
    opponent.league === leagueId ? (heading ?? short) : heading ? `${short} ${heading}` : short;
  return `${recordString(standing.computed)} \u00b7 ${place} in ${scope}`;
}

/**
 * The most recent FINAL against `opponent` before `before` (a dateLocal), worded through
 * describeGame so the glyphs obey the never-0-0 rule: 'Earlier: lost 0–7 at home, Sep 10'. A
 * meeting that was played and never scored, or cancelled, has no result to recall, so it is
 * skipped rather than printed as a dash.
 */
export function earlierMeeting(
  team: Team,
  opponent: Team | undefined,
  before: string,
): EarlierMeeting | null {
  if (!opponent) return null;
  const meetings = (getHeadToHead(team.slug, opponent.slug)?.games ?? []).filter(
    (g) => g.status === 'final' && g.dateLocal < before,
  );
  const game = meetings[meetings.length - 1];
  if (!game) return null;
  const display = describeGame(game, team.slug);
  const outcome = display.perspectiveOutcome;
  if (display.kind !== 'final' || !outcome) return null;
  const mineIsHome = game.home.slug === team.slug;
  const mine = mineIsHome ? display.home : display.away;
  const theirs = mineIsHome ? display.away : display.home;
  const verb = outcome === 'W' ? 'won' : outcome === 'L' ? 'lost' : 'tied';
  // A shootout win is worded in the words of the section whose rule decided it ('lost 1–1 on 1 v 1s'
  // for an EAL meeting, as this line has always read). Only a 'verified' section's game carries the
  // 'SO' tag here; a San Diego one is worded below. 'a shootout' is the generic fallback.
  const decider =
    display.deciderTag === 'F'
      ? ' by forfeit'
      : display.deciderTag === SPORT_TIEBREAK_TAG
        ? ` ${shootoutPhrases(tiebreakRuleOf(game).words).onPhrase}`
        : display.deciderTag
          ? ` in ${display.deciderTag}`
          : '';
  const where =
    game.site === 'neutral' ? 'at a neutral site' : mineIsHome ? 'at home' : 'away';
  // A section whose shootout is 'unverified' (San Diego: no tally anywhere, and si.com and the Section's
  // power rankings record Mt. Carmel–Poway, Sep 11, as 2-0 where MaxPreps has 0-0 marked W and L) gets no
  // 'SO' tag from describeGame, and this line never says a shootout decided it: "credited with the win
  // on a level 0–0 score" (shootoutPhrases(words, 'unverified')). So does a level playoff final outside a
  // shootout section, whose winner MaxPreps marks without saying how (tiebreakRuleOf).
  const rule = game.decider === 'SO' ? tiebreakRuleOf(game) : null;
  if (rule?.inference === 'unverified' && outcome !== 'T') {
    const phrases = shootoutPhrases(rule.words, rule.inference);
    const level = `a level ${mine.glyph}\u2013${theirs.glyph} score`;
    const what = outcome === 'W' ? `${phrases.wonOn} on ${level}` : `lost on ${level}`;
    return { contestId: game.contestId, outcome, text: `Earlier: ${what} ${where}, ${monthDay(game.dateLocal)}` };
  }
  return {
    contestId: game.contestId,
    outcome,
    text: `Earlier: ${verb} ${mine.glyph}\u2013${theirs.glyph}${decider} ${where}, ${monthDay(game.dateLocal)}`,
  };
}

/**
 * Where the next game is, in words, or nothing. A published venue name wins. Without one we only
 * say what we know: a neutral site is 'Neutral site'; an away game at a registry school is played
 * at that school, so its city ('Santa Clara, CA') is honest. When the official schedule names the
 * other school as host (`hostConflict`) the sources disagree on WHERE, so we print nothing rather
 * than pick one; a home game needs no line, and a host outside the registry has no city here.
 */
function placeLine(game: Game, team: Team): string | null {
  if (game.venue.name) return game.venue.name;
  if (game.provenance.hostConflict) return null;
  if (game.site === 'neutral') return 'Neutral site';
  const mineIsHome = game.home.slug === team.slug;
  if (mineIsHome) return null;
  const host = game.home.slug ? getTeamBySlug(game.home.slug) : undefined;
  return host ? `${host.city}, CA` : null;
}

/** The NEXT card's external pills (named apart from describe-game's private `chipsFor`). */
function nextChips(game: Game): NextChip[] {
  const chips: NextChip[] = [];
  // src/store/season/venue.ts: the game's own address, else the final's fixed site or the venue's or host's school.
  const address = gameAddress(game)?.address;
  if (address) chips.push({ href: mapsSearchHref(address), label: 'Directions' });
  // Named for what is behind them: 'Stream' and 'MaxPreps' did not say which stream or which page.
  if (game.urls.nfhsStream) chips.push({ href: game.urls.nfhsStream, label: 'NFHS stream' });
  if (game.urls.hudl) chips.push({ href: game.urls.hudl, label: 'Hudl TV' });
  if (game.urls.goFan) chips.push({ href: game.urls.goFan, label: 'Tickets' });
  if (game.urls.maxpreps) chips.push({ href: game.urls.maxpreps, label: maxPrepsLabel(game.status) });
  return chips;
}

/**
 * The NEXT card: the next contest, else the next official-only fixture, else the crossover or play-in the team is
 * seated in that MaxPreps has not listed yet (pendingPairingFor), else nothing left; the pairing comes first when it is
 * earlier than the game or fixture. `league`
 * is the page's league copy: an opponent's record line is scoped against it (opponentRecordLine).
 */
export function buildNextCard(
  team: Team,
  next: Game | null,
  officialFixtures: readonly OfficialFixture[],
  today: string,
  league: TeamLeagueCopy,
): NextCard {
  // An unlisted crossover or play-in comes before a later game or fixture (a non-league game after the play-in).
  const pairing = pendingPairingFor(team, today);
  const fixtureFirst = nextOfficialFixture(officialFixtures, today);
  const pairingFirst =
    pairing !== null &&
    (next === null || next.isDateTba || pairing.dateKey < next.dateKey) &&
    (fixtureFirst === null || pairing.dateKey <= fixtureFirst.dateKey);
  if (pairing && pairingFirst) {
    return {
      kind: 'pairing',
      pairing,
      dateLabel: dateLabelFor(pairing.dateKey, pairing.dateKey, today),
      versus: pairing.versus,
      opponent: pairing.opponent,
      opponentName: pairing.opponentName,
      record: opponentRecordLine(pairing.opponent, league.id),
    };
  }
  if (next) {
    const mineIsHome = next.home.slug === team.slug;
    const side = mineIsHome ? next.away : next.home;
    const opponent = side.slug ? getTeamBySlug(side.slug) : undefined;
    const early = nextOfficialFixture(officialFixtures, today);
    let officialBefore: Extract<NextCard, { kind: 'game' }>['officialBefore'] = null;
    if (early && !next.isDateTba && early.dateKey < next.dateKey) {
      const { versus, opponentName } = fixtureOpponent(early, team);
      officialBefore = {
        dateLabel: dateLabelFor(early.dateKey, early.dateKey, today),
        timeLabel: early.time ? timeOfDayPT(`${early.dateKey}T${early.time}`) : null,
        versus,
        opponentName,
      };
    }
    return {
      kind: 'game',
      game: next,
      dateLabel: next.isDateTba ? 'Date TBA' : dateLabelFor(next.dateKey, next.dateLocal, today),
      versus: describeGame(next, team.slug).versus ?? 'vs',
      opponent,
      opponentName: opponent ? opponent.shortName : side.name,
      record: opponentRecordLine(opponent, league.id),
      place: placeLine(next, team),
      earlier: earlierMeeting(team, opponent, next.dateLocal),
      chips: nextChips(next),
      officialBefore,
    };
  }
  const fixture = nextOfficialFixture(officialFixtures, today);
  if (fixture) {
    const { versus, opponent, opponentName } = fixtureOpponent(fixture, team);
    return {
      kind: 'official',
      fixture,
      dateLabel: dateLabelFor(fixture.dateKey, fixture.dateKey, today),
      versus,
      opponent,
      opponentName,
      record: opponentRecordLine(opponent, league.id),
    };
  }
  return noneCard(team, league);
}

/**
 * The postseason line once the team is in a drawn bracket (2026-11-03): a CCS or San Diego Section game of its, the
 * next one still to play or else its latest, names the round, the game and what comes next, and the link goes to the
 * team's card (src/site/shared/brackets/bracket-place.ts): "CCS Division 2 quarterfinal · 5 v 4: at Homestead, Sat Nov 7,
 * 10:00 AM PT. The winner plays Leigh or Santa Clara in the semifinal, Wed Nov 11." Before a bracket exists, or for
 * any other postseason, the line is the accessor's.
 *
 * Once the team's run is over (its latest bracket game is final, none is still to play) the label is its finish,
 * read from the results on every refresh (2026-11-16): 'CCS Division 1 champion' / 'CCS Division 1 runner-up' /
 * 'Lost in the CCS Division 1 quarterfinal' ('Won the Open Division final' / 'Lost in the Division I first round'
 * for the San Diego Section, which this site never calls a champion, DESIGN §24.5). The sentence after the game says
 * how the bracket ended once its final has a winner ('St. Ignatius won CCS Division 1.'), and the next round's
 * matchup only while that round is still to come, so the line never tells a past game as one to play.
 */
function bracketAwareLine(line: TeamPostseasonLine | null, team: Team, games: readonly Game[], today: string): TeamPostseasonLine | null {
  if (!line) return line;
  const bracketGames = games.filter((g) => g.postseason?.kind === 'ccs' || g.postseason?.kind === 'section-playoffs');
  const upcoming = bracketGames.find((g) => g.status === 'scheduled' && !g.isDateTba && g.dateKey >= today);
  const game = upcoming ?? bracketGames.at(-1);
  if (!game) return line;
  const place = getBracketPlace(game);
  if (!place?.round) return line;
  const mineIsHome = game.home.slug === team.slug;
  const other = mineIsHome ? game.away : game.home;
  const opponent = (other.slug ? getTeamBySlug(other.slug)?.shortName : undefined) ?? other.name;
  const round = place.round.split(' · ')[0];
  const winner = upcoming ? null : winnerOf(game);
  const ccs = game.postseason?.kind === 'ccs';
  let label = round;
  let after = place.next;
  if (winner !== null && winner !== team.slug) {
    // Out: the round it lost in, then how its bracket ended (or the next round, while that is still to come).
    label = place.isFinal && ccs ? `${round.replace(/ final$/, '')} runner-up` : `Lost in the ${round}`;
    after = place.decided ?? (place.nextDateKey !== null && place.nextDateKey >= today ? place.next : null);
  } else if (winner === team.slug && place.isFinal) {
    label = ccs ? `${round.replace(/ final$/, '')} champion` : `Won the ${round}`;
  }
  const what = upcoming
    ? `${game.site === 'neutral' || mineIsHome ? 'vs' : 'at'} ${opponent}, ${shortDate(game.dateKey)}${game.isTimeTba ? '' : `, ${timeOfDayPT(game.dateLocal)}`}.`
    : describeGame(game).sentence;
  return {
    label,
    sentence: [`${place.round}: ${what}`, after].filter(Boolean).join(' '),
    href: place.link.href,
    linkText: `${team.shortName} in the ${place.link.label}`,
    caveat: null,
  };
}

/** The postseason line, its link pointed at the pairing cards while the team has a crossover or play-in to play. */
function pairingAwareLine(line: TeamPostseasonLine | null, team: Team, today: string): TeamPostseasonLine | null {
  if (!line || !inOpenPairing(team, today)) return line;
  return { ...line, href: pairingsHref(team.league) };
}

export function buildTeamPageView(slug: string): TeamPageView | undefined {
  const team = getTeamBySlug(slug);
  if (!team) return undefined;

  const today = getToday();
  const leagueConfig = getLeague(team.league);
  const league = leagueCopy(
    team.league,
    today,
    leagueConfig.postseason.kind === 'league-tournament' ? getLeagueTournament(leagueConfig.id).status : undefined,
  );
  const division = getDivision(team.division);
  const heading = divisionHeading(team.division);
  const all = getGames({ teamId: team.slug }).sort(byDate);
  const leagueLog = all.filter((g) => g.countsFor !== null);
  const nonLeagueLog = all.filter((g) => g.countsFor === null);
  const standing = getStandingFor(team.slug);
  const form = getTeamForm(team.slug);
  const hasResults = standing?.hasReportedResults ?? false;

  const finals = all.filter((g) => g.status === 'final' && g.dateKey <= today);
  const leagueFinals = finals.filter((g) => g.countsFor !== null);
  // LAST is the most recent thing that HAPPENED, which includes a game played and not yet scored:
  // that row renders SCORE NOT REPORTED with two en dashes, never 0-0 (DESIGN §5.2, §8). NEXT is
  // the next thing that has NOT happened, so a score-pending game never poses as an upcoming one.
  const played = all.filter(isPlayedBy(today));
  const upcoming = all.filter(isUpcomingFrom(today));
  const officialFixtures = getOfficialFixtures({ slug: team.slug });
  const next = upcoming.length > 0 ? upcoming[0] : null;

  const formEntries: FormEntry[] = leagueFinals.slice(-5).map((game) => {
    const theirs = game.home.teamId === team.id ? game.away : game.home;
    const outcome = outcomeFor(game, team.id);
    return {
      // A final always has an outcome; the fallback keeps the type honest rather than asserting.
      outcome: outcome ?? 'T',
      href: gameHref(game),
      opponent: theirs.slug ? (getTeamBySlug(theirs.slug)?.shortName ?? theirs.name) : theirs.name,
      score: scorePair(game, team.id),
      date: monthDay(game.dateLocal),
    };
  });

  const context = getStandingContext(team.division).get(team.id);
  // No rung before the league's picture opens (src/store/season/postseason.ts isPlayoffPictureReady), so no accent either.
  const outcomes = hasResults && standing && isPlayoffPictureReady(team.league) ? outcomesFor(standing) : [];
  const scopeLabel = heading ?? league.shortName;

  return {
    team,
    standing,
    league,
    division: team.division,
    divisionHeading: heading,
    scopeLabel,
    divisionSize: getTeams(team.division).length,
    identityLine: identityLine(team, league.shortName),
    pinLabel: pinLabel({
      name: team.name,
      shortName: team.shortName,
      divisionHeading: heading,
      leagueShort: league.shortName,
    }),
    standingsHref: `/standings/${league.id}#${team.division}`,
    standingsLabel: standingsLabel(league.id),
    officialScheduleUrl: division.official.mode === 'none' ? null : division.official.scheduleUrl,
    hasResults,
    context,
    postseasonLine: bracketAwareLine(pairingAwareLine(getTeamPostseasonLine(team.slug), team, today), team, all, today),
    postseasonAccent: outcomes.length === 1 && (outcomes[0] === 'aq' || outcomes[0] === 'bye'),
    leagueLog,
    nonLeagueLog,
    postseasonCount: nonLeagueLog.filter((g) => g.postseason !== null).length,
    marginEntries: form?.leagueGames ?? [],
    last: played.length > 0 ? played[played.length - 1] : null,
    next,
    officialFixtures,
    leaguePlayed: leagueFinals.length,
    leagueScheduled: context?.scheduled ?? division.gamesPerTeam,
    unbeaten: buildUnbeaten(team, leagueLog, today),
    formEntries,
    nextCard: buildNextCard(team, next, officialFixtures, today, league),
    elo: teamElo(team),
    today,
  };
}
