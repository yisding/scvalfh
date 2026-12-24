import Link from 'next/link';

import type { GameRowModel } from './model/game-rows';
import type { SideModel } from './model/sides';
import { FEST_LIVE_ONLY } from './live-window';

/**
 * Games under a time slot's heading (DESIGN §35 §6), on the site's game-row grid (`.sx-games`, `.sx-game-grid`;
 * one column on a phone, columns of 21rem from 44rem): the field and the state ("Final"; "Live" and the score so far
 * only while the event's short refreshes are running, src/site/features/tournaments/event/live-window.ts) in the status
 * slot (the slot heading carries the time), the two sides in the feed's order with their scores, the winner bold
 * and the loser grey, and a note line: division, pool or "Placement", game number, and "Shoot-out, result not posted" for a
 * level placement game, which names no winner.
 *
 * A side of a placement game still open prints its slot ("Pool R 1st") in the secondary grey, with the team that
 * holds that place now ("Now: …") when its pool is under way; once the pool is complete, the team itself.
 *
 * Each row carries its teams' slugs (`data-fest-game`) for the schedule's "Only my teams" filter. Team names link
 * to the team pages, the "Now:" team of an open placement side too; there is no game page, so the row itself is
 * not a link, and on a touch screen the names stay tappable (`.sx-fest-games`), unlike the site's other game rows,
 * where a tap opens the game.
 */
export function EventGameList({ games }: { games: readonly GameRowModel[] }) {
  return (
    <div className="sx-gamelist sx-fest-games">
      <ul className="sx-games">
        {games.map((g) => (
          <li key={g.key} className="sx-game" data-fest-game={g.teamSlugs.join(' ')}>
            <div className="sx-game-grid">
              <div className="sx-game-status">
                <span>{g.field}</span>{' '}
                {g.statusWords ? <small {...(g.status === 'live' ? FEST_LIVE_ONLY : {})}>{g.statusWords}</small> : null}
              </div>
              {/* The spaces between the grid's cells are for the page's plain text (a search snippet); the grid draws
                  none of them. The one before "Finals" ("Crossovers") is drawn: the link's margin allows for
                  it. */}{' '}
              <Side side={g.sides[0]} at="away" live={g.status === 'live'} />{' '}
              <Side side={g.sides[1]} at="home" live={g.status === 'live'} />{' '}
              <div className="sx-game-note">
                {g.note}
                {g.bracketHref ? ' ' : null}
                {g.bracketHref ? (
                  <Link href={g.bracketHref} prefetch={false} className="sx-link">
                    {g.placementTitle}
                  </Link>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Side({ side, at, live }: { side: SideModel; at: 'away' | 'home'; live: boolean }) {
  const won = side.result === 'won' ? '' : undefined;
  const lost = side.result === 'lost' ? '' : undefined;
  const plays = side.state === 'team' || side.state === 'pool-complete';
  return (
    <>
      <div
        className="sx-game-team"
        data-side={at}
        data-won={won}
        data-lost={lost}
        data-undecided={plays ? undefined : ''}
        data-fest-team={plays ? side.team!.slug : undefined}
      >
        {plays ? (
          <>
            <Link href={side.team!.href} prefetch={false} className="sx-game-name">
              {side.team!.name}
            </Link>
            <span className="sx-pin-note" hidden>
              {' Following '}
            </span>
          </>
        ) : (
          <span className="sx-game-name">
            {side.slot}
            {side.state === 'provisional' ? (
              <span className="text-ink-3">
                {' · Now: '}
                <Link href={side.team!.href} prefetch={false} className="sx-link">
                  {side.team!.name}
                </Link>
              </span>
            ) : null}
          </span>
        )}
      </div>{' '}
      {side.score !== undefined ? (
        <span className="sx-num sx-game-score" data-side={at} data-won={won} data-lost={lost} {...(live ? FEST_LIVE_ONLY : {})}>
          {side.score}
        </span>
      ) : null}
    </>
  );
}

export default EventGameList;
