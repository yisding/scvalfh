import { plural } from '../../../../core/words';
import OpenAtHash from '../../../ui/OpenAtHash';
import TeamName from './TeamName';
import TeamRun from './TeamRun';
import type { TeamRowView } from './division-view';

/**
 * Every team of an archived division in the order it finished (DESIGN §74.2): its place, its name linked to its club,
 * its record over every game, and its games folded under it. The row's id is the target of a club page's link, which
 * opens the games. The champion's are at the top of the page ("How WC Eagles won"), so its row links there.
 */
export function TeamFinishes({ rows, more }: { rows: readonly TeamRowView[]; more: readonly TeamRowView[] }) {
  return (
    <>
      <OpenAtHash />
      <Rows rows={rows} places={rows.some((t) => t.place !== null)} />
      {more.length > 0 ? (
        <details className="sx-disclosure">
          <summary>The other {plural(more.length, 'team')}</summary>
          <Rows rows={more} places={false} />
        </details>
      ) : null}
    </>
  );
}

function Rows({ rows, places }: { rows: readonly TeamRowView[]; places: boolean }) {
  return (
    <ol className="m-0 list-none p-0">
      {rows.map((t) => {
        // The champion's games, and so its anchor, are at the top of the page.
        const above = t.run.length === 0 && t.place === 1;
        return (
          <li
            key={t.key}
            id={above ? undefined : t.anchor}
            data-open-at-hash=""
            className="sx-target flex min-w-0 scroll-mt-24 flex-wrap items-baseline gap-x-3 border-b border-hairline py-1.5"
          >
            {places ? (
              <span className="sx-num w-7 shrink-0 text-ink-2">
                {t.place}
                {t.workedOut ? '*' : null}
              </span>
            ) : null}{' '}
            <span className="min-w-0 flex-1 text-body">
              <TeamName team={t.team} className="inline-flex min-h-6 items-center" />{' '}
              {t.finish || t.forfeits ? <span className="block text-cell text-ink-2">{[t.finish, t.forfeits].filter(Boolean).join(' · ')}</span> : null}
            </span>{' '}
            {t.record ? <span className="sx-num shrink-0 text-ink-2">{t.record}</span> : null}{' '}
            {t.run.length > 0 ? (
              <details className="sx-disclosure min-w-0 open:w-full">
                <summary>
                  {plural(t.run.length, 'game')}
                  <span className="sr-only"> &mdash; {t.team.name}</span>
                </summary>
                <TeamRun games={t.run} />
                {t.roster ? (
                  <p className="m-0">
                    <RosterLink href={t.roster} team={t.team.name} />
                  </p>
                ) : null}
              </details>
            ) : above ? (
              <>
                {t.roster ? <RosterLink href={t.roster} team={t.team.name} /> : null}{' '}
                <a href={`#${t.anchor}`} className="sx-action">
                  How they won
                </a>
              </>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function RosterLink({ href, team }: { href: string; team: string }) {
  return (
    <a href={href} className="sx-action">
      Roster<span className="sr-only"> of {team}</span>
    </a>
  );
}

export default TeamFinishes;
