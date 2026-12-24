import type { NextConfig } from 'next';

import { awardsRedirects } from './src/store/redirects/awards';
import { getGames } from './src/store/season/games';
import { renamedGameRedirects } from './src/store/redirects/games';
import { renamedJvGameRedirects } from './src/store/redirects/jv-games';
import { getJvGameBySlug } from './src/store/levels/jv';
import { renamedTeamRedirects } from './src/store/redirects/teams';
import { formerSlugRedirects } from './src/domain/club-season/addresses';
import { ncvaEvents } from './src/store/club-season/ncva';
import { readPastEditionKeys } from './src/store/tournaments/past-results';
import { getClub } from './src/store/clubs/clubs';
import { getTeamBySlug } from './src/catalog/teams/teams';
import { tournamentRedirects } from './src/domain/tournaments/redirects';
import { tournamentClubRenames } from './src/store/tournaments/tournaments';
import { IS_FIELD_HOCKEY } from './src/catalog/sports/current';
import { SPORT_HOME } from './src/catalog/sports/home-switch';

/**
 * Every page, OG image and metadata route is prerendered from the data files (`dynamicParams = false` on each dynamic
 * segment, DESIGN §15.2; scripts/checks/assert-prerender.ts holds it), so there is nothing here to configure for data.
 * Absent on purpose:
 *  - `cacheComponents` is off: no page is cached at request time, so it would change the rendering model for nothing;
 *  - no `images` config: the only images are small pre-sized WebP squares served from public/mascots/ (DESIGN §12.4),
 *    so next/image never appears.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,

  /**
   * `next build` type-checks the project before it prerenders (some 20 s), which ci.yml's gates job already does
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
   * The addresses that moved, worked out at build time from the same files the pages read, so a data commit's deploy
   * brings the new ones; vinext bakes them into its server entry, so the Worker has them too. In order:
   *  - a game whose slug changed, being moved or having a side renamed: each alias (src/domain/games/game-urls.ts) is a
   *    308 to its page, as is its OG image. The older `/game/<id>` addresses are more than the 1,024 redirects a config
   *    may carry on Vercel, so proxy.ts answers those;
   *  - a team, and a JV game, whose slug changed (listed by hand: the JV file keeps no slug history);
   *  - field hockey: the awards draft's address, a 307 to the published post;
   *  - volleyball: a club team whose slug changed during an NCVA league (`formerSlugs`, DESIGN §41);
   *  - field hockey: the tournaments' short addresses, a 307 to the current edition, and their old ones, a 308 (DESIGN
   *    §57.3, §58.5).
   * tests/domain/tournaments/tournaments-redirects.test.ts holds the total under Vercel's limit, and
   * scripts/checks/smoke-server.sh checks both kinds of game address on all three servers.
   */
  async redirects() {
    return [
      ...renamedGameRedirects(getGames()),
      ...renamedTeamRedirects((slug) => getTeamBySlug(slug) !== undefined),
      ...renamedJvGameRedirects((slug) => getJvGameBySlug(slug) !== undefined),
      ...awardsRedirects(),
      ...formerSlugRedirects(ncvaEvents(), (slug) => getClub(slug) !== undefined),
      ...tournamentRedirects(IS_FIELD_HOCKEY, tournamentClubRenames(), IS_FIELD_HOCKEY ? readPastEditionKeys(process.cwd()) : []),
    ];
  },

  /**
   * Every route but the build's hashed assets is `public, max-age=0, must-revalidate`: any cache may store it, and none
   * may use it again without asking the server first. The ETag makes that cheap (a 304 when nothing changed), and the
   * answer is the new snapshot from the first request after a deploy.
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
