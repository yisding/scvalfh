import type { Metadata } from 'next';

import { ClubsPage, clubsMetadata } from '../../../components/festival/pages/ClubsPage';

/**
 * /winterescape/clubs — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): every club with a team at the event, California clubs first.
 * The page is components/festival/pages/ClubsPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return clubsMetadata('winterescape');
}

export default function Page() {
  return <ClubsPage event="winterescape" />;
}
