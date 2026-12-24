/**
 * Which build the assertions over built pages read (scripts/checks/assert-copy.ts, assert-text-runs.ts,
 * assert-budgets.ts).
 *
 * By default the `next build`: every page under .next/server/app as `<route>.html` (`index.html` for `/`). With
 * `--vinext`, the vinext prerender that `pnpm build:cloudflare` (the Worker) and `pnpm build:vinext` both stage under
 * dist/server/prerendered-routes, with the same names (scripts/checks/assert-vinext-prerender.ts). The page sets are
 * the same but for the not-found page (Next's `_not-found.html` and `_global-error.html`, vinext's `404.html`).
 *
 * The sport builds other than field hockey ship only as Workers, so CI checks their pages on the Worker's prerender
 * (`--vinext`) and makes no `next build` of them; field hockey's `next build` is checked as before.
 */

export const VINEXT = process.argv.includes('--vinext');

export const PAGES_DIR = VINEXT ? 'dist/server/prerendered-routes' : '.next/server/app';

/** The command that makes PAGES_DIR, for a "run … first" message. */
export const BUILD_COMMAND = VINEXT ? '`pnpm build:cloudflare` (or `pnpm build:vinext`)' : '`pnpm build`';
