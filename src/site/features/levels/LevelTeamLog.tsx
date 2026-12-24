import Link from 'next/link';

import type { Perspective } from '../../shared/games/describe-game';
import { GAME_LOG_ROW_GRID, GameLogRowBody } from '../../shared/games/GameLogRow';
import { LEAGUE_SCHEDULE_TAG, type LevelRow } from './level';

/**
 * A team page's games at a level: the varsity log's rows (GameLogRowBody, the same four columns), each one link to the
 * game's own page, as a varsity row links its game's. A JV league game carries its league chip and a non-league one the
 * NL chip and rule; a game that counts nowhere carries neither, because the site does not guess. A score another source
 * reports differently, or one that is withheld, gets one line under its row saying so.
 */
export function LevelTeamLog({ rows, perspective }: { rows: readonly LevelRow[]; perspective: Perspective }) {
  return (
    // The section spans the page from 1024: two columns of rows, read down then across.
    <ol className="sx-list lg:columns-2 lg:gap-x-10 [&>li]:break-inside-avoid">
      {rows.map(({ game, differsNote, chips, nonLeague, fromSchedule, href }) => (
        <li key={game.contestId}>
          <Link
            href={href}
            prefetch={false}
            className={`sx-tap no-underline ${nonLeague ? `${GAME_LOG_ROW_GRID} sx-nonleague` : GAME_LOG_ROW_GRID}`}
          >
            <GameLogRowBody
              game={game}
              perspective={perspective}
              showChips={chips}
              extraTag={fromSchedule ? LEAGUE_SCHEDULE_TAG : undefined}
            />
          </Link>
          {differsNote ? <p className="sx-note mt-0 px-2 pb-2">{differsNote}</p> : null}
        </li>
      ))}
    </ol>
  );
}
