import { plural } from '../../../../core/words';
import type { PoolWinnerModel } from './event-hub-view';
import { ROW, TeamLink } from './QualifiedTeams';

/** A division has up to fifteen pools (Shooting Star's U16): more than these are folded. */
const OPEN_AT_MOST = 6;

/** The winners of an age group's pools on a finished event's page (event-hub-view.ts poolWinners), a pool a line. */
export function PoolWinners({ winners }: { winners: readonly PoolWinnerModel[] }) {
  if (winners.length === 0) return null;
  const list = (
    <ul className="m-0 grid list-none grid-cols-1 gap-x-4 p-0 sm:grid-cols-2">
      {winners.map((w) => (
        <li key={w.pool} className={ROW}>
          <span className="text-ink-2">{w.pool}:</span>{' '}
          {w.teams.map((t, i) => (
            <span key={t.id}>
              {i > 0 ? ' and ' : null}
              <TeamLink team={t} />
            </span>
          ))}
          {w.teams.length > 1 ? <span className="text-ink-2"> (level)</span> : null}
        </li>
      ))}
    </ul>
  );
  if (winners.length <= OPEN_AT_MOST) {
    return (
      <>
        <p className="m-0 text-cell text-ink-2">{winners.length === 1 ? 'Pool winner' : 'Pool winners'}</p>
        {list}
      </>
    );
  }
  return (
    <details className="sx-disclosure">
      <summary>{plural(winners.length, 'pool winner')}</summary>
      {list}
    </details>
  );
}

export default PoolWinners;
