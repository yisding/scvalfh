import Link from 'next/link';
import { Fragment } from 'react';

import type { TeamTie } from './club-ties';

/**
 * A team's club, linked to its one tournament page, as an edition's list of California teams prints it (DESIGN §74.1); a
 * joint squad's clubs (§51.3) in one plain line, "Joint squad of RUSH and VCRD", each club linked to its page. `className`
 * is each link's. Every link carries `prefetch={false}` (a list).
 */
export function TeamTieLinks({ tie, className }: { tie: TeamTie; className?: string }) {
  const links = tie.clubs.map((c) => (
    <Link key={c.slug} href={c.href} prefetch={false} className={className}>
      {c.name}
    </Link>
  ));
  if (!tie.joint) return links[0] ?? null;
  return (
    <span>
      Joint squad of{' '}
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
