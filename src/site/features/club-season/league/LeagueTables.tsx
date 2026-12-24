/**
 * The NCVA league's tables (DESIGN §41): an age group's standings and a pool's results, in the site's compact table
 * (`.sx-tablewrap` / `.sx-table`), as the live events' pool tables are.
 */

import type { StandingColumn, StandingRowView } from './age-group-view';
import { TeamName } from './LeagueParts';
import type { TeamRef } from './links';
import type { PoolView } from './round-view';

/** A column head: the short form for the eye, the long form for a screen reader. */
function Abbr({ short, long }: { short: string; long: string }) {
  return (
    <>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only"> {long}</span>
    </>
  );
}

/**
 * A team's cell in a league table: its name, wrapped and never cut (a club's teams differ at the end of their names:
 * "Red Rock 14 Cristine/Robin - Redwood City"), and its club under it from 768px. `.sx-clubtable` (app/globals.css)
 * lets the cell wrap.
 */
function TeamCell({ team }: { team: TeamRef }) {
  return (
    <th scope="row" className="sx-col-team">
      <span className="block min-w-0">
        <TeamName team={team} />
      </span>
      {team.club ? ' ' : null}
      {team.club ? (
        <span className="hidden overflow-hidden text-micro font-normal text-ellipsis whitespace-nowrap text-ink-2 md:block">{team.club}</span>
      ) : null}
    </th>
  );
}

/** A table with more round columns than this stacks them under the team's name while it is narrow (`data-stack`). */
const STACK_ABOVE_ROUNDS = 3;

/**
 * The stacked table's "Show each round" control (DESIGN §46.4), under the container query that stacks the table
 * (app/globals.css): the label is drawn only while the table is stacked, and the round cells only once its box is
 * checked. Unlayered, so it wins over the stylesheet's layered rules; it ships on the age group pages alone.
 */
export const ROUNDS_TOGGLE_CSS =
  '@container tablewrap (max-width:39.99rem){.sx-tablewrap[data-stack]>[data-rounds]{display:flex}.sx-tablewrap[data-stack]:not(:has([data-rounds] input:checked)) td[data-r]{display:none}}';

/**
 * The age group's standings, in the NCVA's order: place, team (its club under it from 768px), one column per round the
 * lines give a finish or a league score for (the finish, the round's score under it), and the total score. All as
 * given. Eight round columns leave a phone no room for the name, so a table with more than three stacks while it is
 * under 40rem wide (`data-stack`, a container query in app/globals.css): a team is its place, its name and its total
 * on one line, and its rounds run on under them, each cell with its round's abbreviation before it (`data-r`, which
 * the stylesheet prints) and the round's score in parentheses. It is the same table laid out another way: nothing is
 * in the HTML twice, so the page weighs what it did (DESIGN §41.2).
 */
export function StandingsTable({
  caption,
  columns,
  rows,
  hasScore,
}: {
  caption: string;
  columns: readonly StandingColumn[];
  rows: readonly StandingRowView[];
  hasScore: boolean;
}) {
  const stack = columns.length > STACK_ABOVE_ROUNDS;
  return (
    <div className="sx-tablewrap" data-stack={stack ? '' : undefined}>
      {stack ? (
        // Stacked (a phone), a team's rounds are a second line under every one of up to 142 names: they stay out of
        // the way until asked for (DESIGN §46.4). A checkbox and a rule, no script; wide, the table is whole and the
        // control is not drawn.
        <>
          <style dangerouslySetInnerHTML={{ __html: ROUNDS_TOGGLE_CSS }} />
          <label data-rounds="" className="hidden min-h-11 items-center gap-2 text-cell text-ink">
            <input type="checkbox" /> Show each round: finish{hasScore ? ', then league points' : ''}
          </label>
        </>
      ) : null}
      <table className="sx-table sx-clubtable">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="sx-col-rank">
              <Abbr short="#" long="Place" />
            </th>
            <th scope="col" className="sx-col-team">
              Team
            </th>
            {columns.map((c) => (
              <th key={c.roundId} scope="col" className="sx-col-round relative">
                <Abbr short={c.short} long={`${c.long}: finish${hasScore ? ' and league points' : ''}`} />
              </th>
            ))}
            {hasScore ? (
              <th scope="col" className="sx-col-key relative">
                <Abbr short="Pts" long="League points" />
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="sx-num sx-col-rank">{row.place ?? '—'}</td>
              <TeamCell team={row.team} />
              {row.cells.map((cell, i) => (
                <td key={columns[i].roundId} className="sx-num" data-r={stack ? columns[i].short : undefined}>
                  {cell === null ? (
                    '—'
                  ) : (
                    <>
                      {cell.finish ?? '—'}
                      {cell.score !== null ? ' ' : null}
                      {cell.score !== null ? <span className="sx-roundpts">{cell.score}</span> : null}
                    </>
                  )}
                </td>
              ))}
              {hasScore ? <td className="sx-num sx-col-key">{row.score ?? '—'}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A pool's table: seed, team, matches won and lost, sets won and lost, counted from the pool's matches, and the finish
 * only where the source states it. The four counts are columns of one width (`.sx-col-split`), so "2 0" never reads
 * as "20".
 */
export function PoolTable({ pool, caption }: { pool: PoolView; caption: string }) {
  return (
    <div className="sx-tablewrap">
      <table className="sx-table sx-clubtable">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {pool.hasFinish ? (
              <th scope="col" className="sx-col-rank">
                <Abbr short="Fin" long="Finish" />
              </th>
            ) : null}
            <th scope="col" className="sx-col-rank">
              <Abbr short="Sd" long="Pool seed" />
            </th>
            <th scope="col" className="sx-col-team">
              Team
            </th>
            <th scope="col" className="sx-col-split relative">
              <Abbr short="W" long="Matches won" />
            </th>
            <th scope="col" className="sx-col-split relative">
              <Abbr short="L" long="Matches lost" />
            </th>
            <th scope="col" className="sx-col-split relative">
              <Abbr short="SW" long="Sets won" />
            </th>
            <th scope="col" className="sx-col-split relative">
              <Abbr short="SL" long="Sets lost" />
            </th>
          </tr>
        </thead>
        <tbody>
          {pool.rows.map((row) => (
            <tr key={row.key}>
              {pool.hasFinish ? <td className="sx-num sx-col-rank">{row.finish ?? '—'}</td> : null}
              <td className="sx-num sx-col-rank">{row.seed ?? '—'}</td>
              <TeamCell team={row.team} />
              <td className="sx-num sx-col-split">{row.won}</td>
              <td className="sx-num sx-col-split">{row.lost}</td>
              <td className="sx-num sx-col-split">{row.setsWon}</td>
              <td className="sx-num sx-col-split">{row.setsLost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
