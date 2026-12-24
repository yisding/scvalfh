import Link from 'next/link';

import type { DayMatchRow } from '../day-view';
import type { MatchSideView } from '../league-view';

/**
 * The parts of a day of play's page (DESIGN §41.7) that the round pages' match list (LeagueParts.tsx) does not have: a
 * site's matches as game rows, each with the court beside the time and the round and pool it is in linking its page, and
 * a followed team's name starred and bold (`data-club-team`, its follow entry: src/site/features/club-season/follow/follow-css.ts). Server
 * components only. Nothing here says "Live" (DESIGN §39).
 */
function Side({ side, at }: { side: MatchSideView; at: 'away' | 'home' }) {
  const won = side.result === 'won' ? '' : undefined;
  const lost = side.result === 'lost' ? '' : undefined;
  const team = side.team;
  return (
    <>
      <div
        className="sx-game-team"
        data-side={at}
        data-won={won}
        data-lost={lost}
        data-undecided={team ? undefined : ''}
        data-club-team={team?.follow ?? undefined}
      >
        {team ? (
          team.href ? (
            <>
              <Link href={team.href} prefetch={false} className="sx-game-name">
                {team.name}
              </Link>
              <span className="sx-pin-note" hidden>
                {' Following '}
              </span>
            </>
          ) : (
            <span className="sx-game-name">{team.name}</span>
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
 * One site's matches in the order played: the time, the two seats with sets won, and under them the court, the points
 * and the round. The court is on the note line, not under the time: the status slot is a fixed 4.25rem that does not
 * wrap, and a court's name ("Courtside 3", "SJ South Hall 9") is wider, so under the time it ran into the names.
 */
export function DayMatchList({ matches }: { matches: readonly DayMatchRow[] }) {
  return (
    <div className="sx-gamelist sx-fest-games sx-club-games mt-2">
      <ul className="sx-games">
        {matches.map((m) => (
          <li key={m.key} id={m.anchor ?? undefined} className="sx-game">
            <div className="sx-game-grid">
              <div className="sx-game-status">
                <time dateTime={m.dateTime}>{m.time.replace(' PT', '')}</time>
              </div>{' '}
              <Side side={m.sides[0]} at="away" /> <Side side={m.sides[1]} at="home" />{' '}
              <div className="sx-game-note">
                {[m.court, m.points ?? m.status].filter(Boolean).join(' · ')}
                {' · '}
                <Link href={m.whereHref} prefetch={false} className="sx-link">
                  {m.where}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
