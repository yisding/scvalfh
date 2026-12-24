import type { Metadata } from 'next';

import { NationalClubsIndexPage, nationalIndexMetadata } from '../../src/site/features/tournaments/clubs/NationalClubsIndexPage';

/**
 * /national-clubs — every club with a team at the tournaments this site has pages for, California first, then by state
 * (DESIGN §59). The page is src/site/features/tournaments/clubs/NationalClubsIndexPage.tsx. Field hockey's alone (another
 * sport's build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return nationalIndexMetadata();
}

export default function Page() {
  return <NationalClubsIndexPage />;
}
