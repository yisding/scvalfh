import type { Metadata } from 'next';

import { ClubsPage, clubsMetadata } from '../../src/site/features/clubs/pages/ClubsPage';

/** /clubs — the youth clubs players here play for (src/site/features/clubs/pages/ClubsPage.tsx). */
export const metadata: Metadata = clubsMetadata();

export default function Page() {
  return <ClubsPage />;
}
