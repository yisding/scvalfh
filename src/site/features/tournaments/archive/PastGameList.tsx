import type { GameView, GameSideView } from './past-results-view';

/**
 * A day's games on an archived edition's division page (DESIGN §44, §58), on the site's game-row grid (`.sx-games`,
 * `.sx-game-grid`; one column on a phone, columns of 21rem from 44rem), as the festival's game list
 * (src/site/features/tournaments/event/FestivalGameList.tsx): the time in the status slot, both sides in the source's order with their
 * scores, the winner bold and the loser grey, and a note line (the pool or stage, the game number, a shoot-out, then
 * the field). A bracket side prints its seed before the name, as the source does ("[1]").
 *
 * The field is on the note line, not under the time: the status slot is a fixed 4.25rem that does not wrap, and a
 * source's field names run long ("Arroyo Vista Community Park Field 4", "Super Turf Field - Harris Family Stadium"),
 * so under the time they ran on under the team names.
 *
 * There is no live state, follow star or open slot: every game is over, but for a league's season read while it is played
 * (DESIGN §68.3), whose games to come have a day and a time and no score. A name links to its team's row in the pool
 * tables on this page (an in-page anchor); a team of a club on this site is bold (`data-local`).
 */
export function PastGameList({ games }: { games: readonly GameView[] }) {
  return (
    <div className="sx-gamelist sx-fest-games">
      <ul className="sx-games">
        {games.map((g) => (
          <li key={g.key} className="sx-game" data-local={g.local ? '' : undefined}>
            <div className="sx-game-grid">
              <div className="sx-game-status">
                {g.time ? <span>{g.time}</span> : null}
              </div>{' '}
              <Side side={g.sides[0]} at="away" /> <Side side={g.sides[1]} at="home" />{' '}
              <div className="sx-game-note">{[g.note, g.field].filter(Boolean).join(' · ')}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Side({ side, at }: { side: GameSideView; at: 'away' | 'home' }) {
  const won = side.result === 'won' ? '' : undefined;
  const lost = side.result === 'lost' ? '' : undefined;
  return (
    <>
      <div className="sx-game-team" data-side={at} data-won={won} data-lost={lost}>
        {side.seed !== null ? <span className="text-ink-3">[{side.seed}] </span> : null}
        {side.href ? (
          <a href={side.href} className={side.local ? 'sx-game-name font-bold' : 'sx-game-name'}>
            {side.name}
          </a>
        ) : (
          <span className="sx-game-name">{side.name}</span>
        )}
      </div>{' '}
      {side.score !== null ? (
        <span className="sx-num sx-game-score" data-side={at} data-won={won} data-lost={lost}>
          {side.score}
        </span>
      ) : null}
    </>
  );
}

export default PastGameList;
