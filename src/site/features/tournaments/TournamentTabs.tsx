import Link from 'next/link';

/**
 * The tab row of the pages that lead to every tournament page (DESIGN §74.6, §75.3): the tournaments, the clubs that play
 * them, and the club calendar. The clubs are two lists, California's at /clubs and every other state's at
 * /national-clubs, with a switch between them (clubs/ClubLists.tsx). Field hockey's alone.
 */
const TABS = [
  { id: 'tournaments', href: '/tournaments', label: 'Tournaments' },
  { id: 'clubs', href: '/clubs', label: 'Clubs' },
  { id: 'calendar', href: '/club-calendar', label: 'Calendar' },
] as const;

/** `exact`: false on a page under a tab (/national-clubs), whose link still leads somewhere else. */
export function TournamentTabs({ current, exact = true }: { current: (typeof TABS)[number]['id']; exact?: boolean }) {
  return (
    <nav aria-label="Tournaments" className="sx-print-hide">
      <ul className="sx-tabs">
        {TABS.map((tab) => (
          <li key={tab.id}>
            <Link href={tab.href} prefetch={false} className="sx-tab" aria-current={tab.id === current ? (exact ? 'page' : 'true') : undefined}>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default TournamentTabs;
