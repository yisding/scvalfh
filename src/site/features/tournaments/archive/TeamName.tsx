import Link from 'next/link';

import type { TeamNameModel } from './result-line';

/**
 * A team's name on an archived page (DESIGN §71.1): a link to its club's one page, plain text where the team is tied to
 * no club; a California club's is bold. An archived team has no page of its own, so the club's is where its name leads.
 * `prefetch={false}`: a page holds hundreds.
 */
export function TeamName({ team, strong = false, className = '' }: { team: TeamNameModel; strong?: boolean; className?: string }) {
  const face = [strong ? 'font-bold' : team.california ? 'font-semibold' : '', className].filter(Boolean).join(' ') || undefined;
  if (!team.href) return <span className={face}>{team.name}</span>;
  return (
    <Link href={team.href} prefetch={false} className={face ? `sx-link ${face}` : 'sx-link'}>
      {team.name}
    </Link>
  );
}

export default TeamName;
