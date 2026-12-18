import type { Metadata } from 'next';

import { ClubsPage, clubsMetadata } from '../../../components/festival/pages/ClubsPage';

/**
 * /nitq/clubs — USA Field Hockey's National Indoor Tournament Qualifier at Brighton, Mich., Dec 19–20, 2026 (DESIGN §49): every club with a team at the event, California clubs first.
 * The page is components/festival/pages/ClubsPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return clubsMetadata('nitq');
}

export default function Page() {
  return <ClubsPage event="nitq" />;
}
