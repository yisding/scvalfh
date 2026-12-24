# Building and deploying

## Deploy notes

Every route is prerendered at build time — no database, no request-time data fetching, and no
Route Handlers beyond the OG-image generators and the `/icon-192` and `/icon-512` icons, all
prerendered too. It is NOT `output: 'export'`, though: serving it needs Next.js's own server, a
host adapter that provides one, `vinext start` or vinext's Cloudflare Worker (see "vinext" and
"Cloudflare Workers" below), because the 404s for unknown dynamic params and the metadata routes
(`/icon`, `/apple-icon`, `/opengraph-image`, `/robots.txt`, `/sitemap.xml`) are served by the
framework, and so are the redirects of old game URLs (next).

Copy `.env.example` to `.env` (or set the same variables in the host's dashboard) and set
`SITE_URL` before the first production build.

- **Vercel / Netlify / Cloudflare Pages:** connect the GitHub repo, build command `pnpm build`,
  output is the framework-default `.next` (all three have first-party Next.js App Router
  support, including static prerendering and `generateStaticParams` route trees). Set the
  `SITE_URL` environment variable to your production domain before the first build — it drives
  `metadataBase`, `robots.txt` and every absolute URL in `sitemap.xml`. Each of these hosts
  redeploys automatically on a push to `main`, which is exactly what `update-data.yml`'s commit
  triggers.
- **The girls soccer site on Vercel (soccer.ncfh.net).** One sport per build, so soccer is a second
  Vercel project imported from the same repo, beside the field hockey one:
  - Build command `pnpm build`, as for field hockey. Environment variables `SCVAL_SPORT=soccer` and
    `SITE_URL=https://soccer.ncfh.net` (set before the first build: both are baked in), and the domain
    `soccer.ncfh.net` added to the project.
  - Settings → Git → Ignored Build Step, on each project, naming its sport:
    `bash scripts/vercel-ignore-build.sh soccer` on the soccer project and
    `bash scripts/vercel-ignore-build.sh field-hockey` on the field hockey one. Both projects see every
    push to `main`; the script skips a build whose changes are only the other sport's data
    (`update-data-soccer.yml` writes only `data/soccer/`, `update-data.yml` only `data/field-hockey/`).
  - `update-data-soccer.yml` refreshes the soccer data Nov–Mar, half an hour after each field hockey
    refresh, in the same concurrency group, and ci's `soccer` job builds and asserts the soccer site
    on every PR. Its Cloudflare Worker, `scvalfh-soccer`, is built and deployed by Workers Builds on every
    push to `main` (see "Cloudflare Workers").
- **The boys basketball site.** A third project, set up as the soccer one is: build command `pnpm build`,
  `SCVAL_SPORT=basketball` and its own `SITE_URL` set before the first build, and
  `bash scripts/vercel-ignore-build.sh basketball` as its Ignored Build Step (the script now knows three
  sports: each project skips a build whose changes are only another sport's data).
  `update-data-basketball.yml` refreshes `data/basketball/` Nov–Mar (6:07 and 15:07 UTC, after the other two,
  in the same concurrency group), and ci's `basketball` job builds and asserts the site on every PR. No domain
  is chosen in the repo.
- **One refresh job for three sports.** `update-data-soccer.yml`, `update-data-basketball.yml` and
  `update-data-volleyball.yml` each hold what is the sport's own (its crons, its manual input, the shared
  concurrency group) and call `update-data-sport.yml` for the job, passing the sport, the sources it does not
  read, whether it has a freshman level and the cron that reads rosters. Until 2026-12-06 each
  held a copy of the job. Field hockey's refresh (`update-data.yml`) and the VAL's (`update-data-val-soccer.yml`)
  are different jobs and stay whole.
- **The National Hockey Festival.** `update-data-festival.yml` commits `data/field-hockey/festival.json` up to
  three times an hour while the festival's games are on (Nov 26-28, 2026; see "The festival refresh"). Only the
  field hockey build reads it, so only that project rebuilds.
- **The weekly volleyball roster check.** `update-club-rosters-volleyball.yml` commits
  `data/volleyball/club-rosters.json` on Tuesdays from Dec 15 to the end of February, only when its content changed (see
  "The weekly volleyball roster check"). Only the volleyball Worker watches that folder, so only it rebuilds, and no
  page reads the file.
- **Rosters refresh for the winter sports.** `update-data-soccer.yml` and `update-data-basketball.yml` also
  run `pnpm fetch-rosters`, `pnpm fetch-rosters --level jv` and `pnpm fetch-rosters --level freshman` on the
  Monday morning run and commit `data/<sport>/rosters.json`, `data/<sport>/jv-rosters.json` and
  `data/<sport>/freshman-rosters.json` when their content changed: coaches post
  rosters in the first weeks of a season, and nothing re-read them before. Field hockey's rosters are still
  refreshed by hand (they carry hand-checked enrichment).
- **Self-host:** `pnpm build && pnpm start` runs Next.js's own production server behind any
  reverse proxy that can talk to a Node process. Set `SITE_URL` the same way. Pair with the cron
  line under "Self-hosting the cron" above to keep data fresh without GitHub Actions at all.
  `dynamicParams = false` does not reach the OG images, so `next start` renders the card of an
  unknown param (`/standings/nope/opengraph-image`) on request, answers 404 and caches that 404
  under `.next/server/app` (a 0-byte `.body` and a `.meta`), one entry per distinct URL a crawler
  asks for, with no upper bound. They are safe to delete at any time (the next request renders the
  404 again), every new build starts without them, and `pnpm assert:prerender` ignores them.
- **vinext:** `pnpm build:vinext && pnpm start:vinext` on Node, or `pnpm deploy:cloudflare` to
  Cloudflare Workers by hand. The live sites are deployed by Cloudflare Workers Builds on every push
  to `main`. See "vinext" and "Cloudflare Workers" below.

`SITE_URL` defaults to `http://localhost:3000` (`src/site/metadata/site.ts`) when unset, so
`metadataBase`, `robots.txt` and `sitemap.xml` will point at localhost until it's set in the
deploy environment — a build's own origin is never hardcoded (only the sport sites' production origins are, in
`src/catalog/sports/sites.ts`, for the links between them: see "Links between the sport sites"). `.env.example` lists
`SITE_URL`, `SCVAL_BUILD_AT` and the six file overrides; copy it to `.env` for a local production build.

