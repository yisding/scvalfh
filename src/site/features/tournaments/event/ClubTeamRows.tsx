import Link from 'next/link';

import type { ClubTeamRow } from './team-row';

/**
 * A club's teams at one tournament (DESIGN §74.1), the same rows for a live event and an archived one: the name, linked
 * to the team's games, its record at the right, and under them its age group and how it did.
 */
export function ClubTeamRows({ teams }: { teams: readonly ClubTeamRow[] }) {
  return (
    <ul className="m-0 list-none p-0">
      {teams.map((t) => (
        <li key={t.key} className="min-w-0 border-t border-hairline py-1.5">
          <span className="flex items-baseline justify-between gap-x-3 text-body">
            <FollowedName slug={t.slug}>
              <Link href={t.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                {t.name}
              </Link>
            </FollowedName>{' '}
            {t.record ? <span className="sx-num shrink-0">{t.record}</span> : null}
          </span>{' '}
          <span className="block text-cell text-ink-2">
            {t.age}
            {t.outcome ? <> · {t.champion ? <strong className="font-semibold text-ink">{t.outcome}</strong> : t.outcome}</> : null}
            {t.then ? (
              <>
                , then{' '}
                <Link href={t.then.href} prefetch={false} className="sx-link">
                  {t.then.words}
                </Link>
              </>
            ) : null}
            {t.status ? ` · ${t.status}` : null}
            {t.jointWith.map((c, i) => (
              <span key={c.href}>
                {i === 0 ? ' · joint squad with ' : ' and '}
                <Link href={c.href} prefetch={false} className="sx-link">
                  {c.name}
                </Link>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A live event's team name with the star a follower sees (./event-follow-css.ts); any other name as it is. */
export function FollowedName({ slug, children }: { slug: string | null; children: React.ReactNode }) {
  if (slug === null) return <span className="min-w-0">{children}</span>;
  return (
    <span className="min-w-0" data-fest-team={slug}>
      {children}
      <span className="sx-pin-note" hidden>
        {' Following '}
      </span>
    </span>
  );
}

export default ClubTeamRows;
