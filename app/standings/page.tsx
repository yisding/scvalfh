import type { Metadata } from 'next';

import { StandingsPage, standingsMetadata } from '../../src/site/features/standings/pages/StandingsPage';

/** /standings — every league's compact table: src/site/features/standings/pages/StandingsPage.tsx. */
export function generateMetadata(): Metadata {
  return standingsMetadata();
}

export default function Page() {
  return <StandingsPage />;
}
