import SectionHeader from '../../../ui/SectionHeader';
import { isSeasonOver } from '../../../../store/season/phase';
import { getFetchedAt } from '../../../../store/season/snapshot';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import { formatStamp } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import type { AboutFreshness } from '../views/last-run';

/**
 * /about#freshness (and `#updates`, the anchor a "last updated" stamp links): the update cadence, the
 * last update's time, and the most recent run by source.
 */
export function FreshnessSection({ freshness }: { freshness: AboutFreshness }) {
  const { counted, erroring } = freshness;
  return (
    <section id="freshness" className="sx-section">
      <span id="updates" className="block" />
      <SectionHeader kicker="How often this updates" />
      <div className="sx-prose">
        <p>
          Pages do not load live data. An automatic update re-reads the sources and republishes the
          site twice a day in season, at about 10 PM and 7 AM Pacific time.
        </p>
        <p>
          <b className="font-semibold text-ink">Live scores are not collected.</b> A game in progress
          is shown as scheduled, with no score.
        </p>
        <p>
          The data on this page was last updated {formatStamp(getFetchedAt())}.{' '}
          {isSeasonOver(BUILD_INSTANT)
            ? 'The season is over, so the automatic update has stopped.'
            : 'A “last updated” stamp more than 36 hours old means this site’s update may be failing.'}{' '}
          Per-league detail is under{' '}
          <a href="#health">
            data health
          </a>
          .
        </p>
        <h3>Most recent run, by source</h3>
        <p>
          {plural(counted.ok, 'source', 'sources')} ok, {counted.stale} stale, {counted.error} failed, {counted.skipped}{' '}
          skipped (season-gated or optional steps, by design).
        </p>
        {erroring.length > 0 ? (
          <ul className="sx-list">
            {erroring.map((s) => (
              <li key={`${s.id}-${s.label}`} className="py-2 text-cell text-ink-2">
                <b className="font-semibold text-loss-ink">{s.label}</b>
                {s.error ? `: ${s.error}` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p>No source failed outright in the most recent run.</p>
        )}
      </div>
    </section>
  );
}

export default FreshnessSection;
