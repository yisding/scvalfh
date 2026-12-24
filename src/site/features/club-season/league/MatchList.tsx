/**
 * The NCVA league's matches as the site's game rows (`.sx-games`; DESIGN §41), as the live events' game list is. There is
 * no match page, so a row is not a link and a team's name is. A result is the sets won, the winner bold and the loser
 * grey; a split match prints its sets ("1-1") and no word. Nothing says "Live": the league's pages are built from a file
 * read once (DESIGN §39).
 */

import Link from 'next/link';
import type { MatchSideView, MatchView } from './match-rows';

function SideLine({ side, at }: { side: MatchSideView; at: 'away' | 'home' }) {
  const won = side.result === 'won' ? '' : undefined;
  const lost = side.result === 'lost' ? '' : undefined;
  return (
    <>
      <div className="sx-game-team" data-side={at} data-won={won} data-lost={lost} data-undecided={side.team ? undefined : ''}>
        {side.team ? (
          side.team.href ? (
            <Link href={side.team.href} prefetch={false} className="sx-game-name">
              {side.team.name}
            </Link>
          ) : (
            <span className="sx-game-name">{side.team.name}</span>
          )
        ) : (
          <span className="sx-game-name">{side.slot ?? 'To be decided'}</span>
        )}
      </div>{' '}
      {side.sets !== null ? (
        <span className="sx-num sx-game-score" data-side={at} data-won={won} data-lost={lost}>
          {side.sets}
        </span>
      ) : null}
    </>
  );
}

/**
 * A pool's matches as game rows: the time and match number in the status slot, the two seats with sets won, and under
 * them the day (in a round played on more than one), the points and the court. A long name wraps (`.sx-club-games`,
 * app/globals.css): the site's game rows cut a name at one line, which is right for a school and wrong for a club's
 * teams.
 */
export function MatchList({ matches }: { matches: readonly MatchView[] }) {
  return (
    <div className="sx-gamelist sx-fest-games sx-club-games mt-2">
      <ul className="sx-games">
        {matches.map((m) => (
          <li key={m.key} className="sx-game">
            <div className="sx-game-grid">
              <div className="sx-game-status">
                <time dateTime={m.dateTime}>{m.time.replace(' PT', '')}</time> <small>{m.label}</small>
              </div>{' '}
              <SideLine side={m.sides[0]} at="away" />{' '}
              <SideLine side={m.sides[1]} at="home" />{' '}
              <div className="sx-game-note">
                {[m.day, m.points ?? m.status, `${m.court}, ${m.site}`].filter(Boolean).join(' · ')}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
