import Link from 'next/link';

import ExternalLink from '../ui/ExternalLink';
import { formatStamp } from '../../core/dates';

import { DATA_CORRECTIONS_URL } from '../metadata/site';
import { isStale } from './stale';

/**
 * The freshness stamp's two forms that are in the page itself (DESIGN §33). The others, "Updated 3:42 PM" beside the
 * scores and the footer's, come after it: UpdatedTime.tsx. Formatted server-side in America/Los_Angeles.
 *
 *  - `dateline`: "Updated Wed Nov 11, 1:03 PM PT" (/about, through Dateline.tsx; /freshman, whose games are read apart).
 *  - `strip`: the alarm. Past 36 hours, until the season is over, SiteHeader renders a
 *    bordered notice under the band that says what the reader loses ("so newer scores may be
 *    missing") with the way to the explanation and to the corrections thread. Otherwise it renders
 *    nothing. Never hide a failure behind a timestamp nobody reads.
 *
 * `now` is the instant staleness is measured against. A static site cannot observe its own
 * staleness at view time, so the caller passes the BUILD instant: if the scheduled fetch fails but
 * the build still runs, `fetchedAt` is old against a fresh build and the strip appears.
 *
 * `seasonComplete`: once the season is over (src/store/season/phase.ts isSeasonOver) the scheduled update stops on
 * purpose, so an old stamp is not a failure and the strip never shows.
 */
export interface LastUpdatedProps {
  /** ISO UTC instant — `snapshot.fetchedAt`. */
  at: string;
  /** ISO UTC instant to measure staleness against. Omit to never show the stale strip. */
  now?: string;
  variant: 'dateline' | 'strip';
  /** The season is over: an old stamp is the final update, not a failing one. */
  seasonComplete?: boolean;
}

export function LastUpdated({ at, now, variant, seasonComplete = false }: LastUpdatedProps) {
  const time = <time dateTime={at}>{formatStamp(at)}</time>;

  if (variant === 'strip') {
    const stale = now ? isStale(at, now) : false;
    if (!stale || seasonComplete) return null;
    // An <aside> with a label, so the notice sits in a landmark of its own (axe `region`).
    return (
      <aside aria-label="Data freshness" className="sx-stale sx-print-hide">
        <p>
          Scores were last updated {time}, so newer scores may be missing.{' '}
          <Link href="/about#updates" prefetch={false}>
            How updates work
          </Link>{' '}
          <ExternalLink href={DATA_CORRECTIONS_URL}>Report an error</ExternalLink>
        </p>
      </aside>
    );
  }

  return <span className="sx-stamp">Updated {time}</span>;
}

export default LastUpdated;
