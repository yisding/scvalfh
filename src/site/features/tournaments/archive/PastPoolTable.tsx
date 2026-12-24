import type { PoolRowView } from './division-view';
import TeamName from './TeamName';

/**
 * A pool's table on an archived edition's division page (DESIGN §44, §58), in the markup of the festival's
 * (src/site/features/tournaments/event/EventPoolTable.tsx): rows in the source's order, which is its ranking (a dash for
 * each row where it is not: team-results.ts isRanking), a rank shared ("=2", "tied 2" to a screen reader) only between
 * neighbours level on every figure printed. Columns as the festival's: #, Team, W, L, T, GD and Pts always; GF and GA
 * from 24rem. A column the source does not print shows a dash.
 *
 * A team's name leads to its club's page, a California club's in bold (TeamName). A row carries its team's anchor only
 * where the page has no list of teams, which has it otherwise.
 */
export function PastPoolTable({ name, division, rows }: { name: string; division: string; rows: readonly PoolRowView[] }) {
  const n = (v: number | null) => (v === null ? '—' : v);
  return (
    <div className="sx-tablewrap">
      <table className="sx-table">
        <caption className="sr-only">
          {division} {name}, in the source’s order
        </caption>
        <thead>
          <tr>
            <th scope="col" className="sx-col-rank">
              #
            </th>
            <th scope="col" className="sx-col-team">
              Team
            </th>
            <th scope="col" className="relative">
              <Abbr short="W" long="Wins" />
            </th>
            <th scope="col" className="relative">
              <Abbr short="L" long="Losses" />
            </th>
            <th scope="col" className="relative">
              <Abbr short="T" long="Ties" />
            </th>
            <th scope="col" className="sx-col-wide relative">
              <Abbr short="GF" long="Goals for" />
            </th>
            <th scope="col" className="sx-col-wide relative">
              <Abbr short="GA" long="Goals against" />
            </th>
            <th scope="col" className="relative">
              <Abbr short="GD" long="Goal difference" />
            </th>
            <th scope="col" className="sx-col-key relative">
              <Abbr short="Pts" long="Points" />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} id={r.anchor} className={['scroll-mt-24 sx-target', r.team.california ? 'sx-self' : null].filter(Boolean).join(' ')}>
              <td className="sx-num sx-col-rank">
                {r.tied ? (
                  <>
                    <span aria-hidden="true">={r.rank}</span>
                    <span className="sr-only"> tied {r.rank}</span>
                  </>
                ) : (
                  (r.rank ?? '—')
                )}
              </td>
              <th scope="row" className="sx-col-team">
                <TeamName team={r.team} className="block min-w-0 overflow-hidden text-ellipsis" />
              </th>
              <td className="sx-num">{n(r.row.w)}</td>
              <td className="sx-num">{n(r.row.l)}</td>
              <td className="sx-num">{n(r.row.t)}</td>
              <td className="sx-num sx-col-wide">{n(r.row.gf)}</td>
              <td className="sx-num sx-col-wide">{n(r.row.ga)}</td>
              <td className="sx-num">{n(r.row.gd)}</td>
              <td className="sx-num sx-col-key">{n(r.row.pts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A column head: the short form for the eye, the long form for a screen reader. */
function Abbr({ short, long }: { short: string; long: string }) {
  return (
    <>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only"> {long}</span>
    </>
  );
}

export default PastPoolTable;
