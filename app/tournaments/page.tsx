import type { Metadata } from 'next';

import { TournamentsIndexPage, tournamentsMetadata } from '../../src/site/features/tournaments/index/TournamentsPages';

/**
 * /tournaments — every tournament this site has pages for (DESIGN §57.2): the editions under way or just played, the
 * ones coming, and the way to last season's results and the club calendar. The page is
 * src/site/features/tournaments/index/TournamentsPages.tsx. Field hockey's alone (another sport's build renders a 404).
 * Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return tournamentsMetadata();
}

export default function Page() {
  return <TournamentsIndexPage />;
}
