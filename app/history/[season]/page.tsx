import type { Metadata } from 'next';

import { ARCHIVE_SEASON } from '../../../src/catalog/sports/current-season';
import { HistoryPage, historyMetadata } from '../../../src/site/features/history/pages/HistoryPage';

/** /history/[season] — last season's final standings (src/site/features/history/pages/HistoryPage.tsx). */
export const metadata: Metadata = historyMetadata();

/**
 * Static: the one archived season (src/catalog/sports/current-season.ts ARCHIVE_SEASON), and a 404 for any other. The
 * page reads no param: the archive it renders is the build's, whose file src/store/history/history.ts holds to that
 * season.
 */
export const dynamicParams = false;

export function generateStaticParams(): { season: string }[] {
  return [{ season: ARCHIVE_SEASON }];
}

export default function Page() {
  return <HistoryPage />;
}
