import type { NextConfig } from 'next';

import { awardsRedirects } from './src/site/features/home/awards';
import { getGames } from './src/store/season/games';
import { renamedGameRedirects } from './src/store/redirects/games';
import { renamedJvGameRedirects } from './src/store/redirects/jv-games';
import { getJvGameBySlug } from './src/store/levels/jv';
import { renamedTeamRedirects } from './src/store/redirects/teams';
import { formerSlugRedirects } from './src/domain/club-season/club-season';
import { ncvaEvents } from './src/store/club-season/ncva';
import { readPastEditionKeys } from './src/store/tournaments/past-results';
import { getClub } from './src/store/clubs/clubs';
import { getTeamBySlug } from './src/catalog/teams/teams';
import { tournamentRedirects } from './src/domain/tournaments/redirects';
import { tournamentClubRenames } from './src/store/tournaments/tournaments';
import { IS_FIELD_HOCKEY } from './src/catalog/sports/current';
import { SPORT_HOME } from './src/catalog/sports/home-switch';

/**
 * The site is static route families built from one JSON snapshot — pages `/`, `/standings`,
 * `/standings/[league]`, `/schedule`, `/schedule/[league]`, `/scores/[date]`, `/game/[id]`, `/teams`,
 * `/teams/[slug]`, `/playoffs`, `/playoffs/[league]`, `/leaders`, `/history/2025-26`, `/about`, `/clubs`,
 * `/clubs/[slug]`, `/commits` and `/recruiting` (the last four from data/field-hockey/clubs.json, data/commitments.json,
 * data/player-accounts.json through data/field-hockey/player-index.json, and the roster files, not the snapshot), the
 * tournaments (field hockey only, DESIGN §57, §58): `/tournaments`, `/tournaments/[series]`,
 * `/tournaments/[series]/[edition]` and, for an edition with the festival family's pages, its `/schedule`, `/clubs`,
 * `/clubs/[club]`, `/teams/[team]` and `/[division]` (from src/domain/tournaments/editions.ts and the events' files and national-clubs.json under
 * data/field-hockey, DESIGN §35, §37, §49.8, §54, §56), and for an archived edition its `/[division]` (the files of
 * data/field-hockey/past-results and ranking-results, read at build time, DESIGN §44, §58), plus the OG
 * images beside them and the metadata routes (icons, manifest, sitemap, robots) — every one
 * prerendered (`dynamicParams = false` on each dynamic segment, SPEC §8.1), so there is nothing to
 * configure for data. Notably absent, on purpose:
 *
 *  - `cacheComponents` stays OFF. Every page is prerendered from the snapshot at build time, so
 *    there is no request-time cache to tune, and turning it on would change the rendering model
 *    for zero benefit here.
 *  - No `images` config: the only images are the mascot tiles, small pre-sized WebP squares
 *    served from public/mascots/ (self-hosted, never hotlinked — DESIGN §12.4), so next/image
 *    never appears.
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
   * The sport this build covers (src/catalog/sports/current.ts; docs/MULTI-SPORT.md): `SCVAL_SPORT=soccer pnpm build`
   * builds the soccer site, anything unset builds field hockey. `env` inlines it into the browser bundles as
   * well as the server's, so a client component never reads a different sport from the page it hydrates.
   * SCVAL_HOME is the build's SPORT_HOME, inlined so app/page.tsx's branch on it folds: the score view's script stays
   * out of `/` where `/` is the club season's hub (DESIGN §40.3).
   */
  env: { SCVAL_SPORT: process.env.SCVAL_SPORT || 'field-hockey', SCVAL_HOME: SPORT_HOME },
  // Nothing about this site benefits from advertising the framework.
  poweredByHeader: false,

  /**
   * The in-memory cache that `vinext start` seeds with every prerendered route at startup (vinext
   * reads this key from next.config too; `next start` serves the same pages from disk). When the
   * prerender outgrows it, the handler evicts the earliest-seeded routes (/about, /schedule, every
   * /game page, …) while seeding, and their first request renders on demand instead of serving the
   * build, which scripts/checks/smoke-server.sh catches as `x-nextjs-cache: MISS`.
   *
   * Measured after `pnpm build:vinext` on 2026-12-21 (the archive's editions under /tournaments and the national club
   * pages, DESIGN §58 and §59: 5,224 seeded routes): dist/server/prerendered-routes holds 979,885,283 bytes — 3,478
   * .html (569,577,848), 3,477 .rsc (312,618,204) and 1,746 .route bodies (97,689,231). The rule is at least 2 × the
   * total (1,959,770,566 bytes), rounded UP to a multiple of 128 MB: 1,920 MB (2,013,265,920 bytes, 2.05 ×), from
   * 1,664 MB, which was 1.78 ×. Actual use is bounded by the content size, not by this ceiling. The next measurement
   * to take is the same `du` when an event or a season adds a page family.
   *
   * Measured the same way on 2026-12-20 (the Winter Escape's pages, DESIGN §54.6: 4,474 seeded routes): 820,824,780
   * bytes — 2,728 .html (467,135,050), 2,727 .rsc (256,155,204) and 1,746 .route bodies (97,534,526). That was over
   * the 768 MB the setting had (805,306,368 bytes), so the pull request's vinext smoke answered MISS for 619 pages
   * (/schedule, the JV game pages, the festival's club pages: the earliest seeded); the setting went to 1,664 MB
   * (1,744,830,464 bytes, 2.13 ×).
   *
   * Measured the same way on 2026-10-06 (the Southern California amendment, DESIGN §24:
   * 99 teams in nine leagues, 871 games, 64 game days; SPEC §12.3): dist/server/prerendered-routes
   * holds 367,917,653 bytes — 1,081 .html (212,432,952), 1,080 .rsc (112,804,113) and 1,062 .route
   * bodies (42,680,588; the OG images, icons, manifest, sitemap and robots, which vinext seeds into
   * the same cache). The rule is at least 2 × that total (735,835,306 bytes), rounded UP to a
   * multiple of 128 MB: 768 MB (805,306,368 bytes, 2.19 ×), from 384 MB, which was 1.09 ×.
   *
   * Earlier measurements, same method: 163,011,433 bytes on 2026-10-04 (49 teams in five leagues,
   * 396 games, 57 game days: 537 .html, 536 .rsc, 522 .route; 384 MB was 2.47 ×) and 127,990,691
   * bytes on 2026-10-02 (43 teams, 364 games). scripts/checks/smoke-server.sh (`x-nextjs-cache: MISS`) is
   * the check that the setting is enough.
   */
  cacheMaxMemorySize: 1920 * 1024 * 1024,

  /**
   * HTML (and every other route below) is `public, max-age=0, must-revalidate`: any cache may store
   * it, and none may use it again without asking the server first. The ETag every page carries makes
   * that question cheap (a 304 with no body when nothing changed), and the answer is the new
   * snapshot from the first request after a deploy.
   *
   * Next's default for a fully prerendered page is `s-maxage=31536000` with NO revalidation
   * directive, which is the wrong contract for this site: the whole premise is a snapshot commit
   * once or twice a day. DESIGN §13 first answered that with `s-maxage=300,
   * stale-while-revalidate=86400`, which was wrong for browsers: Vercel forwards a next.config
   * Cache-Control on a prerendered page as is (checked on the production deploy on 2026-10-08), and
   * `stale-while-revalidate` is not a shared-cache-only directive, so it let a browser show a page up
   * to a day old while it revalidated in the background. Opening the site after the evening refresh
   * showed the morning's scores until a manual reload, which always revalidates. Nothing here needs
   * a shared-cache lifetime to stay fast: Vercel serves the prerender from its own per-deployment
   * cache, and the Worker and `vinext start` serve it from the build.
   *
   * This is also Next's and Vercel's own default for a page that must revalidate, and vinext does not
   * read it as non-cacheable (no `no-store`, `no-cache` or `private`), so its prerendered pages are
   * still served from the build (`x-nextjs-cache: HIT`, scripts/checks/smoke-server.sh).
   *
   * The open-tab half of freshness is not this header's: the client router reuses a prefetched
   * static page for `x-nextjs-stale-time` (five minutes) without a request.
   *
   * The other half of §13 — "immutable hashed assets" — is the reason this is not a bare `/:path*`.
   * The headers doc says Next's `public, max-age=31536000, immutable` on immutable assets "cannot be
   * overridden" (node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/
   * headers.md), but it says that about static image imports, and a bare `/:path*` DOES override it
   * on the build's own hashed chunks: `curl -D- /_next/static/chunks/<hash>.css` came back with
   * the page rule on a filename that can never change its bytes, i.e. revalidation on every use of
   * the one class of file that should be cached for a year. Hence the negative lookahead, which is
   * the WHOLE fix: excluded from this rule, `/_next/static/**` falls through to Next's own
   * `public, max-age=31536000, immutable` (verified on a chunk, a stylesheet and a woff2).
   *
   * There is deliberately no second rule re-asserting that long header. `next build` warns on any
   * `headers()` source beginning `/_next/` that sets Cache-Control ("Setting a custom Cache-Control
   * header can break Next.js development behavior" — node_modules/next/dist/lib/
   * load-custom-routes.js), and re-stating a value Next already sets bought a build warning for
   * nothing.
   *
   * What the rule does cover is every route AND the OG image routes AND /manifest.webmanifest AND
   * the four icon routes, all built from the same snapshot and all wanting the same freshness.
   */
  /**
   * A game's page is `/game/<slug>` (src/domain/games/game-slug.ts), and the slug follows the game: one moved to another day,
   * or whose host or opponent's name changed, has a new slug, and the one it had is an alias (`Game.aliases`,
   * src/domain/games/game-urls.ts). Each such alias is a 308 to the page it is at now, and the same for its OG image
   * (src/store/redirects/games.ts). Built at build time from the games as the pages read them (src/store/season/snapshot.ts), so a data
   * commit's redeploy brings the new ones; vinext bakes them into its server entry, so the Worker has them too.
   *
   * The OLD ID URLS (`/game/<MaxPreps GUID>` and the rest) are not here: there is one per game published before
   * slugs, more than the 1,024 redirects a config may carry on Vercel, so proxy.ts answers those.
   * scripts/checks/smoke-server.sh checks both kinds on all three servers.
   *
   * A team whose slug changed (src/store/redirects/teams.ts) has the same: its old `/teams/<slug>` and OG image are 308s to
   * the new ones. So does a JV game page whose slug changed when a side was renamed (src/store/redirects/jv-games.ts): the JV file
   * keeps no slug history, so those are listed by hand.
   *
   * In volleyball's build, a club team whose slug changed during an NCVA league (a row with no code given one: the
   * event file's `formerSlugs`) has its old season page address 308 to the new one (src/domain/club-season/club-season.ts
   * formerSlugRedirects, for a team whose club has a record: the pages' own check; DESIGN §41). Read from the event files here, in Node, as the prerender reads them; another
   * build reads none (`ncvaEvents()` is []).
   *
   * In field hockey's build, the awards draft's old address, `/draft/awards`, is a 307 to the published post on
   * Stick Together (src/site/features/home/awards.ts); and the tournament pages' short and old addresses (src/domain/tournaments/redirects.ts,
   * DESIGN §57.3): each series' short address ('/festival', '/nitq', …) a 307 to its current edition, each old deep
   * link ('/festival/schedule', '/nitq/brighton/u16', and Brighton's single-site '/nitq/u16' of Dec 18-20, 2026) a
   * 308 to the same page under /tournaments, and each club slug renamed by the club registry (src/store/tournaments/tournaments.ts
   * tournamentClubRenames, DESIGN §56) a 308 to its new club page; and the archive's old addresses (DESIGN §58.5):
   * '/club-results' a 308 to /tournaments, and each past edition's '/club-results/<id>' and its divisions a 308 to the
   * edition's pages under /tournaments, from the files' ids and series, read here in Node as the NCVA files are.
   * tests/domain/tournaments/tournaments-redirects.test.ts holds the total well under Vercel's 1,024.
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
