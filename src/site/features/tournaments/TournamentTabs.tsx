import Link from 'next/link';

/**
 * The tab row of the three pages that lead to every tournament page (DESIGN §71.6): the tournaments, the clubs that play
 * them, and the club calendar. Field hockey's alone.
 */
const TABS = [
  { id: 'tournaments', href: '/tournaments', label: 'Tournaments' },
  { id: 'clubs', href: '/national-clubs', label: 'National clubs' },
  { id: 'calendar', href: '/club-calendar', label: 'Calendar' },
] as const;

export function TournamentTabs({ current }: { current: (typeof TABS)[number]['id'] }) {
  return (
    <nav aria-label="Tournaments" className="sx-print-hide">
      <ul className="sx-tabs">
        {TABS.map((tab) => (
          <li key={tab.id}>
            <Link href={tab.href} prefetch={false} className="sx-tab" aria-current={tab.id === current ? 'page' : undefined}>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default TournamentTabs;
