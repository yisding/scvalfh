/**
 * Whether a copy of the feed is new enough. TourneyMachine says when the tournament last changed; the feed itself is
 * served from a cache and can be older, so its Last-Modified is held against that instant before a file is written from
 * it.
 */

import { z } from 'zod';

/** TournamentResultsLastUpdated's body: a JSON string such as "v6_11/26/2026 3:13:00 PM", kept opaque. */
export function parseLastUpdated(body: string): string {
  return z.string().min(1).parse(JSON.parse(body));
}

/**
 * The instant a TournamentResultsLastUpdated value names, in ms: its clock is UTC (on 2026-11-26 the value read
 * '3:13:00 PM' at 15:13 UTC, when four scores posted). null when it does not look like 'v6_M/D/YYYY h:mm:ss AM'.
 * The space before AM/PM is a narrow no-break space (U+202F) in the live value, so any whitespace is accepted.
 */
export function versionInstant(version: string): number | null {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)$/i.exec(version.trim());
  if (!m) return null;
  const hour = (Number(m[4]) % 12) + (m[7].toUpperCase() === 'PM' ? 12 : 0);
  return Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2]), hour, Number(m[5]), Number(m[6]));
}

/**
 * Seconds of slack between TourneyMachine's clock and Cloudflare's: a copy must be made more than this after the
 * version's instant to count as holding it.
 */
export const FEED_CLOCK_MARGIN_MS = 2_000;

/**
 * The version a file written from a stale cached copy carries: the copy's own Last-Modified in TourneyMachine's
 * version format, prefixed `cached_` so it never equals a real version (the next run's change check still reads
 * the feed) while `versionInstant` still reads the instant from it. Later copies are then compared with what was
 * actually published, not with the older version the file had before, so two cached copies arriving out of order
 * can never put the older one's results back. Null when the header cannot be read.
 */
export function cachedCopyVersion(lastModified: string | null): string | null {
  const made = lastModified === null ? NaN : Date.parse(lastModified);
  if (Number.isNaN(made)) return null;
  const d = new Date(made);
  const h = d.getUTCHours();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `cached_${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()} ${h % 12 || 12}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * Whether a whole-feed response is newer than `version`: its Last-Modified (when Cloudflare's copy was made; the
 * feed is cached with max-age 30 and was seen served at age 82) is strictly after the version's instant, by more
 * than FEED_CLOCK_MARGIN_MS. Both are cut to the second, so a copy made earlier in the very second a score was
 * entered carries the same stamp as the version; read as current, it would be stored under the new
 * `sourceVersion` with the old content, and every later run's change check would skip until TourneyMachine changed
 * again (after a day's last score, never). The margin covers the two servers' clocks drifting apart. A false
 * "stale" costs one more read on the next run; a false "current" loses a score. Unknowable (no header, a version
 * of another shape) counts as current.
 */
export function feedIsCurrent(lastModified: string | null, version: string): boolean {
  const changed = versionInstant(version);
  const made = lastModified === null ? NaN : Date.parse(lastModified);
  return changed === null || Number.isNaN(made) || made > changed + FEED_CLOCK_MARGIN_MS;
}
