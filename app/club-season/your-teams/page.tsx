import type { Metadata } from 'next';

import { YourTeamsPage, yourTeamsMetadata } from '../../../src/site/features/club-season/pages/YourTeamsPage';

/**
 * /club-season/your-teams — the teams the reader follows (DESIGN §41.8):
 * src/site/features/club-season/pages/YourTeamsPage.tsx. Static, `noindex`, and not in the sitemap. Volleyball's alone
 * (HAS_CLUB_LEAGUE); another build renders a 404.
 */
export function generateMetadata(): Metadata {
  return yourTeamsMetadata();
}

export default function Page() {
  return <YourTeamsPage />;
}
