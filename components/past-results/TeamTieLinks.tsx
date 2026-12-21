import Link from 'next/link';
import { Fragment } from 'react';

import type { TeamTie } from './past-results-view';

/**
 * A team's club on this site, linked to its page, as the archive's lists print it (DESIGN §44, §58); a joint squad's
 * clubs (§51.3) in one plain line, "Joint squad of RUSH and VCRD", each club linked to its page. A club page passes
 * the squad's other clubs with `lead` "Joint squad with". `className` is each link's. Every link carries
 * `prefetch={false}` (a list).
 */
export function TeamTieLinks({ tie, className, lead = 'Joint squad of' }: { tie: TeamTie; className?: string; lead?: string }) {
  const links = tie.clubs.map((c) => (
    <Link key={c.slug} href={c.href} prefetch={false} className={className}>
      {c.name}
    </Link>
  ));
  if (!tie.joint) return links[0] ?? null;
  return (
    <span>
      {lead}{' '}
      {links.map((link, i) => (
        <Fragment key={tie.clubs[i].slug}>
          {i === 0 ? null : i === links.length - 1 ? ' and ' : ', '}
          {link}
        </Fragment>
      ))}
    </span>
  );
}

export default TeamTieLinks;