### vinext

The same source also builds and serves on [vinext](https://github.com/cloudflare/vinext) 1.4.5, a
reimplementation of the Next.js API surface on Vite 8, wired in by `vite.config.ts`. It runs
beside the Next toolchain, not instead of it, with two targets: vinext's Node server, here, and
Cloudflare Workers (next section).

```bash
pnpm build:vinext && pnpm start:vinext   # vite build into dist/, then vinext start on port 3000
```

Run it behind any reverse proxy that can talk to a Node process, as with `next start`. `dist/` is
the whole build output and the snapshot is bundled into it, so `vinext start` no longer needs
`data/` beside it. The `SCVAL_*` file overrides (see "Local development") still swap in another
file through `node:fs` wherever the data modules load (the prerender, and `vinext start` for what
it renders on request), so a server given one should get the file the build had. `SITE_URL` and `SCVAL_BUILD_AT`
are fixed at build time on both vinext targets: `vite.config.ts` reads them with Vite's `loadEnv`
(the process environment first, then the mode's `.env` files) and inlines them with `define`, so
the prerendered pages and whatever is rendered on request (every 404) carry the same values,
whatever the server's environment says. An unset `SITE_URL` keeps the `http://localhost:3000`
fallback; an unset `SCVAL_BUILD_AT` becomes the instant the build ran. Only `next start` still
reads both at run time, so it needs the values `next build` had. `vite build` and `vinext start`
both load `.env` the way Next does. The Workers build empties `dist/` (it stages its prerender
there), so after `pnpm build:cloudflare` run `pnpm build:vinext` again before `pnpm start:vinext`.

`vite.config.ts` sets `prerender: { routes: '*' }`, so `pnpm build:vinext` prerenders everything
`next build` does — about 539 pages plus a 404 with the current snapshot, clubs and commitments
files (540 .html on 2026-10-04, 17 of them the clubs pages and one `/commits`; the exact counts are
derived from `data/field-hockey/snapshot.json` and `data/field-hockey/clubs.json` by `scripts/checks/assert-vinext-prerender.ts`),
all `revalidate: false` in `dist/server/vinext-prerender.json`: every page (HTML and RSC payload)
plus a 404 page, and every icon, apple-icon, `/icon-192`, `/icon-512`, OG image (root,
`/standings`, one per league, game, date and team), `manifest.webmanifest`, `sitemap.xml` and
`robots.txt`, under `dist/server/prerendered-routes/`. `vinext start` seeds its cache from them at
startup ("Seeded N pre-rendered routes into memory cache") and serves each one as built. None of
them renders per request; a 404, which no prerendered route covers, is what the server renders on
request (see above).

The response-header contract is the same on all three servers — `next start`, `vinext start` and
the Worker: every page, metadata route and OG image carries the `next.config.ts` `headers()` rule,
`public, max-age=0, must-revalidate` (every cache asks again on every use, and the ETag makes an
unchanged page a 304; see `next.config.ts`); hashed `/_next/static/**` assets keep
`public, max-age=31536000, immutable` (served from build-time gzip/brotli/zstd files under
`vinext start`, `precompress: true` in `vite.config.ts`, because it does not compress them on the
fly); 404 pages are `private, no-cache, no-store, max-age=0, must-revalidate`, so no shared cache
keeps one; HTML pages carry an ETag and answer a matching `If-None-Match` with 304; and no server
sends `X-Powered-By`. `scripts/checks/smoke-server.sh <base-url> <next|node|workers>` checks all of it,
on every page the sitemap lists, against whichever server you started (its header shows the three
commands), and names the few checks that differ by target; CI runs it on all three. One known
difference: `OPTIONS` on a Route Handler (`/icon-192`, `/icon-512`) is a 204 under vinext and a
405 under Next.

### Cloudflare Workers

vinext's second target runs the same build as a Cloudflare Worker. One `vite.config.ts` serves
both: `--mode cloudflare` adds `@cloudflare/vite-plugin` and swaps `precompress` for vinext's
static-assets cache, and `cloudflare.config.ts` declares the Worker for the plugin and for
`cf deploy`.

```bash
pnpm build:cloudflare     # vite build --mode cloudflare into .cloudflare/output/
pnpm preview:cloudflare   # that build, run locally in workerd (Vite's preview port, 4173)
pnpm deploy:cloudflare    # vinext-cloudflare deploy --env cloudflare: build, then cf deploy
```

`pnpm build:cloudflare` prerenders the same routes as `pnpm build:vinext` (all
`revalidate: false`; the prerender runs the Worker bundle in Node) and writes a Cloudflare Build
Output to `.cloudflare/output/v0/`: the Worker bundle and its `worker.config.json` under
`workers/default/`, and its Workers Static Assets. A Worker has no filesystem to seed a cache
from, so `staticAssetsAdapter()` (from `@vinext/cloudflare`) packages the prerender into those
assets under `/_vinext/static-cache/`, with an `index.json` the Worker looks them up in: every HTML
page and the 404 with one RSC payload per page, and every metadata route and Route Handler
body. vinext also writes a `_headers` file giving `/_next/static/*` the immutable Cache-Control.
At run time Workers Static Assets serves `/_next/static/**` itself; every page URL misses it
(`notFoundHandling: 'none'`) and reaches the Worker, which answers from the static cache through
its `ASSETS` binding; and `runWorkerFirst` keeps the raw `/_vinext/static-cache/*` files from being
fetched directly (they are 404s). The Worker renders only 404s on request. `cloudflare.config.ts`
names the Worker `scvalfh`, turns on `nodejs_compat`, pins the compatibility date to the workerd
release the plugin bundles and declares no vars: `SITE_URL` and `SCVAL_BUILD_AT` are inlined at
build time (see "vinext"), and the `SCVAL_*` file overrides need a filesystem a Worker does not
have. `--mode cloudflare` loads `.env`, `.env.local`, `.env.cloudflare` and
`.env.cloudflare.local`, never `.env.production`, so put the Worker build's `SITE_URL` in the
environment or in `.env.cloudflare`.

`pnpm preview:cloudflare` serves `.cloudflare/output/` as built, without rebuilding, in workerd
(the runtime Cloudflare runs Workers on) through the Cloudflare Vite plugin, with the `ASSETS`
binding; it takes `vite preview`'s `--port`, `--strictPort` and `--host`. The response contract
above holds there, ETag and 304 included (the patched Worker entry answers the 304 as
`vinext start` does), with these intended differences:

- **Compression is the edge's.** The Worker compresses nothing and ships no precompressed copies
  (they would be public assets with no Content-Type), so under `vite preview` nothing carries a
  `Content-Encoding`; in production Cloudflare's edge compresses after the Worker. The Worker's
  ETag comparison is weak, so a page still revalidates once the edge weakens its tag.
- **Revalidating through `vite preview`** needs a `Cache-Control` on the request (a browser sends
  `max-age=0`): the preview proxy adds `Cache-Control: no-cache` to a bare conditional request,
  and a no-cache request never gets a 304, as on Next.js.
- **`/_next/static/**`** carries the asset layer's strong ETag rather than Node's weak one.
- **`x-vinext-build-id`** appears on the two Route Handler bodies, `/icon-192` and `/icon-512`,
  and on nothing else.
- **Image bytes.** The OG images and icons are prerendered by the Worker bundle, with next/og's
  WebAssembly renderer, so their PNGs are not byte-identical to the Node build's: same size and
  layout, with about 1-2% of pixels differing slightly in anti-aliasing.

**Start-up.** Cloudflare runs a Worker's entry module, and everything it imports statically, before the Worker can take
a request, and refuses an upload whose start-up takes more than a second of CPU (`Script startup exceeded CPU time
limit`, code 10021; developers.cloudflare.com/workers/platform/limits/, read 2026-12-22: one second on both plans).
Until 2026-12-22 that included the season's data, since vinext loads the root layout, every dynamic metadata route
(the sitemap, the OG images) and `proxy.ts` at start, and all three read it. Now those files import what reads the data
with an `import()`, when it is first needed. Soccer's Worker, on one machine (workerd's first import, eight runs each):

| | Before | After |
|---|---:|---:|
| Loaded at start | 9,568 KB, 124 modules | 1,208 KB, 70 modules |
| Time to start (median) | 536 ms | 38 ms |

The data loads on an instance's first page instead, so that page waits for it as it waited for the start before; pages
after it do not. **Keep it that way**: a file under `app/` that vinext loads at start (`layout.tsx`, `sitemap.ts`,
`robots.ts`, `manifest.ts`, an `opengraph-image.tsx`, a root `not-found.tsx` or `error.tsx`) and `proxy.ts` may not
import `src/store/season/snapshot.ts`, or anything that does, except through an `import()`: the contents are in `components/`
(`src/site/shell/RootShell.tsx`, `src/site/shell/sitemap-entries.ts`, the `*-og-card.tsx` files), the route
file only asks for them. `scripts/checks/assert-budgets.ts` adds up what each sport's built Worker loads at start
(`scripts/checks/lib/worker-startup.ts`) and fails over 1,600 KB, naming the largest modules and what imports each.

**What the Worker ships.** The prerender runs the Worker bundle itself in Node, and that bundle is then
uploaded, so whatever only the prerender needs ships too unless the build takes it out. Two steps in
`vite.config.ts` take it out (measured on 2026-12-15, gzip -9 as `scripts/checks/assert-budgets.ts` counts it):

| Worker | Before | After | Change |
|---|---:|---:|---:|
| field hockey | 3,073.4 KB | 2,102.3 KB | −32% |
| soccer | 2,972.6 KB | 1,991.4 KB | −33% |
| boys basketball | 3,295.6 KB | 2,310.2 KB | −30% |
| girls volleyball | 3,700.2 KB | 2,707.6 KB | −27% |
| VAL girls soccer | 1,966.7 KB | 984.3 KB | −50% |

`scripts/checks/assert-budgets.ts` holds each Worker to those numbers plus about 10%.

- **next/og is prerender-only** (`scripts/bundler/worker-prerender-only.ts`). Every OG image and icon is a `.route` body
  in the static cache, and an unknown param reaches its OG route only to call `notFound()`, so the Worker never
  draws an image. Once vinext has prerendered and packaged the static cache (in `pnpm build:cloudflare` and in
  `pnpm deploy:cloudflare`, which runs the prerender after the build: the step wraps the static cache adapter's
  `finalizePrerenderOutput`, which both call then), the build puts a stub in place of
  @vercel/og's `index.edge.js` chunk, an `ImageResponse` that throws if it is ever constructed. It also deletes
  that chunk's 56 WebAssembly modules (resvg, harfbuzz, yoga) and their lines in `worker.config.json`, about
  950 KB of gzip in every sport's Worker. The build fails instead if the chunk cannot be found by its source, is
  imported statically, exports anything else, or shares a `.wasm` with another module; if the static cache holds
  no image; if the prerender's record (`dist/server/vinext-prerender.json`) shows any image that did not render
  (vinext keeps building past one, and the Worker drew it on request before); or if the Worker was stripped already
  (`--skip-build`, below). `pnpm assert:vinext --cloudflare` checks the result: every image file and image Route Handler under
  `app/` drawn by the prerender, every staged image listed in the static cache, the stub, and no `.wasm` in the
  bundle. A force-static Route Handler is always answered from the cache, whatever the request's headers (see "The
  vinext patch"), so `/icon-192` and `/icon-512` never reach the stub. An image the static cache cannot be read for
  (Static Assets failing for that request) is a 500 now, where it used to be drawn.
- **One sport's registry and leagues** (`scripts/bundler/fold-by-sport.ts`). `bySport({ … })` is folded at build
  time to the build's own value, as the `process.env.SCVAL_SPORT === …` chains already did for the data files. So
  `src/catalog/teams/teams.ts`, `src/catalog/leagues/leagues.ts` and the other choices among sports no longer bundle every sport's registry and
  league configs. A team page's links to the same school on the other sport sites read a generated id → slug
  table (`src/catalog/schools/other-sport-slugs.ts`, written by `pnpm exec tsx scripts/season/build-other-sport-slugs.ts` and
  held to the registries by `tests/scripts/other-sport-slugs.test.ts`; rerun it after a registry change). Only a call
  whose argument is an object literal naming each sport once, of the `bySport` imported from
  `src/catalog/sports/current.ts`, is folded; the registry and league-config modules are declared free of side effects, so
  a sport's file nothing uses is dropped, and `tests/architecture/fold-by-sport.test.ts` holds them to declaring only.
  `pnpm assert:vinext --cloudflare` fails a Worker that names another sport's team (by its si.com slug).

The prerendered pages have the same content as before: compared with the build before these steps, for all five
sports, every page, RSC payload and image differs only in hashed asset names and build ids, and on some pages in
the order React flushed the same RSC rows and Suspense boundaries into the HTML.

What is left is mostly the bundled data. At request time the Worker still imports each page's module, to
read its `dynamicParams`, and renders 404s with the root layout, which reads the snapshot, the festival, clubs
and rosters. So the data cannot leave the bundle without a vinext change (reading route config without
importing the route) and lazily loaded data modules; neither is done.

**Deploying.** `pnpm deploy:cloudflare` loads `vite.config.ts` in mode `cloudflare`, builds and
prerenders, then runs `cf deploy --prebuilt --mode cloudflare`, which uploads the Worker and its
Static Assets (several hundred files) and promotes the new version. `--dry-run` validates the
setup without building or uploading, by existence and text checks only: `cloudflare.config.ts`
is there, `cf` and the plugin are installed, and `vite.config.ts` imports and calls
`cloudflare()` (the config is first parsed by the build). `--skip-build` does not work here: it skips the Vite
build but prerenders again, against the built Worker, whose next/og is already the stub, so it would package a
static cache with no image, and the build stops it before the cache is touched (see "What the Worker ships"). Always deploy through `pnpm deploy:cloudflare` (or pass
`--env cloudflare`): a bare `vinext-cloudflare deploy` builds in mode `production`, where
`vite.config.ts` leaves `cloudflare()` out, and the patched vinext refuses that build rather than
let `cf deploy` upload a stale `.cloudflare/output/` (see "The vinext patch").
A real deploy needs:

- a Cloudflare account with a workers.dev subdomain (the Worker is then served at
  `https://scvalfh.<subdomain>.workers.dev`) or a custom domain (`domains` in `defineWorker`);
- `CLOUDFLARE_API_TOKEN`, a token made from the "Edit Cloudflare Workers" template (or
  `pnpm exec cf auth login` on a workstation);
- `CLOUDFLARE_ACCOUNT_ID`, or a top-level `accountId` in `cloudflare.config.ts`;
- the Worker name, which `cloudflare.config.ts` picks from `SCVAL_SPORT` (`--name` is refused for a
  `cloudflare.config.ts` project): `scvalfh` for field hockey, `scvalfh-soccer` and
  `scvalfh-basketball` for the other two, one Worker per sport as each sport is its own build;
- `SITE_URL` set to the Worker's public origin in the build environment, since it is baked in at
  build time.

**How the sites deploy.** Cloudflare's own Git integration (Workers Builds) builds and deploys every
sport's Worker (`scvalfh`, `scvalfh-soccer`, `scvalfh-basketball`, `scvalfh-volleyball`, `scvalfh-val-soccer`)
on every push to `main`, the refreshes' data commits included. Each build reports back to GitHub as a
"Workers Builds: <worker>" check on the commit, linking its log in the Cloudflare dashboard. The build
and deploy commands, each Worker's `SCVAL_SPORT` and `SITE_URL`, and the account's credentials are set
there (Workers & Pages → the Worker → Settings → Build), not in this repo, so a build failure is read
there. So are its **build watch paths** (Settings → Build → Build watch paths), which decide which pushes build
which Worker: every Worker builds on everything (`*`) but the docs, the tests, the workflows, the root's Markdown
and the other four sports' data folders, so a refresh that writes only `data/<sport>/` (a sport's scores or
schedule) builds only its own Worker. A refresh that also writes shared files builds the others too, as it should:
the weekly roster refresh rewrites `data/players.json` and every sport's rosters. `pnpm -s watch-paths` prints each
Worker's lines to paste there, from `scripts/bundler/build-watch-paths.ts`, the record of them;
`tests/operations/build-watch-paths.test.ts` fails if a build ever renders from an excluded path (an import from `docs/` or
`tests/`, or a use of a sport's data that the build's `process.env.SCVAL_SPORT` does not limit to that sport).
Every build still bundles all sports' data files, so the paths change when a site rebuilds, never what it renders.
Change the dashboard and that file together. A push of 20 commits or more builds every Worker anyway. Builds do not wait for `ci`: what keeps a red commit off `main` is the pull request's own `ci`
run, and a refresh runs `tests/refresh` before it pushes. A build that fails leaves the last good version
serving; the next push to `main` builds again.

