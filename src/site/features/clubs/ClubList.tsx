import { Fragment } from 'react';
import Link from 'next/link';

import { listWords } from '../../../core/words';
import ClubLogo from '../../ui/ClubLogo';
import { spaced } from '../../ui/spaced';
import type { ClubIndexRow } from './clubs-index-view';

/**
 * One region's clubs on /clubs (DESIGN §33): the clubs a public page ties a tracked player to, each
 * an entry (the display name linking the club's page, the full name and city, how many players,
 * current and earlier stated apart, and their schools), in `sx-auto` columns with a hairline under
 * each. In field hockey's build a club with a team at a tournament here is an entry too, with how many. The clubs with
 * nothing to say follow in ONE plain line of names, each still a link to its page: an entry apiece would be a column of
 * "none found".
 *
 * In volleyball's build each club gains its teams in the NCVA league (`league`: "21 teams in the NCVA Girls Power
 * League 2025-26"), a line of its entry, or in brackets after its name in the line of clubs with no tied player
 * (DESIGN §17.7). Absent in every other build.
 *
 * The name link is the main way into every club page, so it is 44px tall on a touch screen. It carries
 * `prefetch={false}` for the reason every per-row link does (tests/architecture/prefetch-policy.test.ts): Next would
 * otherwise download each club page as the list scrolls into view. Nothing here is nowrap: the full names, the long
 * cities and the school lists must reflow at 320px.
 */
export interface ClubListProps {
  clubs: ClubIndexRow[];
}

const NAME_LINK = 'sx-teamlink inline-flex min-h-7 items-center text-body font-semibold text-ink pointer-coarse:min-h-11';

/** What a club's entry says, beside its logo where the build's clubs have them. */
const entry = (club: ClubIndexRow) => (
  <>
    <Link href={club.href} prefetch={false} className={NAME_LINK}>
      {club.name}
    </Link>
    {/* The spaces between the lines and parts are for the page's plain text (a search snippet); none
        is drawn (src/site/ui/spaced.ts). */}
    {' '}
    {club.subline ? (
      <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
        {spaced(club.subline.split(' · ').map((part) => <span key={part}>{part}</span>))}
      </span>
    ) : null}
    {' '}
    <span className="block text-cell text-ink">{club.countLine}</span>{' '}
    {/* Volleyball's: the club's teams in the NCVA league, one line per event, in a fragment of its own, so an
        entry with none carries nothing of it. */}
    {club.league ? (
      <>
        {/* No "Schools:" line here (DESIGN §46.5): in a build with the league's teams (`league` is set,
            though it may be empty) an entry is found by its name and area, and the schools' names (up to
            fifteen a club) made the list thirteen phone screens long. The club's page lists every player with
            her school. */}
        {club.league.map((line) => (
          <Fragment key={line}>
            {' '}
            <span className="block text-cell text-ink-2">{line}</span>
          </Fragment>
        ))}
      </>
    ) : club.schools.length > 0 ? (
      <span className="block text-cell text-ink-2">Schools: {listWords(club.schools)}</span>
    ) : null}
  </>
);

export function ClubList({ clubs }: ClubListProps) {
  const listed = clubs.filter((club) => club.current + club.other + club.tournaments > 0);
  const rest = clubs.filter((club) => club.current + club.other + club.tournaments === 0);
  return (
    <>
      {listed.length > 0 ? (
        <ul className="sx-auto m-0 list-none p-0">
          {listed.map((club) =>
            club.logo === undefined ? (
              <li key={club.slug} className="min-w-0 border-b border-hairline py-1.5">
                {entry(club)}
              </li>
            ) : (
              <li key={club.slug} className="sx-logorow border-b border-hairline py-1.5">
                <ClubLogo logo={club.logo} name={club.name} /> <div>{entry(club)}</div>
              </li>
            ),
          )}
        </ul>
      ) : null}
      {rest.length > 0 ? (
        <p className="sx-note max-w-prose">
          {rest[0].countLine}:{' '}
          {rest.map((club, i) =>
            club.league && club.league.length > 0 ? (
              <Fragment key={club.slug}>
                {i > 0 ? ', ' : null}
                <Link href={club.href} prefetch={false}>
                  {club.name}
                </Link>
                {` (${club.league.join('; ')})`}
              </Fragment>
            ) : (
              <Fragment key={club.slug}>
                {i > 0 ? ', ' : null}
                <Link href={club.href} prefetch={false}>
                  {club.name}
                </Link>
              </Fragment>
            ),
          )}
        </p>
      ) : null}
    </>
  );
}

export default ClubList;
