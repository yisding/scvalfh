import type { Metadata } from 'next';

import { NationalClubsIndexPage, nationalIndexMetadata } from '../../components/national-clubs/NationalClubsPages';

/**
 * /national-clubs — every club with a team at the tournaments this site has pages for, California first, then by
 * state (DESIGN §59). The page is components/national-clubs/NationalClubsPages.tsx. Field hockey's alone (another
 * sport's build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return nationalIndexMetadata();
}

export default function Page() {
  return <NationalClubsIndexPage />;
}
