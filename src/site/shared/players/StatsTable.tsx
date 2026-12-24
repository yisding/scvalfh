import { Fragment } from 'react';
import { JerseyNumber } from '../../ui/JerseyNumber';
import MissingValue from '../../ui/MissingValue';
import type { StatTable } from './stat-table';
import { statText } from './stat-table';

/**
 * The team page's player stats (DATA-SOURCES §1.1k): season totals as the coach entered them on MaxPreps.
 *
 * The field tables are real `<table>`s — a stat line is tabular data a reader scans down a column
 * — kept to at most five numeric columns so they fit 320px without a scroller (DESIGN §10.8):
 * Scoring always, a second table only for the extra stats this team tracks. A goalkeeper is a
 * name over a list of label-over-value cells instead, because a team can track ten goalie stats.
 * Each group is headed by an h3; nothing is boxed (DESIGN §33).
 *
 * Column heads are abbreviations a reader may not know (GWG, SOG), so each head carries its full
 * name for a screen reader and the legend under the tables spells every one out.
 *
 * Each name links the player's row in the roster section below (`#player-jane-doe`) and has the
 * grade and position that row prints under it, where the stat line joins a roster row.
 *
 * Goals, assists and saves a coach wrote in a game note instead (src/domain/players/note-stats.ts) are added in, and every
 * row or card holding one carries a mark that the list of noted games under the tables explains.
 */

/** The mark on a row or card whose numbers include a game note; a screen reader hears why. */
export function NotedMark() {
  return (
    <>
      <sup aria-hidden="true" className="ml-0.5 text-ink-2">
        *
      </sup>
      <span className="sr-only"> (includes a game note)</span>
    </>
  );
}

/**
 * A player's name, linked to their roster row further down the team page (`#player-jane-doe`,
 * src/site/shared/players/player-anchors.ts) where the stat line joins one; plain text where it does not.
 * A team-name link's face: ink, underlined on hover. `standalone` is for a name that is the only
 * thing in its block (a goalkeeper card's heading with no number): there the link must be a 24px
 * target itself (WCAG 2.5.8; scripts/checks/a11y-axe.mjs), where in a table the row is what is aimed at.
 */
export function PlayerName({ name, href, standalone = false }: { name: string; href: string | undefined; standalone?: boolean }) {
  return href ? (
    <a href={href} className={standalone ? 'sx-teamlink inline-block min-h-6' : 'sx-teamlink'}>
      {name}
    </a>
  ) : (
    <>{name}</>
  );
}

/**
 * The grade and position the player's roster row prints ("Junior · Midfield"), on a line of their
 * own under the name, as /leaders prints them; nothing where the line joins no roster row (and on
 * the game page, which passes none). The dot is drawn, a screen reader hears a comma.
 *
 * The line wraps after the dot and after each slash of a multi-position entry, never inside a
 * position: it is the widest thing in the name column, and kept whole, "Junior · Outside hitter /
 * Defensive specialist" (St. Ignatius volleyball) held that column at 325px, pushing a five-column
 * table 63px past its 544px group and over the table beside it at 1280, and past a 320px phone. In a table narrower
 * than 28rem (`.sx-stats`, app/globals.css) a position wraps between its words too.
 */
export function Facts({ facts }: { facts: string[] | undefined }) {
  if (!facts || facts.length === 0) return null;
  return (
    <span className="sx-facts block text-cell font-normal text-ink-2">
      {/* Keeps the line off the name in the page's plain text (a search snippet); a line's start draws no space. */}
      {' '}
      {facts.map((fact, i) => {
        const parts = fact.split(' / ');
        return (
          <Fragment key={fact}>
            {i > 0 ? (
              <>
                <span aria-hidden="true" className="whitespace-nowrap">
                  {' ·'}
                </span>
                <span className="sr-only">,</span>{' '}
              </>
            ) : null}
            {parts.map((part, j) => (
              <Fragment key={j}>
                {j > 0 ? ' ' : null}
                <span className="sx-position">
                  {part}
                  {j < parts.length - 1 ? ' /' : ''}
                </span>
              </Fragment>
            ))}
          </Fragment>
        );
      })}
    </span>
  );
}

/** A stat table of the team page's shape; the game page's Game stats section uses it too. */
export function StatsTable({ table, caption }: { table: StatTable; caption: string }) {
  // The number slot is the table's, not the row's: when any row has a number, every row keeps the
  // box (a dash where none is listed, as on the roster), so every name starts at x=48. Drawn only
  // for the rows that had one, Marin Catholic's names started at 48 or 16 down one column. Two
  // characters fit 24px; "21/88" (Valley Christian) needs 44px, as the roster's wide column does.
  const numbered = table.rows.some((r) => r.jersey);
  const numberWidth = table.rows.some((r) => (r.jersey?.length ?? 0) > 2) ? 'w-11' : 'w-6';
  // The 56px floor under each stat head evens the columns out, but five of them are 280px before a
  // name, so it is keyed to the width the table has (`@container`), not the viewport's: the game
  // page sets two teams' tables side by side in 280px columns at 1024 (360 at 1280), where a
  // viewport `sm:` floor pushed the table 120px past its strip. From 28rem it fits five columns
  // and a name; below that the columns take their own width, as on a phone, and `.sx-stats` (app/globals.css) draws
  // the cells tighter so five columns and a name fit 320px.
  return (
    <div className="sx-stats max-w-[34rem] min-w-0">
      <table className="sx-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-full text-left">
              Player
            </th>
            {table.columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className="text-right @md:min-w-14"
              >
                <span aria-hidden="true">{c.label}</span>
                <span className="sr-only"> {c.title}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="text-left font-normal whitespace-normal">
                {/* Wraps rather than truncating, so a long name lowers the row instead of
                    pushing the numbers past a 320px screen (HistoryStandingsTable's rule). The
                    number is its own fixed box beside the name, so a wrapped name's second line
                    starts under the first, never under the number. */}
                <span className="flex items-baseline text-body text-ink">
                  {numbered ? (
                    <span className={['sx-num mr-2 shrink-0 text-right text-cell text-ink-2', numberWidth].join(' ')}>
                      <JerseyNumber number={row.jersey ?? null} />
                    </span>
                  ) : null}
                  <span className="min-w-0">
                    <PlayerName name={row.name} href={row.href} />
                    {row.noted ? <NotedMark /> : null}
                    <Facts facts={row.facts} />
                  </span>
                </span>
              </th>
              {row.values.map((v, i) => (
                <td
                  key={table.columns[i].key}
                  className="sx-num text-right"
                >
                  {(row.texts ? row.texts[i] : statText(v)) ?? <MissingValue words="not recorded" />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
