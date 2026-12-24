import Link from 'next/link';
import { Fragment } from 'react';

import type { ClubPageView, ClubPlayerRow } from '../../shared/clubs/club-page';
import { SCHOOL_LINK, SchoolFace } from '../../shared/players/SchoolFace';
import { SourcesLine } from '../../shared/players/SourcesLine';

/**
 * A club page's players (DESIGN §33): only players on the tracked varsity rosters, and the JV lists' where JV ties are
 * listed (each marked JV), each with the public pages that tie them to the club. Current ties first, then earlier or
 * merely listed ones; by last name within each (then school, for two players of one name). One line above the list says
 * recall is partial, as the empty line does: under a count, a bare list otherwise reads as every tracked player the
 * club has.
 *
 * Privacy (DESIGN §17.2): a row is a roster row of this site, by its own spelling, and shows what the team page already
 * shows (name, school, grade) plus the club team, the status in words and the links. The quotes, the basis and the
 * confidence the data file keeps are not in the view at all (src/site/shared/clubs/club-page.ts).
 *
 * The two groups get an h3 each only when both exist: a lone "Current" over the only list adds a heading level and no
 * information, and every row states its own status.
 */

/**
 * An entry, in `sx-auto` columns with a hairline under each (the team roster's layout): the name; the school, linking
 * that team's roster, then the grade and the club team; the status on its own line, never `nowrap` ("Listed by the
 * Gilroy Dispatch, Jul 18, 2025" is about 300px wide); the sources.
 */
function PlayerRow({ row }: { row: ClubPlayerRow }) {
  return (
    <li className="min-w-0 border-b border-hairline py-1.5">
      <span className="block text-body font-semibold text-ink">{row.name}</span>
      {' '}
      <span className="flex flex-wrap items-center gap-x-3 text-cell text-ink-2">
        {/* `prefetch={false}`: one link per row, to a static team page
            (tests/architecture/prefetch-policy.test.ts). */}
        <Link href={row.school.href} prefetch={false} className={SCHOOL_LINK}>
          <SchoolFace school={row.school} />
        </Link>
        {/* The spaces between the parts and lines are for the page's plain text (a search snippet); the parts are
            flex items and the lines blocks, so none is drawn. */}
        {row.facts.map((fact, i) => (
          <Fragment key={i}>
            {' '}
            <span>{fact}</span>
          </Fragment>
        ))}
      </span>
      {' '}
      <span className="block text-cell text-ink-2">{row.status}</span>{' '}
      <SourcesLine name={row.name} sources={row.sources} />
    </li>
  );
}

export interface ClubPlayersProps {
  view: ClubPageView;
  /**
   * How many of the club's rows are listed under a team above, when the build groups a club's players by team
   * (src/site/features/club-season/club-league-view.ts): `view.groups` then holds the rest, the rows on no team with a
   * page here. 0 or left out: one list of every player.
   */
  underTeams?: number;
}

export function ClubPlayers({ view, underTeams = 0 }: ClubPlayersProps) {
  if (underTeams > 0) return <GroupedRest view={view} underTeams={underTeams} />;
  if (view.groups.length === 0) {
    return (
      <p className="sx-empty max-w-prose">
        No player on this site&rsquo;s {view.rosters} is tied to {view.name}. No public page we found ties
        one of them to this club; that does not mean none plays for it. Checked {view.checkedOn}.
      </p>
    );
  }
  const labelled = view.groups.length > 1;
  return (
    <div>
      <p className="sx-note mt-0 mb-2 max-w-prose">
        Only players on the {view.trackedTeams} {view.rosters} this site tracks, each with the public
        pages that tie them to {view.name}. Recall is partial: a player not listed here may still play
        for {view.name}.
      </p>
      {view.groups.map((group, i) => (
        <div key={group.id} className={i > 0 ? 'mt-6' : undefined}>
          {labelled ? <h3 className="m-0 text-lead text-ink">{group.heading}</h3> : null}
          <ul className="sx-auto m-0 list-none p-0">
            {group.rows.map((row) => (
              <PlayerRow key={row.key} row={row} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * The players' section when the club's players are grouped by team: the lede, a sentence saying how many are under
 * their team above, then the rest under "No team page", split into current and earlier (h4 labels when both exist,
 * under the h3). The heading says what they lack, not "No team named": many of them print the team their tie names, a
 * team with no page here, a club's own list or a season with no file.
 */
function GroupedRest({ view, underTeams }: { view: ClubPageView; underTeams: number }) {
  const rest = view.groups.reduce((n, g) => n + g.rows.length, 0);
  const labelled = view.groups.length > 1;
  return (
    <div>
      <p className="sx-note mt-0 mb-2 max-w-prose">
        Only players on the {view.trackedTeams} {view.rosters} this site tracks, each with the public pages that tie
        them to {view.name}. Recall is partial: a player not listed here may still play for {view.name}.{' '}
        {rest === 0
          ? `Each is listed above, under the team whose league roster names her.`
          : `${underTeams === 1 ? '1 is listed above, under' : `${underTeams} are listed above, each under`} the team whose league roster names her; ${rest === 1 ? 'the one below has' : `the ${rest} below have`} no team page here.`}
      </p>
      {rest > 0 ? (
        <>
          <h3 className="m-0 text-lead text-ink">No team page</h3>
          {view.groups.map((group, i) => (
            <div key={group.id} className={i > 0 ? 'mt-6' : undefined}>
              {labelled ? <h4 className="m-0 text-lead text-ink">{group.heading}</h4> : null}
              <ul className="sx-auto m-0 list-none p-0">
                {group.rows.map((row) => (
                  <PlayerRow key={row.key} row={row} />
                ))}
              </ul>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}

export default ClubPlayers;
