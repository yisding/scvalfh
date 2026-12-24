import { getFetchedAt } from '../../store/season/snapshot';
import { getSitePhase } from '../../store/season/phase';

import { BUILD_INSTANT } from './build-instant';
import LastUpdated from './LastUpdated';

/**
 * The long freshness stamp, "Updated Wed Nov 11, 1:03 PM PT", as plain text (DESIGN §33). Used where
 * the long form is wanted in a page's own text: /about, through PageHeader's `stamp`. Every other
 * page shows the short form once, beside its scores (LastUpdated `variant="time"`), and the footer
 * carries the long one.
 */
export function Dateline() {
  return (
    <LastUpdated
      variant="dateline"
      at={getFetchedAt()}
      now={BUILD_INSTANT}
      seasonComplete={getSitePhase() === 'complete'}
    />
  );
}

export default Dateline;
