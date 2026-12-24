import type { MetadataRoute } from 'next';

import { SITE_URL } from '../../metadata/site';

export type SitemapEntry = MetadataRoute.Sitemap[number];

/** One URL of /sitemap.xml: when its page's content last changed, how often it does, and its weight on this site. */
export function entry(
  path: string,
  lastModified: Date,
  changeFrequency: NonNullable<SitemapEntry['changeFrequency']>,
  priority: number,
): SitemapEntry {
  return { url: `${SITE_URL}${path}`, lastModified, changeFrequency, priority };
}

/** The latest of some instants (ms); the epoch when there is none. */
export function latestOf(stamps: readonly number[]): Date {
  return new Date(Math.max(0, ...stamps));
}