A GitHub Actions deploy (`deploy-cloudflare.yml`, which waited for a green `ci` on `main` and let only
recognised data commits ship above it) was the plan before Workers Builds was connected. It never
deployed (no `CLOUDFLARE_API_TOKEN` was ever set), and it was removed on 2026-12-03 so the two could
never both upload.

**Why the sites moved here from Vercel.** The Vercel team was paused in November 2026 for
going over the Hobby plan's 10 GB of Fast Origin Transfer, the bytes Vercel's CDN fetches from
behind itself on a cache miss. Every page here is prerendered, but Vercel's CDN cache is per
deployment, each sport redeploys after every data refresh (about 4 a day per project), and most of
the ~1,000 pages per sport (games, dates, teams) are each requested rarely, so nearly every request,
crawlers' included, was a miss. Workers Static Assets and Worker requests are not billed by the
byte: the free plan allows 100,000 Worker requests a day (every page and RSC request is one;
`/_next/static/**` is free), and the $5 paid plan 10 million a month.

### The vinext patch

`patches/vinext@1.4.5.patch` is applied by pnpm at install (`patchedDependencies` in
`pnpm-workspace.yaml`), so `node_modules/vinext` is never the stock package. It closes nine
vinext 1.4.5 gaps that broke this site's contract with `next build`/`next start` or kept one of
the two vinext targets from building or serving it; each fix carries a comment citing the
behaviour it matches, and `pnpm-workspace.yaml` lists them (file paths below are under
`node_modules/vinext/dist/`):

