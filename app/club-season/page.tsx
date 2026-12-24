import type { Metadata } from 'next';

import { ClubSeasonPage, clubSeasonMetadata } from '../../src/site/features/club-season/pages/ClubSeasonPage';

/**
 * /club-season — the club season's hub (DESIGN §40): src/site/features/club-season/pages/ClubSeasonPage.tsx, which `/` also
 * renders while SPORT_HOME is 'club-season' (src/catalog/sports/home-switch.ts; then this address is canonically `/`, src/catalog/sports/home.ts).
 * The page keeps its address when `/` goes back to the scores at the August rollover. Volleyball's alone
 * (HAS_CLUB_HUB); another build renders a 404. Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return clubSeasonMetadata('/club-season');
}

export default function Page() {
  return <ClubSeasonPage />;
}
