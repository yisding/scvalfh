import Link from 'next/link';

/**
 * The two halves of a California club that is on this site twice (DESIGN §71.1): "Tournaments" is its page at
 * /national-clubs, what every club has; "Players" its page at /clubs, the rostered players tied to it, its programs and
 * their sources. The same row heads both, so they read as one club.
 */
export function ClubTabs({ tournaments, players, current }: { tournaments: string; players: string; current: 'tournaments' | 'players' }) {
  const tabs = [
    { id: 'tournaments', href: tournaments, label: 'Tournaments' },
    { id: 'players', href: players, label: 'Players' },
  ];
  return (
    <nav aria-label="Club" className="sx-print-hide">
      <ul className="sx-tabs">
        {tabs.map((tab) => (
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

export default ClubTabs;
