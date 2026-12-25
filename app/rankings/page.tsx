import type { Metadata } from 'next';

import { RankingsPage, rankingsMetadata } from '../../src/site/features/tournaments/rankings/RankingsPage';

/**
 * /rankings — the national clubs in order, overall and at each age group, beside a map of the country (DESIGN §78). The
 * page is src/site/features/tournaments/rankings/RankingsPage.tsx. Field hockey's alone (another sport's build renders a
 * 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return rankingsMetadata();
}

export default function Page() {
  return <RankingsPage />;
}
