import Link from 'next/link';
import { Fragment } from 'react';
import type { RosterClubGroup } from './club-lines';
import type { RosterCommitLine } from './commit-line';
import type { RosterProfileLink } from './profile-links';
import ExternalLink from '../../ui/ExternalLink';

/**
 * The three recruiting lines of a row: shared with /recruiting (src/site/features/recruiting/RecruitingList.tsx),
 * which shows the same rows of every school's roster, so the two pages say the same thing.
 */
export interface RecruitingLineRow {
  name: string;
  commitment: RosterCommitLine | null;
  clubs: RosterClubGroup[];
  profiles: RosterProfileLink[];
}

export function Profiles({ row }: { row: Pick<RecruitingLineRow, 'name' | 'profiles'> }) {
  return (
    <span className="flex flex-wrap gap-x-4 text-cell text-ink-2">
      {row.profiles.map((profile) => (
        <Fragment key={profile.url}>
          {/* A space between the links, for the page's plain text; the flex line draws none. */}
          {' '}
          <ExternalLink href={profile.url} className="sx-action whitespace-nowrap">
            {/* Wrapped: `.sx-action` is inline-flex, which would trim the space after the sr-only
                name if it and the label were separate flex items ("Storey Lewis'sNCSA profile"). */}
            <span>
              <span className="sr-only">{row.name}&rsquo;s </span>
              {profile.label}
            </span>
          </ExternalLink>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A roster item's lines under the name: the facts (a caller's own), then the commitment, club and profile lines,
 * each a block. A space goes before each, for the page's plain text (a search snippet, a copied list): the lines
 * are blocks, so the space is never drawn, but without it a crawler that reads the text without the layout runs
 * one line into the next ("SophomoreDefenseDahlia Stanford's Hudl profile").
 */
export function RecruitingLines({ row, facts }: { row: RecruitingLineRow; facts: React.ReactNode }) {
  return (
    <>
      {facts ? (
        <>
          {' '}
          {facts}
        </>
      ) : null}
      {row.commitment ? (
        <>
          {' '}
          <Commitment row={row} />
        </>
      ) : null}
      {row.clubs.length > 0 ? (
        <>
          {' '}
          <Clubs row={row} />
        </>
      ) : null}
      {row.profiles.length > 0 ? (
        <>
          {' '}
          <Profiles row={row} />
        </>
      ) : null}
    </>
  );
}

export function Clubs({ row }: { row: RecruitingLineRow }) {
  return (
    <span className="block text-cell text-ink-2">
      {row.clubs.map((group, i) => (
        <span key={group.status}>
          {i > 0 ? ' ' : null}
          {/* Hidden from assistive technology: each link below says it in its own name. The no-break
              space keeps the label with its first club. */}
          <span aria-hidden="true" className="text-ink-3">
            {group.label}:
          </span>
          &nbsp;
          {group.clubs.map((club, j) => {
            // The comma, or the dot before the next group, inside the last link's nowrap span: the link is inline-flex,
            // an atomic inline, so a line could otherwise start with it.
            const punctuation = j < group.clubs.length - 1 ? ',' : i < row.clubs.length - 1 ? <>&nbsp;&middot;</> : null;
            const clubLink = (
              /* `prefetch={false}`: a link per row, to a static page (tests/ui/prefetch-policy). */
              /* `title`: hovering the club shows the player's team there ("ECNL G2008/09"), when a
                  source names one. It never gates a value: the club's page, which the link opens,
                  lists the team on the player's row. Not beside a team link (volleyball): the tie's free-text team
                  is often another season's than the one linked ("15-1" beside "2025-26: Panda 16-1"), and the
                  link says its own season. */
              <Link href={club.href} prefetch={false} title={club.teamLinks ? undefined : (club.team ?? undefined)} className="sx-action whitespace-nowrap">
                {/* One span, so inline-flex cannot trim the space after the sr-only name. */}
                <span>
                  <span className="sr-only">
                    {row.name}&rsquo;s {group.srLabel}:{' '}
                  </span>
                  {club.name}
                </span>
              </Link>
            );
            return (
              <span key={club.slug}>
                {j > 0 ? ' ' : null}
                {club.teamLinks ? (
                  /* Volleyball's build: the club's link, then each NCVA team her league roster cites, the season said in the
                      text ("(2025-26: Vision 17 Blue)": last season's team is never worded as this season's). Its own span,
                      so a line can break between the club and the team, and the link wraps in it (`whitespace-normal`): a
                      team's name runs to 41 characters, past a 320px row. The punctuation follows the last team, inside the
                      nowrap span, as the club link's does. */
                  <>
                    <span className="whitespace-nowrap">{clubLink}</span>
                    {club.teamLinks.map((team, k) => (
                      <Fragment key={team.href}>
                        {' '}
                        <span className="whitespace-nowrap">
                          (
                          <Link href={team.href} prefetch={false} className="sx-action whitespace-normal">
                            <span>
                              <span className="sr-only">{row.name}&rsquo;s club team in </span>
                              {`${team.season}: ${team.name}`}
                            </span>
                          </Link>
                          )
                          {k === club.teamLinks!.length - 1 ? punctuation : null}
                        </span>
                      </Fragment>
                    ))}
                  </>
                ) : (
                  <span className="whitespace-nowrap">
                    {clubLink}
                    {punctuation}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

export function Commitment({ row }: { row: RecruitingLineRow }) {
  const line = row.commitment!;
  return (
    <span className="block text-cell text-ink-2">
      {/* Hidden from assistive technology: the link says it in its own name. The no-break space
          keeps the label with the college. */}
      <span aria-hidden="true" className="text-ink-3">
        {line.label}:
      </span>
      &nbsp;
      {/* `prefetch={false}`: a link per row, to a static page (tests/ui/prefetch-policy). */}
      {/* Not nowrap, unlike a club name: a college without a short name shows its official one
          ("University of North Carolina at Chapel Hill"), which must wrap at 320px. */}
      <Link href={line.college.href} prefetch={false} className="sx-action">
        {/* One span, so inline-flex cannot trim the space after the sr-only name. */}
        <span>
          <span className="sr-only">
            {row.name}&rsquo;s {line.srLabel}:{' '}
          </span>
          {line.college.name}
          {/* Another sport is named after the college; field hockey goes without saying here. */}
          {line.sport ? <span aria-hidden="true"> ({line.sport})</span> : null}
        </span>
      </Link>
    </span>
  );
}
