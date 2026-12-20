import { nitqSites, type NitqSiteKey } from '../../../lib/festival/festival';
import { HAS_FESTIVAL } from '../../../lib/sports/current';

/**
 * The params of an NITQ site's routes (app/nitq/[site]/…, DESIGN §49.8), generated bottom up: each page names its
 * site with its own segment. Only sites with a file (a posted schedule) have pages; another sport's build has none.
 */
export function nitqSiteParams<T extends object>(each: (key: NitqSiteKey) => T[]): Array<{ site: string } & T> {
  if (!HAS_FESTIVAL) return [];
  return nitqSites().flatMap((s) => each(s.key).map((p) => ({ site: s.site.slug, ...p })));
}

/** The key of a site's pages, from its route segment. */
export const nitqKey = (site: string): NitqSiteKey => `nitq/${site}`;
