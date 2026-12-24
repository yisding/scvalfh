import type { Metadata } from 'next';

import { TeamsPage, teamsMetadata } from '../../src/site/features/teams/pages/TeamsPage';

/** /teams — every team, by league and division (src/site/features/teams/pages/TeamsPage.tsx). */
export const metadata: Metadata = teamsMetadata();

export default function Page() {
  return <TeamsPage />;
}
