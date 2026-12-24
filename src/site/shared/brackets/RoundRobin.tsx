import Link from 'next/link';

import { getTeamBySlug } from '../../../catalog/teams/teams';
import SectionHeader from '../../ui/SectionHeader';
import TeamMonogram from '../../ui/TeamMonogram';

import { recordWords, type RoundRobinView } from './round-robin-view';

/**
 * A CCS division played as a round robin (src/site/shared/brackets/round-robin-view.ts: boys basketball's Open
 * Division), on /playoffs and /history/2025-26: one section (`#ccs-open-division-round-robin`, the anchor its games' "Bracket"
 * link lands on), each pool a small table of records in the markup of the site's compact standings table and its
 * games, each linking its game page when the snapshot holds it. A server component.
 */
export default function RoundRobin({ view }: { view: RoundRobinView }) {
  return (
    <section id={view.id} aria-labelledby={`${view.id}-heading`} className="sx-section sx-target min-w-0">
      <SectionHeader id={`${view.id}-heading`} kicker={view.name} meta={view.meta} />
      <div className="sx-two">
        {view.pools.map((pool) => (
          <div key={pool.key} className="min-w-0">
            {pool.name ? <h3 className="mt-0 mb-1 text-base font-bold">{pool.name}</h3> : null}
            <div className="sx-tablewrap">
              <table className="sx-table">
                <caption className="sr-only">{`${view.name}${pool.name ? ` ${pool.name}` : ''}: each team’s record in its pool games, ordered by record`}</caption>
                <thead>
                  <tr>
                    <th scope="col" className="sx-col-team">
                      Team
                    </th>
                    <th scope="col" className="sx-col-key">
                      W–L
                    </th>
                    <th scope="col">+/−</th>
                  </tr>
                </thead>
                <tbody>
                  {pool.rows.map((row) => {
                    const team = row.slug ? getTeamBySlug(row.slug) : undefined;
                    return (
                      <tr key={row.slug ?? row.name} data-team-slug={row.slug ?? undefined} className="relative">
                        <th scope="row" className="sx-col-team">
                          <span className="sx-teamcell">
                            {team ? <TeamMonogram team={team} size={24} /> : null}
                            <span>
                              {team ? (
                                <Link href={`/teams/${team.slug}`} prefetch={false} className="sx-rowlink min-w-0">
                                  {row.name}
                                </Link>
                              ) : (
                                row.name
                              )}
                            </span>
                          </span>
                        </th>
                        <td className="sx-num sx-col-key">{recordWords(row)}</td>
                        <td className="sx-num">{row.difference === null ? '–' : row.difference > 0 ? `+${row.difference}` : `${row.difference}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="sx-list mt-2">
              {pool.games.map((g) => (
                <li key={g.key} className="flex gap-3 py-2 text-sm">
                  {/* The space is for the page's plain text (a search snippet); the flex row draws none. */}
                  <span className="sx-num w-24 shrink-0 text-ink-2">{g.dateLabel}</span>{' '}
                  {g.href ? (
                    <Link href={g.href} prefetch={false} className="sx-link min-w-0">
                      {g.words}
                    </Link>
                  ) : (
                    <span className="min-w-0">{g.words}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {view.final ? (
        <p className="mt-4 mb-0">
          <span className="font-bold">{`Final, ${view.final.dateLabel}: `}</span>
          {view.final.href ? (
            <Link href={view.final.href} prefetch={false} className="sx-link">
              {view.final.words}
            </Link>
          ) : (
            view.final.words
          )}
        </p>
      ) : null}
      <p className="sx-note">Pools ordered by record, then point difference; the CCS’s own tiebreaks decide its places.</p>
    </section>
  );
}
