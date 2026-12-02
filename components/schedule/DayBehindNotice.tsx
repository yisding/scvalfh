import Link from 'next/link';

import { formatStamp } from '../../lib/format';

import { dayWords } from './ScoresRegionBlock';

/**
 * The Scores view's notice for a build no refresh has replaced: shown on today's view (`/`, `/schedule`) only once the
 * reader's clock is past the snapshot's Pacific day (`<html data-day-behind>`, components/layout/day-behind.ts; hidden
 * by app/globals.css until then and without JavaScript). It says when the scores were last updated, that the reader's
 * own day may be missing from them, and links the next game day after the snapshot's (a day with a page,
 * getGameDates), named as such because a snapshot more than a day old may make it a day already past. Rendered on
 * every build and never changed by script, so nothing hydrates differently.
 */
export function DayBehindNotice({ fetchedAt, next }: { fetchedAt: string; next: string | null }) {
  return (
    <aside aria-label="Data freshness" className="sx-behind sx-print-hide" data-day-behind-only="">
      Scores were last updated <time dateTime={fetchedAt}>{formatStamp(fetchedAt)}</time>, so today’s games and scores
      may be missing.{' '}
      {next ? (
        <>
          The next game day after that update:{' '}
          <Link href={`/scores/${next}`} prefetch={false}>
            {dayWords(next)}
          </Link>
          .{' '}
        </>
      ) : null}
      <Link href="/about#updates" prefetch={false}>
        How updates work
      </Link>
    </aside>
  );
}

export default DayBehindNotice;