- **`notFound()` in a metadata route** (`server/metadata-route-response.js`): the per-game, date
  and team OG images answered an unknown param with a 500 instead of a 404.
- **Prerendered 404s** (`server/app-page-cache.js`, `server/app-rsc-response-finalizer.js`): a
  page whose prerender ends in `notFound()` (the field-hockey-only pages of a soccer or basketball
  build) is stored with its 404 and served from the cache, where the `headers()` rule replaced its
  policy, so that 404 went out with the pages' cache rule. It now gets the never-cache header a 404
  rendered on request has. One case is left on the Node server only: there the build skips those
  pages, so the first request for one after a start renders it and still carries the pages' rule
  (`public, max-age=0, must-revalidate`, which no cache may reuse without asking); every later
  request is served from the cache with the never-cache header.
- **ISR lifetime** (`build/prerender.js`, `server/app-page-response.js`,
  `server/app-route-handler-dispatch.js`): the prerender read a `headers()` Cache-Control rule back
  as each page's revalidate time, so under the earlier `s-maxage=300` rule `vinext start`
  re-rendered every "static" page after five minutes; pages are `revalidate: false`, as on Next.
  Dormant under today's rule, which has no `s-maxage`.
- **ETags and 304s** (`server/app-page-cache.js`, `server/prod-server.js`,
  `server/app-router-entry.js`): pages served from the cache had no validator, so revalidation
  never got a 304; they now carry Next's FNV-1a ETag, and both the Node server and the Worker
  entry answer a matching `If-None-Match` with 304. Cached Route Handler and metadata route bodies
  get none, as on Next.
