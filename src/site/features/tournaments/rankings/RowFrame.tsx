import type { CSSProperties, ReactNode } from 'react';

import { GOALS, goals, rankText, span, track, type Entry, type Page, type PageStanding, type RankingsKind } from './listing';

/**
 * One entry of a page of rankings (DESIGN §78), as the server writes it: its row in the first view, which opens on
 * `children`. The browser rewrites the row for the other views and moves it (rankings-list.ts), by the attributes and
 * classes here.
 *
 * The figures at the right are read out as one sentence instead (`data-say`). An empty figure is the no-value dash:
 * app/globals.css writes it, and in the open part's table the words for a screen reader.
 */
export interface RowFrameProps<V extends string, E extends Entry<V>, P extends Page<V, E>> {
  /** Its place in the page's entries, by which the browser's code knows it. */
  index: number;
  page: P;
  kind: RankingsKind<V, E, P>;
  children: ReactNode;
}

export function RowFrame<V extends string, E extends Entry<V>, P extends Page<V, E>>({ index, page, kind, children }: RowFrameProps<V, E, P>) {
  const entry = page.clubs[index]!;
  const [view] = kind.views;
  const s = entry.views[view];
  const [low, high, place] = s ? track(s, page.counts[view]) : [];
  return (
    <li
      id={`c-${entry.slug}`}
      data-c={index}
      data-un={s ? undefined : ''}
      data-wait={entry.was ? '' : undefined}
      style={s ? ({ '--a': low, '--b': high, '--p': place } as CSSProperties) : undefined}
    >
      <details name={kind.one}>
        <summary className="sx-rk-row">
          <span className="sx-rk-no">
            <span>{rankText(entry, view)}</span> <small aria-hidden="true">{s ? span(s.range) : ''}</small>
          </span>{' '}
          <span>
            <span className="sx-rk-nm">{entry.name}</span>{' '}
            <span className="sx-rk-sub">
              <span>{entry.place}</span>{' '}
              <span className="sx-rk-tg">
                {kind.tags(entry, view).flatMap((tag, i) => [i > 0 ? ' ' : null, <span key={tag}>{tag}</span>])}
              </span>
            </span>
          </span>{' '}
          <span className="sr-only" data-say="">
            {kind.sentence(entry, view)}
          </span>{' '}
          <span className="sx-rk-co" aria-hidden="true">
            {kind.cells(entry, view).flatMap((text, i) => [i > 0 ? ' ' : null, <span key={i}>{text}</span>])}
          </span>
        </summary>
        <div className="sx-rk-more">{children}</div>
      </details>
      <span className="sx-rk-trk" aria-hidden="true" />
    </li>
  );
}

/** Where an entry stands in each view: the same table whichever view the page is in. */
export function StandingsTable<V extends string>({
  head,
  views,
  label,
  standings,
  last,
  lastHead = 'Last season',
}: {
  /** Over the views' names: 'Ages'. */
  head: string;
  /** The page's first view first. */
  views: readonly V[];
  label: Readonly<Record<V, string>>;
  standings: { readonly [K in V]?: PageStanding };
  last: { readonly [K in V]?: number };
  lastHead?: string;
}) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{head}</th>
          <th scope="col">Rank</th>
          <th scope="col">Likely</th>
          <th scope="col">{GOALS}</th>
          <th scope="col">{lastHead}</th>
        </tr>
      </thead>
      <tbody>
        {views.map((view, i) => {
          const s = standings[view];
          return (
            <tr key={view} data-v={view} data-on={i === 0 ? '' : undefined}>
              <th scope="row">{label[view]}</th>
              <td>{s?.rank}</td>
              <td>{s && span(s.range)}</td>
              <td>{s?.goals === undefined ? null : goals(s.goals)}</td>
              <td>{last[view]}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
