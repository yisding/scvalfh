import Link from 'next/link';

import { HAS_CLUB_RANKINGS } from '../../../catalog/sports/features';
import { RANKINGS_PATH } from '../../../domain/club-rating/rankings-path';

/**
 * The way to /rankings (DESIGN §78) from the pages a reader looks for a club on: a line of its own under the head of both
 * lists of clubs and of the tournaments' index. Nothing in a build without the page.
 */
export function RankingsLink() {
  if (!HAS_CLUB_RANKINGS) return null;
  return (
    <p className="sx-linkrow sx-print-hide">
      <Link href={RANKINGS_PATH} prefetch={false} className="sx-action">
        Club rankings and map
      </Link>
    </p>
  );
}

export default RankingsLink;
