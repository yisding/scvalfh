/**
 * An NCVA league bracket drawn in columns (DESIGN §41): `.sx-tie` boxes, the playoff bracket's cell face.
 */

import { TeamName } from './LeagueParts';
import type { MatchSideView } from './match-rows';
import type { BracketView } from './round-view';

function BoxLine({ side }: { side: MatchSideView }) {
  return (
    <div
      className="sx-tie-line border-t border-hairline"
      data-won={side.result === 'won' ? '' : undefined}
      data-lost={side.result === 'lost' ? '' : undefined}
    >
      <span className="flex min-w-0 flex-col py-1 leading-5">
        {side.slot ? <span className="text-cell font-normal text-ink-2">{side.slot}</span> : null}{' '}
        {side.team ? (
          <span className="min-w-0 wrap-anywhere">
            {/* 24px tall at least: a seat with no source line holds the link alone (WCAG 2.2 SC 2.5.8). The name wraps,
                as in the tables. */}
            <TeamName team={side.team} className="sx-link inline-block max-w-full min-h-6 align-top" />
          </span>
        ) : (
          <span className="text-cell font-normal text-ink-3">To be decided</span>
        )}
      </span>{' '}
      {side.sets !== null ? <span className="sx-num sx-tie-score">{side.sets}</span> : null}
    </div>
  );
}

/**
 * A bracket in columns, as the tracking labels draw it: a match fed by another match of the bracket sits one column to
 * its right. Each box: the match, its time and court, then each seat's source over its team and sets won, the set
 * points under. Columns stack on a phone and sit two to a row from 1024px, in play order either way: the festival's
 * placement bracket's layout (src/site/features/tournaments/event/PlacementBracket.tsx), so the shared stylesheet gains
 * no rule.
 */
export function LeagueBracket({ bracket, label }: { bracket: BracketView; label: string }) {
  if (bracket.columns.length === 0) return <p className="sx-empty mt-2 max-w-prose">No match of this bracket is posted.</p>;
  return (
    <div className="mt-2 grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-2" role="group" aria-label={label}>
      {bracket.columns.map((col, i) => (
          <ol key={i} className="m-0 flex min-w-0 list-none flex-col gap-3 p-0">
            {col.map((m) => (
              <li key={m.key}>
                <div className="sx-tie" data-state={m.status === null ? 'final' : undefined}>
                  <div className="flex min-h-7 flex-wrap items-center gap-x-2 px-2 text-cell text-ink-2">
                    <span className="font-semibold text-ink">{m.label}</span> <time dateTime={m.dateTime}>{m.day ? `${m.day}, ${m.time}` : m.time}</time>{' '}
                    <span>{m.court}, {m.site}</span>
                  </div>{' '}
                  <BoxLine side={m.sides[0]} /> <BoxLine side={m.sides[1]} />{' '}
                  {m.points || m.status ? <div className="sx-tie-note text-ink-2">{m.points ?? m.status}</div> : null}
                </div>
              </li>
            ))}
          </ol>
      ))}
    </div>
  );
}
