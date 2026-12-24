/**
 * The /game/[id] view model: one assembly the page, its metadata and its OG card share, so a link preview and the page
 * cannot disagree. The parts are modules of their own: game-sides.ts (the two teams), season-series.ts,
 * score-provenance.ts (where the score is from), score-note.ts (a score the feed cannot state plainly), counts-as.ts and
 * game-postseason.ts (what the game counts for), game-sentences.ts (titles and descriptions over the model).
 *
 * Every number comes through `describeGame()` (src/site/shared/games/describe-game.ts), the one implementation of the
 * DESIGN §5.2 table, or `renderScore()`. None of these modules prints `game.home.score` or `game.away.score`; they are
 * read, null-guarded, only to decide which sentence is shown and to name the two scores of a conflict, so a missing score
 * cannot become `0-0` in a title, an OG card or a description (DESIGN §5.3, §10.9e;
 * tests/site/shared/games/rendered-never-00.test.ts).
 *
 * SERVER-ONLY: reads src/store/season. The components of this folder take the model as plain data.
 */

import type { LeagueConfig } from '../../../catalog/leagues/config/shape';
import { findDivision, findLeague, getLeague } from '../../../catalog/leagues/leagues';
import { divisionDisplay } from '../../../catalog/leagues/league-names';
import { dateWithYear, shortDate, timeOfDayPT } from '../../../core/dates';
import { crossLevelNote, crossLevelSides } from '../../../domain/games/cross-level';
import { gameHref } from '../../../domain/games/game-id';
import { gameSlug } from '../../../domain/games/game-slug';
import type { Game } from '../../../model/game';
import type { DivisionId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { getGameById, getGameBySlug, getGames } from '../../../store/season/games';
import { getTeams } from '../../../store/season/teams';
import { type GameDisplay, describeGame } from '../../shared/games/describe-game';
import { type CountsAs, countsAsFor } from './counts-as';
import { postseasonView } from './game-postseason';
import { type GameSideModel, recordsCaptionFor, sideModel } from './game-sides';
import { scoreNoteFor } from './score-note';
import {
  type GameConflict,
  type GameLink,
  type GameSourceLine,
  conflictFor,
  resultConflictNoteFor,
  resultLinksFor,
  sourceFor,
} from './score-provenance';
import { type SeriesModel, seriesGames, seriesSummary, tiebreakNoteFor } from './season-series';

export interface GameModel {
  game: Game;
  /** The URL param: the game's slug (src/domain/games/game-slug.ts). */
  param: string;
  /** `gameHref(game)`, the canonical path. */
  canonical: string;
  display: GameDisplay;
  /**
   * A FINAL's result links, which the page prints directly under the recap, the first place a
   * reader looks for them after the score (F-73/F-85). The accent pill is the source the score
   * came from (owner decision D2): the MaxPreps box score, or — on a si.com-scored final — the
   * si.com game page, with MaxPreps' contest page beside it as a plain pill. Then the NFHS stream.
   * Empty for every other status. Each link has ONE home on the page: GameDetails skips whatever is
   * in this list, and GameElsewhere carries no per-game links at all — except the two disagreement
   * notes under the scoreboard (SourceDisagreement cites both sources' pages, ResultFlagConflict
   * MaxPreps'), which link the pages they cite beside their sentence, so a page in this list can
   * appear there too.
   */
  resultLinks: GameLink[];
  /** Away is first everywhere on this site, including here. */
  away: GameSideModel;
  home: GameSideModel;
  series: SeriesModel;
  /**
   * The caption under the scoreboard that says WHEN the two `sub` records are from, because on an
   * old game they are not today's: "League records after this game" (a league final), "League
   * records as of Thu Sep 24" (any other final), "League records going in" (anything not yet
   * decided) or "League records to date" (postponed — no date to measure from — and any
   * regular-season non-league game, which is in neither table). Singular when only
   * one side is one of the teams this site follows; `null` when neither is, since then there is no
   * record to explain.
   */
  recordsCaption: string | null;
  conflict: GameConflict | null;
  source: GameSourceLine | null;
  /**
   * MaxPreps' result flags (or its two team feeds) contradict the published score
   * (`provenance.resultConflict`), and no si.com score replaced it: the pipeline's sentence plus
   * what this site does with the score. Null otherwise (a backfilled game says so in `source`).
   */
  resultConflictNote: string | null;
  /** The division this contest counts toward (`countsFor`), or null. */
  division: DivisionId | null;
  /** The game's league: the league of `countsFor`, else of the postseason tag, else of a member side. */
  league: LeagueConfig | null;
  /** `BVAL · Santa Teresa` | `MCAL` | `MCAL semifinal` | `SCVAL crossover` | `CCS` | `Non-league` */
  contextLabel: string;
  countsAs: CountsAs;
  /** The postseason notes: `MCAL tournament game — it does not count in the league table.` + the shootout caveat. */
  postseasonNotes: string[];
  /**
   * How this site reads a score the feed cannot state plainly, or null: a level final decided by a
   * shootout (decider 'SO': the EAL's 1 v 1s, the San Diego Section's shootout) says who MaxPreps
   * marks the winner and that the tally is not shown; a game whose overtime count the section's
   * rules rule out (`overtimeInDoubt`) says the score is shown as MaxPreps has it.
   */
  scoreNote: string | null;
  /**
   * A game against MaxPreps' "Non Varsity Opponent" (src/domain/games/cross-level.ts): what that is and what the game counts
   * for. Null for a game between two real teams.
   */
  crossLevelNote: string | null;
  /** How many teams this site follows (the non-member copy names it). */
  memberCount: number;
  /** "Thu Sep 24" — the back link to /scores/[date]. */
  dayLabel: string;
  /** "Sep 24, 2026 · 4:00 PM PT", or the date alone when the time is TBA. */
  whenLabel: string;
}

/** The game's league: `countsFor`'s, else the postseason tag's, else the first member side's. */
function leagueOfGame(game: Game, away: Team | undefined, home: Team | undefined): LeagueConfig | null {
  if (game.countsFor !== null) {
    const d = findDivision(game.countsFor);
    if (d) return getLeague(d.leagueId);
  }
  if (game.postseason?.leagueId) {
    const l = findLeague(game.postseason.leagueId);
    if (l) return l;
  }
  const member = home ?? away;
  return member ? (findLeague(member.league) ?? null) : null;
}

/**
 * The /game/[id] params: every game's slug (src/domain/games/game-slug.ts: `2026-10-06-santa-catalina-at-greenfield`). The
 * page AND its opengraph-image both return exactly this (SPEC §8.1, §10.6), so the OG URL a page points at
 * always exists. An alias is not one (a slug the game had, or its id, the URL before slugs): next.config.ts
 * and proxy.ts redirect those to the slug (src/store/redirects/games.ts).
 */
export function gameStaticParams(): Array<{ id: string }> {
  return [...new Set(getGames().map((g) => gameSlug(g)))].map((id) => ({ id }));
}

/**
 * `undefined` for a param that is not a game's slug — the page turns that into a 404 (an alias never
 * gets here: it is redirected before a page is looked for). `param` is the URL segment, looked up as
 * it is, so no accessor that can throw runs for an unknown one.
 */
export function buildGameView(param: string): GameModel | undefined {
  const game = getGameBySlug(param);
  return game ? buildGameModel(game) : undefined;
}

/** The model of the game with this contest id, wherever its page is; `undefined` when the site does not list it. */
export function buildGameViewOf(contestId: string): GameModel | undefined {
  const game = getGameById(contestId);
  return game ? buildGameModel(game) : undefined;
}

function buildGameModel(game: Game): GameModel {
  const display = describeGame(game);
  const away = sideModel(game, game.away, display.away, display);
  const home = sideModel(game, game.home, display.home, display);

  const games = seriesGames(game);
  const perspective = home.team ? home : away;
  const league = leagueOfGame(game, away.team, home.team);
  const post = postseasonView(game, league);
  const division = game.countsFor;

  return {
    game,
    param: gameSlug(game),
    canonical: gameHref(game),
    display,
    resultLinks: resultLinksFor(game),
    away,
    home,
    recordsCaption: recordsCaptionFor(game, display, away, home),
    division,
    league,
    contextLabel: post?.contextLabel ?? (division ? divisionDisplay(division) : 'Non-league'),
    countsAs: post?.countsAs ?? countsAsFor(game),
    postseasonNotes: post?.notes ?? [],
    scoreNote: scoreNoteFor(game, display, away, home),
    crossLevelNote: crossLevelNote(game, (crossLevelSides(game)?.which === 'home' ? away : home).name),
    memberCount: getTeams().length,
    dayLabel: shortDate(game.dateLocal),
    whenLabel: game.isTimeTba
      ? `${dateWithYear(game.dateLocal)} · time TBA`
      : `${dateWithYear(game.dateLocal)} · ${timeOfDayPT(game.dateLocal)}`,
    series: {
      meetings: games.map((g) => ({ game: g, isThisGame: g.contestId === game.contestId })),
      // Short names, as the meeting rows above it ("at Mitty") and the team pills print them; a
      // side outside the registry has no short name and keeps its own. Not `side.label`: that
      // only shortens names over 24 characters, so "Archbishop Mitty" would survive beside
      // "Mitty".
      summary: seriesSummary(
        game,
        games,
        home.team ? home.team.shortName : home.name,
        away.team ? away.team.shortName : away.name,
      ),
      tiebreakNote: division ? tiebreakNoteFor(division) : null,
      perspective,
    },
    conflict: conflictFor(game),
    source: sourceFor(game),
    resultConflictNote: resultConflictNoteFor(game),
  };
}
