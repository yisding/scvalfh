import type { Metadata } from 'next';

import { PlayoffsPage, playoffsMetadata } from '../../src/site/features/playoffs/pages/PlayoffsPage';

/** /playoffs — every league's postseason on one page: src/site/features/playoffs/pages/PlayoffsPage.tsx. */
export function generateMetadata(): Metadata {
  return playoffsMetadata();
}

export default function Page() {
  return <PlayoffsPage />;
}
