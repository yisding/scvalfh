import Link from 'next/link';

import { EM_DASH } from '../../../core/words';
import { shortDate } from '../../../core/dates';
import { gameHref } from '../../../domain/games/game-id';
import type { Game } from '../../../model/game';

import { getTeamBySlug } from '../../../catalog/teams/teams';
import GhostMonogram from '../../ui/GhostMonogram';
import ResultChip from './ResultChip';
import { SourceMark, postseasonChipText, statusCase } from './StatusLabel';
import TeamMonogram from '../../ui/TeamMonogram';
import { WIDE_SCORES } from '../../words/score-words';
import { clockText, describeGame, perspectiveIsHome } from './describe-game';
import { gameKind } from './game-kind';

import type { GameBaseProps } from './props';

export type GameLogRowProps = GameBaseProps & {
  /** The row IS the page being viewed (the season series on /game/[id]). */
  isThisGame?: boolean;
  /**
   * One more tag after the status and its chips, with its sentence for a screen reader: a JV row listed from
   * the league's own schedule carries "League schedule" (src/site/features/levels/LevelTeamLog.tsx).
   */
  extraTag?: { text: string; label: string };
};

/**
 * The log row's grid (`.sx-logrow`, app/globals.css), with FIXED columns so the result column is one
 * vertical line down the schedule: the date, the W/L/T chip (an empty cell for a game still to
 * play), the score (mine first) or the start time (`data-time`), the opponent with its logo
 * (`vs` / `at`), and a note. Below 1024 the note drops under the opponent. A JV list, a team's next
 * game and an official fixture take the same class, so their columns line up with the log's.
 */
export const GAME_LOG_ROW_GRID = WIDE_SCORES ? 'sx-logrow sx-logrow-wide' : 'sx-logrow';

/**
 * The row's classes for one game: a non-league game is marked, a postseason game (neither league nor non-league) is
 * not.
 */
export function gameLogRowClass(game: Game): string {
  return gameKind(game) === 'non-league' ? `${GAME_LOG_ROW_GRID} sx-nonleague` : GAME_LOG_ROW_GRID;
}

/**
 * A team-perspective log line (DESIGN §33): `Nov 7 [W] 2-0 vs Gilroy`, and a note only when there
 * is something to add. ONE row for a team page's schedule AND the /game/[id] season series, so the
 * two lists cannot drift apart. This is the row's contents; the host wraps them in an element with
 * `gameLogRowClass`: a link (`GameLogRow`), or, for the game being viewed (`isThisGame`), a non-link
 * `aria-current="page"` band.
 *
 * ONE `sr-only` sentence, led by the date, inside the date cell (the cells are counted by the
 * stylesheet, so there is no extra first child), and everything visual behind `aria-hidden`: the
 * link's accessible name is the sentence. `isThisGame` leads it with "This game."
 *
 * The note says only what the row has not said: `This game`, `Postponed`, `Score not reported`, the
 * decider (`OT`), the †, `Non-league` or the postseason round, a caller's extra tag.
 */
export function GameLogRowBody({
  game,
  perspective,
  showChips = true,
  isThisGame = false,
  extraTag,
}: GameLogRowProps) {
  const display = describeGame(game, perspective);
  const mineIsHome = perspectiveIsHome(game, perspective) ?? true;
  const opponent = mineIsHome ? display.away : display.home;
  const mine = mineIsHome ? display.home : display.away;
  const day = shortDate(game.dateLocal).slice(4);
  const final = display.kind === 'final';
  const upcoming = display.kind === 'scheduled';
  const team = opponent.slug ? getTeamBySlug(opponent.slug) : undefined;
  // The kind, only when it is not a league game: `Non-league`, or the postseason round.
  const kind = showChips ? (display.postseasonTag ?? (display.isNonLeague ? 'Non-league' : null)) : null;
  const notes = [
    isThisGame ? 'This game' : null,
    final || upcoming ? null : statusCase(display.statusLabel),
    display.deciderTag,
    kind ? (kind === display.postseasonTag ? postseasonChipText(kind) : kind) : null,
    extraTag?.text ?? null,
  ].filter(Boolean);
  // The spaces between the cells are for the page's plain text (a search snippet, a copied row):
  // "Aug 19 W 2-1 vs Hilltop Non-league", never "Aug 19W2-1vs HilltopNon-league". The row is a grid,
  // which draws none of them.
  return (
    <>
      <span className="sx-num">
        <span className="sr-only">
          {isThisGame ? 'This game. ' : ''}
          {day}: {display.sentence}
          {extraTag ? ` ${extraTag.label}` : ''}{' '}
        </span>
        <span aria-hidden="true">{day}</span>
      </span>{' '}
      {/* The chip column is always there, so the scores line up; a game still to play leaves it empty. */}
      <span aria-hidden="true">
        {/* No chip for a score nobody reported: an empty outlined square reads as a checkbox, and the
            dash in the score column already says it. */}
        {display.perspectiveOutcome ? <ResultChip kind={display.perspectiveOutcome} size={20} /> : null}
      </span>{' '}
      {/* Mine first. A start time takes the same column; a score nobody reported is a dash, never 0-0. */}
      {final ? (
        <span className="sx-num" aria-hidden="true">
          {mine.glyph}-{opponent.glyph}
        </span>
      ) : upcoming ? (
        <span className="sx-num" data-time="" aria-hidden="true">
          {clockText(game, 'TBA')}
        </span>
      ) : (
        <span className="sx-num text-ink-3" aria-hidden="true">
          {display.kind === 'unreported' ? EM_DASH : ''}
        </span>
      )}{' '}
      {/* The short name, as every game row prints it; the sr-only sentence keeps the full name. */}
      <span className="sx-teamcell" aria-hidden="true">
        {team ? <TeamMonogram team={team} size={24} /> : <GhostMonogram name={opponent.name} size={24} />}
        <span>
          {display.versus ?? 'vs'} {opponent.shortName}
          {/* With no note to follow, the source mark follows the name: a dagger alone on a line of
              its own (the note drops under the name on a phone) reads as a stray character. */}
          {notes.length === 0 ? <SourceMark display={display} /> : null}
        </span>
      </span>{' '}
      <span className="sx-logrow-note" aria-hidden="true">
        {notes.join(', ')}
        {notes.length > 0 ? <SourceMark display={display} /> : null}
      </span>
    </>
  );
}

/** A team page's game-log row: the whole row is one link to the game page. */
export function GameLogRow({ game, ...rest }: GameBaseProps) {
  return (
    <Link
      href={gameHref(game)}
      prefetch={false}
      className={`sx-tap no-underline ${gameLogRowClass(game)}`}
    >
      <GameLogRowBody game={game} {...rest} />
    </Link>
  );
}