- **Metadata and Route Handler prerendering** (`build/prerender.js`,
  `server/metadata-route-response.js`, `server/prerender-manifest.js`, `server/seed-cache.js`):
  only `"use cache"` metadata routes were prerendered and no Route Handler was, so the icons,
  every OG image, the manifest, sitemap and robots rendered per request. A Route Handler with a
  numeric `revalidate` keeps it as its ISR lifetime, as on Next.
- **One config, two targets** (`index.js`): with `cloudflare.config.ts` in the repo, vinext
  refused every build that lacked the `cloudflare()` plugin, so `pnpm build:vinext` could not run
  at all. A Vite config that imports `cloudflare` from `@cloudflare/vite-plugin` and calls it now
  chooses per build (found by the same text scan `vinext-cloudflare deploy` uses); the guard still
  stops a project whose Cloudflare config never wired the plugin in (no import, a type-only import,
  or a binding never called). A `vinext-cloudflare deploy` build that leaves the plugin out (no
  `--env cloudflare`) is refused too, since `cf deploy` would then upload a stale Workers build.
- **Build metadata in the Workers upload** (`index.js`): vinext's `.assetsignore` listed only
  `.vite`, so Workers Static Assets served `vinext-client-entry-manifest.json` (build-only
  metadata) publicly, where `vinext start` and Next answer 404. It is now listed too.
