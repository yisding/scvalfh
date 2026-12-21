import Link from 'next/link';

import type { LocalTeamRow } from './past-results-view';
import TeamTieLinks from './TeamTieLinks';

/**
 * The teams of clubs on this site at one edition (DESIGN §44): each team's name linked to its row on the division page,
 * its club linked to the club page (a joint squad's clubs each linked, "Joint squad of RUSH and VCRD", DESIGN §51.3),
 * then the division, record and finish. A list, not a table: each entry wraps
 * whole at 320px, as the club calendar's entries do. Every link carries `prefetch={false}` (a list).
 */
export function LocalTeamList({ teams, showDivision = true }: { teams: readonly LocalTeamRow[]; showDivision?: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {teams.map((t) => (
        <li key={t.key} className="min-w-0 border-b border-hairline py-2">
          <Link href={t.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
            {t.name}
          </Link>{' '}
          <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
            <TeamTieLinks tie={t.tie} className="inline-flex min-h-6 items-center" />{' '}
            {showDivision ? <span>{t.division}</span> : null} {t.record ? <span>{t.record}</span> : null}{' '}
            {t.finish ? <span className="font-semibold text-ink">{t.finish}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default LocalTeamList;
