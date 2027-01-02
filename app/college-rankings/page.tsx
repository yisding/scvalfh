import type { Metadata } from 'next';

import { CollegeRankingsPage, collegeRankingsMetadata } from '../../src/site/features/college/CollegeRankingsPage';

/**
 * /college-rankings — every NCAA field hockey team in order, the three divisions together and each on its own, beside a map
 * of the country (DESIGN §83). The page is src/site/features/college/CollegeRankingsPage.tsx. Field
 * hockey's alone (another sport's build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return collegeRankingsMetadata();
}

export default function Page() {
  return <CollegeRankingsPage />;
}
