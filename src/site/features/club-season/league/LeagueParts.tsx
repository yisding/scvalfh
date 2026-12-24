import { Fragment } from 'react';
import Link from 'next/link';

import PageHeader from '../../../layout/PageHeader';
import type { BracketView, PoolView } from './round-view';
import type { MatchSideView, MatchView } from './match-rows';
import type { StandingColumn, StandingRowView } from './age-group-view';
import type { TeamRef } from './links';

/**
 * The parts of the NCVA league's pages (DESIGN §41): the head with the source line, a team's name (a link only when the
 * team has a season page), the standings and pool tables (the site's compact table, `.sx-tablewrap` / `.sx-table`, as
 * the festival's pool tables), the match rows (the site's game-row grid, `.sx-games`, as the festival's game list: there
 * is no match page, so a row is not a link and a team's name is) and a bracket drawn in columns (`.sx-tie` boxes, the
 * playoff bracket's cell face). Server components only; nothing here is a client component.
 *
 * Words. A match's result is the sets won, the winner bold and the loser grey; a split match prints its sets ("1-1")
 * and no word. Nothing here says "Live": the league's pages are built from a file read once (DESIGN §39).
 */

/** The page head: the title, one meta line, the way back (a breadcrumb), then the source line every league page carries. */
export function LeagueHead({
  title,
  meta,
  crumbs,
  stamp,
}: {
  title: string;
  meta: React.ReactNode;
  crumbs: readonly { label: string; href: string }[];
  stamp: string;
}) {
  return (
    <>
      <PageHeader title={title} meta={meta}>
        <nav aria-label="Breadcrumb" className="sx-print-hide">
          <ol className="sx-linkrow">
            {crumbs.map((c) => (
              <li key={c.href}>
                <Link href={c.href} prefetch={false} className="sx-action whitespace-normal">
                  {c.label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </PageHeader>
      <p className="mt-3 mb-0 text-cell text-ink-2" data-league-stamp="">
        {stamp}
      </p>
    </>
  );
}

/** A team's name: a link to its season page, or plain text for a team without one. */
export function TeamName({ team, className = 'sx-link' }: { team: TeamRef; className?: string }) {
  return team.href ? (
    <Link href={team.href} prefetch={false} className={className}>
      {team.name}
    </Link>
  ) : (
    <span>{team.name}</span>
  );
}

/** A column head: the short form for the eye, the long form for a screen reader. */
export function Abbr({ short, long }: { short: string; long: string }) {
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
            {/* 24px tall at least: a seat with no source line holds the link alone (WCAG 2.2 SC 2.5.8). The name wraps, as in the tables. */}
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
 * placement bracket's layout (src/site/features/tournaments/event/PlacementBracket.tsx), so the shared stylesheet gains no rule.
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

/** A list of facts on one line, separated by middle dots, each its own element (for the plain text, spaces between). */
export function FactLine({ facts }: { facts: readonly string[] }) {
  return (
    <>
      {facts.map((f, i) => (
        <Fragment key={i}>
          {i > 0 ? ' · ' : null}
          <span>{f}</span>
        </Fragment>
      ))}
    </>
  );
}
