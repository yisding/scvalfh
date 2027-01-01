import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { NextConfig } from 'next';

import { buildId } from './scripts/bundler/build-id';
import type { SiteSport } from './scripts/bundler/site-paths.mjs';
import { SPORT_HOME } from './src/catalog/sports/home-switch';

/**
 * Every page, OG image and metadata route is prerendered from the data files (`dynamicParams = false` on each dynamic
 * segment, DESIGN §15.2; scripts/checks/assert-prerender.ts holds it), so there is nothing here to configure for data.
 * Absent on purpose:
 *  - `cacheComponents` is off: no page is cached at request time, so it would change the rendering model for nothing;
 *  - no `images` config: the only images are small pre-sized WebP squares served from public/mascots/ (DESIGN §12.4)
 *    and public/club-logos/ (§80), so next/image never appears.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,

  /**
   * `next build` type-checks the project before it prerenders (some 20 s), which ci.yml's check job already does
   * over the whole tree (`pnpm typecheck`: `next typegen && tsc --noEmit`, tests and scripts included). Its other
   * builds set SCVAL_SKIP_BUILD_TYPECHECK=1 so the check runs once per commit, not once per build; nothing else
   * sets it, so a build anywhere else still refuses a type error.
   */
  typescript: { ignoreBuildErrors: process.env.SCVAL_SKIP_BUILD_TYPECHECK === '1' },

  /**
   * The sport this build covers (src/catalog/sports/current.ts; docs/sports/one-build-per-sport.md):
   * `SCVAL_SPORT=soccer pnpm build` builds the soccer site, anything unset builds field hockey. `env` inlines it into
   * the browser bundles as well as the server's, so a client component never reads a different sport from the page it
   * hydrates. SCVAL_HOME is the build's SPORT_HOME, inlined so app/page.tsx's branch on it folds: the score view's
   * script stays out of `/` where `/` is the club season's hub (DESIGN §40.3).
   */
  env: { SCVAL_SPORT: process.env.SCVAL_SPORT || 'field-hockey', SCVAL_HOME: SPORT_HOME },

  /** The same ID for every build of a tournament's day, so a deploy of its scores uploads only the pages they are on. */
  generateBuildId: () => buildId(import.meta.dirname, (process.env.SCVAL_SPORT || 'field-hockey') as SiteSport, process.env.SITE_URL ?? '', process.env.SCVAL_BUILD_AT ?? new Date().toISOString()),

  // Nothing about this site benefits from advertising the framework.
  poweredByHeader: false,

  /**
   * The in-memory cache `vinext start` seeds with every prerendered route at startup (vinext reads this key;
   * `next start` serves the same pages from disk). When the prerender outgrows it, the earliest-seeded pages render on
   * demand instead of serving the build, which scripts/checks/smoke-server.sh catches as `x-nextjs-cache: MISS`.
   *
   * The rule: at least twice the bytes of dist/server/prerendered-routes after `pnpm build:vinext`, rounded UP to a
   * multiple of 128 MB. They were 979,885,283, so 1,920 MB. Measure again when an event or a season adds a page family
   * (docs/operations/vinext-patch.md, "The size of the page cache"). Actual use is the content's size, not this
   * ceiling.
   */
  cacheMaxMemorySize: 1920 * 1024 * 1024,

  /**
   * The addresses that moved. scripts/bundler/print-redirects.ts makes the list, in a process of its own that ends with
   * it: the list needs the games, the teams and the archive, and every process of a build loads this file. Imported
   * here, that data would stay in the main process and in each page worker for the whole build. vinext bakes the list
   * into its server entry, so the Worker has it too.
   */
  async redirects() {
    const print = ['--import', 'tsx', 'scripts/bundler/print-redirects.ts'];
    const here = { cwd: import.meta.dirname, maxBuffer: 16 * 1024 * 1024 };
    const { stdout } = await promisify(execFile)(process.execPath, print, here);
    return JSON.parse(stdout) as Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>;
  },

  /**
   * Every route but the build's hashed assets is `public, max-age=0, must-revalidate`: any cache may store it, and none
   * may use it again without asking the server first. An ETag makes that cheap (a 304 when nothing changed), and the
   * answer is the new snapshot from the first request after a deploy. Every server here sends one, but Cloudflare
   * dropped it from the live sites' pages on 2026-12-31, and a browser without one downloads the page again.
   *
   * Next's own default for a prerendered page, `s-maxage=31536000`, is wrong for a site whose data changes once or
   * twice a day. So is `stale-while-revalidate`: it is not for shared caches only, and Vercel forwards it as is, so a
   * browser could show a page up to a day old and refresh it behind the reader's back. vinext does not read this rule
   * as non-cacheable (no `no-store`, `no-cache` or `private`), so its pages are still served from the build.
   *
   * `/_next/static/**` is left out, and falls through to Next's `max-age=31536000, immutable`: a bare `/:path*` DOES
   * override that on hashed chunks. There is no second rule that states the long header: `next build` warns on any
   * source that begins `/_next/` and sets Cache-Control.
   */
  async headers() {
    return [
      {
        source: '/:path((?!_next/static/).*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
    ];
  },
};

export default nextConfig;
