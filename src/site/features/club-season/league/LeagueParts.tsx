import Link from 'next/link';
import { Fragment } from 'react';
import PageHeader from '../../../layout/PageHeader';
import type { TeamRef } from './links';

/**
 * What every page of the NCVA league shares (DESIGN §41): the head with the source line, a team's name (a link only
 * when the team has a season page) and a line of facts. The tables are LeagueTables.tsx, the matches MatchList.tsx, a
 * bracket LeagueBracket.tsx. Server components only.
 */

/**
 * The page head: the title, one meta line, the way back (a breadcrumb), then the source line every league page carries.
 */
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
