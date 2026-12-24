import type { Metadata } from 'next';

import { LeadersPage, leadersMetadata } from '../../src/site/features/leaders/pages/LeadersPage';

/** /leaders — the leaderboards of every covered league (src/site/features/leaders/pages/LeadersPage.tsx). */
export const metadata: Metadata = leadersMetadata();

export default function Page() {
  return <LeadersPage />;
}