- **`.wasm` in the Cloudflare prerender** (`build/prerender-cloudflare-loader.js`): the
  prerender runs the Worker bundle in Node, which could not import next/og's `.wasm` modules the
  workerd way, so `pnpm build:cloudflare` died on the first OG image or icon. A loader hook now
  loads each one as a compiled `WebAssembly.Module`, as workerd does.
- **Force-static Route Handlers always read the cache** (`server/app-route-handler-dispatch.js`):
  a request vinext answers past the shared cache (an `X-Vinext-Interception-Context` header it
  cannot verify, which anyone can send) ran `/icon-192` and `/icon-512` again instead of reading
  their stored bodies. The Worker cannot draw an image (see "What the Worker ships"), so those
  answered 500. A `force-static` handler reads no request, as on Next, so its stored body is
  always the answer.

`patches/@vinext__cloudflare@1.3.4.patch` makes one change, in
`node_modules/@vinext/cloudflare/dist/cache/static-assets-adapter.build.js`:
`staticAssetsAdapter()` packaged the prerendered pages and metadata routes but not Route
Handlers, so the Worker rendered `/icon-192` and `/icon-512` with satori/resvg on every request.
It now packages them as it does metadata routes, under the cache key the Worker reads.

The patches were ported from vinext 1.0.0 on 2026-11-10. Four of the 1.0.0 patch's fixes were
dropped then, because 1.4.5 ships them: the header source with a nested group
(`/:path((?!_next/static/).*)`) is parsed correctly, a 404 rendered on request keeps its no-store
header against a `headers()` rule, an unknown param under `dynamicParams = false` gets the root
not-found, and a static Route Handler reads the cache. `scripts/checks/smoke-server.sh` still checks each
of those on all three servers, and that the patch's two internal headers
(`x-vinext-prerender-page-cache-control`, `x-vinext-cached-not-found-page`) never leave the server.
vinext 1.4.5's client router also asks for a page's RSC payload as Next does (the page's URL with
`RSC: 1` and a `_rsc` hash; a request without the hash is a 307 to the URL that has it), where
1.0.0 fetched `/<path>.rsc`; the smoke script follows that redirect.

Both patches are pinned to exact versions (`package.json` pins vinext 1.4.5 and
`@vinext/cloudflare` 1.3.4, and the `patchedDependencies` keys name them), so a version bump
means re-checking each hunk against upstream: drop the ones upstream has fixed and re-port the
rest. The way that worked for 1.4.5: install the new versions unpatched, run both builds, both
prerender assertions and `scripts/checks/smoke-server.sh` on both targets, and port only what fails.
Drop each patch entirely once upstream ships all of its fixes. The Cloudflare tooling is
pre-release and pinned exactly too: `@cloudflare/vite-plugin` 2.0.0-beta.sha-ad79608dd and `cf`
1.0.0-beta.6 share miniflare, `@cloudflare/config` and the workerd that `cloudflare.config.ts`'s
compatibility date follows, so bump the two together and re-run the Workers build, preview and
`--dry-run` (`pnpm-workspace.yaml` has the details).
