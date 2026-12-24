import { SPORT_TIEBREAK_TAG } from '../../../catalog/sports/deciders';
import { monthDay } from '../../../core/dates';
import { TEAMS, getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import { offCampusPlace } from '../../../store/season/venue';

import GhostMonogram from '../../ui/GhostMonogram';
import { SourceMark, statusCase } from './StatusLabel';
import TeamMonogram from '../../ui/TeamMonogram';
import type { GameDisplay, SideView } from './describe-game';

/*
 * The pieces a game row is built from (DESIGN §33): the status slot, a side's logo, the note line's
 * parts (shootout, competition, venue), and the sr-only sentences for the game's kind and the
 * records. GameRow renders them in its own grid.
 *
 * SERVER-ONLY: NON_MEMBER_NOTE counts the registry through src/catalog/teams/teams. Every consumer is a
 * server component; nothing on the client imports this module.
 */

/** The ghost monogram's words (a tooltip; the monogram itself is decorative). */
export const NON_MEMBER_NOTE = `Not one of the ${TEAMS.length} teams this site follows`;

/**
 * The game's kind in words, for a row whose visible meta is aria-hidden: " SCVAL league game." /
 * " Non-league." / " SCVAL crossover." The same gate as the meta itself, so a bracket (showChips
 * false) does not repeat it per row.
 */
export function chipsSentence(display: GameDisplay, showChips: boolean): string {
  if (!showChips) return '';
  const kind = display.isNonLeague
    ? ' Non-league.'
    : display.leagueTag
      ? ` ${display.leagueTag} league game.`
      : '';
  return `${kind}${display.postseasonTag ? ` ${display.postseasonTag}.` : ''}`;
}

/** The row's status word, in sentence case: `Final`, `3:00 PM`, `Postponed`. */
export function statusWords(display: Pick<GameDisplay, 'statusLabel'>): string {
  return statusCase(display.statusLabel);
}

/**
 * The competition of a game, for a row in a list that is NOT grouped by competition: its round
 * (`SCVAL crossover`), else the word `Non-league`; '' for a league game. `showChips` false (a list
 * under a competition's own strip, a bracket) leaves it out. Seeds are not part of it: they are
 * printed after each name (`#7`), never as a "7 v 2" line.
 */
export function gameMetaText(display: Pick<GameDisplay, 'postseasonTag' | 'isNonLeague'>, showChips: boolean): string {
  if (!showChips) return '';
  return display.postseasonTag ?? (display.isNonLeague ? 'Non-league' : '');
}

/**
 * The three states a row can be in. A final nobody reported, a postponed and a cancelled game are `off`.
 *
 * There is no live state: the data is refreshed once or twice a day, so a game the source had in progress at the
 * last refresh (`status: 'live'`) would be called live long after it ended. It is `upcoming`, with its start time,
 * until a refresh brings its result.
 */
export type RowState = 'final' | 'upcoming' | 'off';

export function rowState(display: Pick<GameDisplay, 'kind'>): RowState {
  if (display.kind === 'scheduled') return 'upcoming';
  return display.kind === 'final' ? 'final' : 'off';
}

/**
 * Where a game still to play is: `at Los Altos`. The host is the home side unless the site is
 * neutral; a venue name from the game's own page, or a MaxPreps location note written as a place
 * (`@ Saint Francis`), wins over it. (`venue.text` is otherwise a NOTE field, "Senior Night",
 * "White Uniforms", and is never printed as a place.) A game its host plays off campus is at the school
 * or the place src/store/season/venue.ts `offCampusPlace` names. null for a neutral site nobody named,
 * and for an off-campus game nobody places.
 */
export function venueWords(game: Game, display: Pick<GameDisplay, 'kind' | 'home'>): string | null {
  if (display.kind !== 'scheduled') return null;
  const elsewhere = offCampusPlace(game);
  if (elsewhere) {
    const at = elsewhere.school?.shortName ?? elsewhere.place;
    return at === null ? null : `at ${at}`;
  }
  const noted = game.venue.text?.startsWith('@ ') ? game.venue.text.slice(2).trim() : '';
  const named = game.venue.name ?? (noted || null);
  if (named) return `at ${named}`;
  return game.site === 'neutral' ? null : `at ${display.home.shortName}`;
}

/**
 * How a shootout was decided, for the note line: `Palo Alto wins shootout 3-2` when a tally is
 * stored, else the section's own words (`Corning wins on 1 v 1s`). null for every other game:
 * overtime needs no note, the status slot says `OT`.
 */
export function shootoutNote(game: Pick<Game, 'shootout'>, display: GameDisplay): string | null {
  const winner = display.home.weight === 'winner' ? display.home : display.away.weight === 'winner' ? display.away : null;
  if (!winner) return null;
  if (game.shootout) {
    const { home, away } = game.shootout;
    // 'wins shootout 3-2'; the soccer build's is 'wins on penalty kicks 3-2'.
    const how = SPORT_TIEBREAK_TAG === 'PK' ? 'on penalty kicks' : 'shootout';
    return `${winner.shortName} wins ${how} ${Math.max(home, away)}-${Math.min(home, away)}`;
  }
  if (display.deciderTag !== SPORT_TIEBREAK_TAG) return null;
  const how = (display.shootoutLabel ?? 'decided by a shootout').replace(/^decided /, '');
  return `${winner.shortName} wins ${how}`;
}

/** The second status line of a final: `OT`, `2 OT`, `SO` (soccer's `PK`), `F`. A stored shootout tally is `SO` too. */
function deciderWord(game: Pick<Game, 'shootout'>, display: Pick<GameDisplay, 'deciderTag'>): string | null {
  return display.deciderTag ?? (game.shootout ? SPORT_TIEBREAK_TAG : null);
}

/**
 * The status slot (`.sx-game-status`), the FIRST column of every row, in every state. Two lines
 * that sit on the two team lines:
 *
 *   upcoming   the start time (`TBD` when unset)      the date, when the list spans days (`showDate`)
 *   final      `Final`                                `OT` / `2 OT` / `SO` / `F`, then the date when asked
 *   off        `Postponed` (`PPD` at 320), `Canceled` (`CAN`), `No score` for an unreported final
 *
 * The † of a score from another source travels with the status. Decorative: the row's sentence
 * says all of it.
 */
export function GameStatus({
  game,
  display,
  showDate = false,
}: {
  game: Game;
  display: GameDisplay;
  showDate?: boolean;
}) {
  const state = rowState(display);
  const second = [
    state === 'final' ? deciderWord(game, display) : null,
    showDate ? monthDay(game.dateLocal) : null,
  ].filter(Boolean);
  const first =
    state === 'upcoming' ? (
      <span className="sx-num sx-game-time">{game.isTimeTba ? 'TBD' : statusWords(display)}</span>
    ) : state === 'final' ? (
      <span>Final</span>
    ) : display.kind === 'unreported' ? (
      <span>No score</span>
    ) : (
      <span>
        <span className="sx-long">{display.kind === 'cancelled' ? 'Canceled' : 'Postponed'}</span>{' '}
        <abbr className="sx-short" title={display.kind === 'cancelled' ? 'Canceled' : 'Postponed'}>
          {display.kind === 'cancelled' ? 'CAN' : 'PPD'}
        </abbr>
      </span>
    );
  return (
    <span className="sx-game-status" aria-hidden="true">
      {/* The space is for the page's plain text ("Final Oct 3"); the status is a flex column, which draws none. */}
      {first}{' '}
      {second.length > 0 || display.sourceMark !== null ? (
        <small>
          {second.join(' ')}
          <SourceMark display={display} />
        </small>
      ) : null}
    </span>
  );
}

/** A side's logo, or the ghost letters of a team this site does not follow. */
export function SideCrest({ side }: { side: SideView }) {
  const team = side.slug ? getTeamBySlug(side.slug) : undefined;
  return team ? (
    <TeamMonogram team={team} size={24} />
  ) : (
    <GhostMonogram name={side.name} size={24} title={NON_MEMBER_NOTE} />
  );
}

/** `data-won` for the winner: the name and the score are 700 (winner = weight, never a mark). */
export function wonAttr(side: Pick<SideView, 'weight'>): '' | undefined {
  return side.weight === 'winner' ? '' : undefined;
}

/** `data-lost` for the loser: the name 400 and the score 500, both `--sx-text-3`. A tie has neither. */
export function lostAttr(side: Pick<SideView, 'weight'>): '' | undefined {
  return side.weight === 'loser' ? '' : undefined;
}

