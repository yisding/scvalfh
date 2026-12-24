import type { Metadata } from 'next';

import { CommitsPage, commitsMetadata } from '../../src/site/features/commits/pages/CommitsPage';

/** /commits — the players here committed to a college (src/site/features/commits/pages/CommitsPage.tsx). */
export const metadata: Metadata = commitsMetadata();

export default function Page() {
  return <CommitsPage />;
}
