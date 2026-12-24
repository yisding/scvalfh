import Link from 'next/link';

import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { RegionSwitcher } from '../../../prefs/LeagueSwitcher';
import { spaced } from '../../../ui/spaced';

/**
 * The way between the two lists of clubs (DESIGN §75.3), in the same place on both: California's, at /clubs, and every
 * other state's, at /national-clubs. Beside it on /clubs is the site's NorCal/SoCal switch, whose half of California the
 * list shows. Field hockey's alone; in the other builds /clubs has the switch in its ScopeBar.
 */
const LISTS = [
  { id: 'california', href: '/clubs', label: 'California' },
  { id: 'national', href: NATIONAL_CLUBS_PATH, label: 'National' },
] as const;

export function ClubLists({ current }: { current: (typeof LISTS)[number]['id'] }) {
  return (
    <div className="sx-print-hide flex flex-wrap items-center justify-between gap-x-3 gap-y-3 border-b border-hairline py-2">
      <nav aria-label="Clubs from" className="sx-seg">
        {spaced(
          LISTS.map((list) => (
            <Link key={list.id} href={list.href} prefetch={false} className="sx-opt" aria-current={list.id === current ? 'page' : undefined}>
              {list.label}
            </Link>
          )),
        )}
      </nav>
      {current === 'california' ? <RegionSwitcher /> : null}
    </div>
  );
}

export default ClubLists;
