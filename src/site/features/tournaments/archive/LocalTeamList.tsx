import Link from 'next/link';

import type { LocalTeamRow } from './club-ties';
import TeamTieLinks from './TeamTieLinks';

/**
 * The California teams at one edition (DESIGN §44, §71.2): each team's name linked to its games on the division page,
 * then the division, record and finish, and its club where the name does not say it (a joint squad's clubs each,
 * "Joint squad of RUSH and VCRD", DESIGN §51.3). A list, not a table: each entry wraps
 * whole at 320px, as the club calendar's entries do. Every link carries `prefetch={false}` (a list).
 */
export function LocalTeamList({ teams, showDivision = true }: { teams: readonly LocalTeamRow[]; showDivision?: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {teams.map((t) => (
        <li key={t.key} className="min-w-0 border-b border-hairline py-2">
          <Link href={t.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center text-body font-semibold">
            {t.name}
          </Link>{' '}
          <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
            {showDivision ? <span>{t.division}</span> : null} {t.record ? <span>{t.record}</span> : null}{' '}
            {t.finish ? <span className="font-semibold text-ink">{t.finish}</span> : null}{' '}
            {t.tie ? <TeamTieLinks tie={t.tie} className="inline-flex min-h-6 items-center" /> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default LocalTeamList;
