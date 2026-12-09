import { IS_FIELD_HOCKEY } from './sports/current';

/**
 * The 2026 NCFH.net Awards, published on Stick Together on Dec 8, 2026. They were drafted here at `/draft/awards`,
 * a page that is gone now; the home page links to the post (components/home/AwardsNotice.tsx).
 */
export const AWARDS_URL = 'https://www.sticktogetherfh.com/ncfh-awards-2026/';

/** Where the draft was. */
export const AWARDS_DRAFT_PATH = '/draft/awards';

/**
 * The draft's old address sends whoever had it to the post: field hockey's build only, for next.config.ts
 * `redirects()`. Temporary (307), not permanent: a browser caches a 308 for good, and a later year's draft may want
 * the address back. scripts/smoke-server.sh checks it on all three servers.
 */
export function awardsRedirects(isFieldHockey = IS_FIELD_HOCKEY) {
  return isFieldHockey ? [{ source: AWARDS_DRAFT_PATH, destination: AWARDS_URL, permanent: false }] : [];
}
