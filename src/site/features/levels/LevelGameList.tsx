import Link from 'next/link';

import { describeGame, type GameDisplay, type SideView } from '../../shared/games/describe-game';
import { GameStatus, SideCrest, lostAttr, rowState, wonAttr } from '../../shared/games/row-parts';
import YourTeamStar from '../../ui/YourTeamStar';
import { WIDE_SCORES } from '../../words/score-words';
import { LEAGUE_SCHEDULE_TAG, type Level, type LevelRow } from './level';

/**
 * A level's games as the site's one game row (`.sx-game`: the status slot, away over home with their logos, the
 * scores flush right), for a day page, a hub and a calendar; never mixed into a varsity list. Each row is covered by
 * one link to the game's own page, named by the game's sentence with the level before it, as a varsity row is
 * (`.sx-game-link`).
 *
 * The note under the names says what the game is: its league's name for a JV league game, `Non-league` for one that is
 * not (src/domain/levels/jv-standings.ts), nothing for a game that counts nowhere (a same-division JV game no varsity
 * game matched, which the site does not guess about, and every freshman game), `League schedule` for a game listed from
 * the league's own schedule, and one sentence when another source reports a different score. A score from si.com or a
 * school's own site carries the † in the status slot, explained by LevelFootnote.tsx under the list.
 */
export function LevelGameList({ level, rows }: { level: Level; rows: readonly LevelRow[] }) {
  return (
    <div className="sx-gamelist">
      <ul className={WIDE_SCORES ? 'sx-games sx-games-wide' : 'sx-games'}>
        {rows.map(({ game, differsNote, chips, fromSchedule, href }) => {
          const display = describeGame(game);
          const state = rowState(display);
          const decided = state === 'final';
          const showScore = display.showScores && display.away.hasScore && display.home.hasScore;
          const note = [kindWords(display, chips), fromSchedule ? LEAGUE_SCHEDULE_TAG.text : null, differsNote]
            .filter(Boolean)
            .join(', ');
          return (
            <li
              key={game.contestId}
              className="sx-game"
              data-state={state}
              data-off={state === 'off' && display.kind !== 'unreported' ? '' : undefined}
            >
              <div className="sx-game-grid">
                <Link
                  href={href}
                  prefetch={false}
                  className="sx-game-link"
                  aria-label={`${level.title}: ${display.sentence}${fromSchedule ? ` ${LEAGUE_SCHEDULE_TAG.label}` : ''}`}
                />
                {/* The spaces between the grid's cells are for the page's plain text (a search snippet); the grid
                    draws none of them (GameRow). */}
                <GameStatus game={game} display={display} showDate={false} />{' '}
                <span className="contents" aria-hidden="true">
                  <Side side={display.away} which="away" decided={decided} showScore={showScore} />{' '}
                  <Side side={display.home} which="home" decided={decided} showScore={showScore} />
                </span>{' '}
                {note ? <span className="sx-game-note whitespace-normal">{note}</span> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Side({ side, which, decided, showScore }: { side: SideView; which: 'away' | 'home'; decided: boolean; showScore: boolean }) {
  const won = decided ? wonAttr(side) : undefined;
  const lost = decided ? lostAttr(side) : undefined;
  return (
    <>
      <span className="sx-game-team sx-pinnable" data-side={which} data-team-slug={side.slug ?? undefined} data-won={won} data-lost={lost}>
        <SideCrest side={side} />{' '}
        <span className="sx-game-name">{side.shortName}</span>
        {side.slug ? <YourTeamStar /> : null}
      </span>{' '}
      {showScore ? (
        <span data-side={which} data-won={won} data-lost={lost} className="sx-num sx-game-score text-score">
          <span>{side.glyph}</span>
        </span>
      ) : null}
    </>
  );
}

/** What a game is, for its note line; null for a game that counts nowhere. */
function kindWords(display: GameDisplay, chips: boolean): string | null {
  if (!chips) return null;
  return display.postseasonTag ?? (display.isNonLeague ? 'Non-league' : display.leagueTag);
}
