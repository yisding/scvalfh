# Building and deploying

Each of the five sites is this repository built with a different `SCVAL_SPORT`, on its own origin. Every page, image and
feed is made while the site is built. Nothing reads a database or a source when a page is asked for; the only thing a
server renders on request is a 404.

It is still not a folder of static files (`output: 'export'`): the 404s for unknown addresses, the metadata routes
and the redirects of old game addresses need a server.

| Target | Build | Serve | Used for |
|---|---|---|---|
| Next.js | `pnpm build` | `pnpm start` | development, and any Node host |
| [vinext](https://github.com/cloudflare/vinext) on Node | `pnpm build:vinext` | `pnpm start:vinext` | the same app on Vite; checked in CI |
| Cloudflare Workers | `pnpm build:cloudflare` | `pnpm preview:cloudflare` locally | **the live sites** |

vinext is a reimplementation of the Next.js API surface on Vite. All three targets are held to one response contract by
`scripts/checks/smoke-server.sh <base-url> <next|node|workers>`, on every page the sitemap lists:

- a page, a metadata route and an image are `public, max-age=0, must-revalidate`, with an ETag, and answer a matching
  `If-None-Match` with 304 (`next.config.ts` has the rule and the reason). On the live sites Cloudflare dropped the ETag
  from every page and image checked on 2026-12-31, so a browser there downloads an unchanged page again;
- `/_next/static/**` is `public, max-age=31536000, immutable`;
- a 404 is `no-store`, so no shared cache keeps one;
- no server sends `X-Powered-By`.

`OPTIONS` on a Route Handler is a 204 on vinext and a 405 on Next.

## Before a build

Set two variables where the build runs. Both are baked in.

- `SITE_URL`: the site's own origin. Unset, canonical links, the sitemap and link previews say `http://localhost:3000`.
- `SCVAL_SPORT`: the sport. Unset is field hockey.

Unset, `SCVAL_BUILD_AT` becomes the moment of the build. The vinext builds read `.env` files as Vite does; the
Cloudflare build reads `.env.cloudflare` and never `.env.production`. The production origins of all five sites are in
`src/catalog/sports/sites.ts`, for the links between them.

## How the sites deploy

`.github/workflows/deploy.yml` builds each site on a GitHub runner and uploads it to its Cloudflare Worker. The Workers are
`scvalfh` (field hockey), `scvalfh-soccer`, `scvalfh-basketball`, `scvalfh-volleyball` and `scvalfh-val-soccer`;
`cloudflare.config.ts` picks the name from `SCVAL_SPORT`. Cloudflare builds nothing itself, so no build uses its build
minutes, and GitHub's runners are free for a public repository.

**What starts it**: a push to `main`; a refresh, as soon as it has pushed (GitHub starts nothing by itself for a push made
with a workflow's own token); and once a day a schedule. The first job, `plan`, asks Cloudflare which commit each site is
serving, and names the sites that a file they are built from has changed for since, or that were built on an earlier day.
Each of those has a job of its own, which builds `main`'s tip and uploads it. The run's summary says why each site was
deployed or left.

One site has one deploy at a time, and one more waiting. A push that lands during a deploy finds that site still behind, so
now and then a site is deployed twice where once would do.

**What a site is built from** is everything but what no build reads (the docs, the tests, the refreshes' code, the player
registry) and the other sports' data folders. So one sport's scores rebuild one site. `scripts/bundler/site-paths.mjs` is the
list, and `tests/operations/site-paths.test.ts` fails if a build reaches a path it leaves out.

**What a deploy uploads** is the files Cloudflare does not have yet. Every page carries the build's ID
(`scripts/bundler/build-id.ts`), which stays the same when a refresh brings only new results, of the season or of a
tournament, so a deploy sends just the pages the results are on. For that, nothing on every page may change with a refresh:
"Updated 3:42 PM" comes from `/updated.json` after the page has loaded, and the phone's Scores tab links to `#latest`, not to
a date. `tests/site/shell/frame-after-refresh.test.ts` draws the frame of every page before and after a refresh and fails if
the two differ. Any other change makes a new ID and sends every page. So does each refresh whose snapshot is over 36 hours
old while the season is on, as every page then says when it was read. A build with something not committed gets a random ID.
Eight batches of files go up at once, where `cf` alone sends three
([the patch](operations/vinext-patch.md#the-one-setting-added-to-cf)).

**What a deploy draws** is what no earlier build has drawn. GitHub's Actions cache holds both kinds between deploys, and `ci`
draws everything.

- **Preview images**, nearly half of a build's rendering. `src/site/metadata/draw-image.ts` keeps each under a hash of what
  is on it, one folder per site. A new version of the renderer starts it afresh. A card therefore prints the day of the last
  result on it, never when the scores were read, or a refresh with nothing new would draw and upload one for every team and
  league. `tests/site/metadata/cards-after-refresh.test.ts` holds every kind of card to that.
- **Field hockey's pages**, when only a tournament's results changed. A full build leaves its pages behind, and a later one
  with the same build ID, the same season files, the same files in `public/` and the same Pacific day takes them back, all but the ones that can
  show the new results: the changed event's own, the clubs', the tournament lists, the home page and a few more.
  `scripts/bundler/kept-pages.ts` has the rules.

A kept page that should have been drawn would go on showing old results, so two things watch the rules. A test walks the
imports of every school page and fails if one reaches a results file. For the tournaments' pages, which all do,
`check-kept-pages.yml` builds the site twice every night, with one event's results as they were some days ago and as they are
now, and compares each page that would have been kept. If one differs, the run is red and deploys draw every page until
`scripts/bundler/kept-pages.ts` changes. **To draw every page once**, run the `deploy` workflow by hand with "Deploy every
site, changed or not". **To turn kept pages back on** after a fault that was not in that file, delete the `pages-off-…` entry
under Actions, Caches.

**The comparison is with what is live**, not with the push before: each version is tagged with its commit, and
`scripts/deploy/plan.mjs` reads the tag. A deploy that failed, or that a newer one replaced in the queue, is made up by
the next run. A version uploaded by hand has no tag, so the next run deploys that site again.

**A site built on an earlier day is deployed again**, since some pages go by the day they are built: the home page's notice of
an event goes up in the first build of its week, and a club league's "today" is the build's. The daily run, soon after
midnight, sees to it. When GitHub drops that one, the day's first deploy does, whatever started it.

**A deploy does not wait for CI.** What keeps a broken commit off `main` is the pull request's own CI run, and a refresh
runs `tests/refresh/` before it pushes. A build that fails leaves the last good version serving, and shows as a failed
`deploy` run.

**To deploy by hand**, run the `deploy` workflow from the Actions tab; "Deploy every site, changed or not" skips the
comparison. **To go back to an earlier version**, roll back on the Worker's Deployments page in Cloudflare, and revert
the commit before anything else is pushed: the next run finds the site behind and deploys `main` again.

**Two Workers are not sites**: `scvalfh-logos` serves [the logos](#the-logos) of all five, and a merge that changes one deploys
it; and `scvalfh-refresh-timer`, which sees to it that the tournament refreshes run when scores change
and when GitHub drops a run. The timer is deployed by hand from `workers/refresh-timer/` ([runbook](operations/runbook.md#the-refresh-timer)), and no push deploys it.

### The token

One Cloudflare token deploys every site, and the logos. It is in the repository's `cloudflare` environment (Settings, Environments), which only
`main` can use, so no pull request can read it:

- secret `CLOUDFLARE_API_TOKEN`: an account API token (Cloudflare: Manage account, Account API tokens). A deploy needs it to
  edit six Workers that exist, the five sites' and `scvalfh-logos`, and nothing else. The one in use covers more, the
  ncfh.net zone among it, so handle it as the key to the domain too. No workflow uses the rest: each uploads a version and
  moves the traffic to it, and leaves routes and domains as they are;
- variable `CLOUDFLARE_ACCOUNT_ID`: the account they are in. It is not a secret.

A new sport's Worker is made by hand once (below); see that the token's policy covers it. When the token has expired or been
revoked, `plan` fails in its first seconds with Cloudflare's answer.

### From your machine

```bash
pnpm deploy:cloudflare              # build, prerender, upload, promote
pnpm deploy:cloudflare --dry-run    # checks the setup only: no build, no upload
```

It needs `CLOUDFLARE_API_TOKEN` (from the "Edit Cloudflare Workers" template, or `pnpm exec cf auth login`),
`CLOUDFLARE_ACCOUNT_ID`, `SCVAL_SPORT` and `SITE_URL`. Two ways not to do it:

- a bare `vinext-cloudflare deploy`, without `--env cloudflare`, would upload whatever an earlier build left behind. The
  patched vinext refuses it;
- `--skip-build` prerenders again against a Worker whose image renderer is already gone (below). The build stops it.

### Any other host

A host that runs Next.js can serve `pnpm build`. Give it a project per sport. `scripts/vercel-ignore-build.sh <sport>` is
an ignored-build step for Vercel that skips a push touching only another sport's data. The sites moved off Vercel in
November 2026: nearly every request to a thousand rarely read pages missed its per-deployment cache, and the bytes
fetched behind it went over the free plan's 10 GB.

On your own machine, `pnpm build && pnpm start` or `pnpm build:vinext && pnpm start:vinext` behind a reverse proxy, with
the refresh on a scheduler ([runbook](operations/runbook.md#self-hosting-the-cron)). Under `next start`, a request for the
preview image of an unknown address leaves a small 404 entry in `.next/server/app`. They are safe to delete.

## Cloudflare Workers

One `vite.config.ts` serves both vinext targets. `--mode cloudflare` adds Cloudflare's plugin and
`cloudflare.config.ts` declares the Worker. The output is `.cloudflare/output/`: the Worker's bundle, and its static assets.

A Worker has no filesystem, so the prerendered pages are packed into the static assets with an index. `/_next/static/**`
is served without touching the Worker. A page's address always reaches the Worker, which looks it up in the index and
answers with the stored bytes. The raw stored files cannot be fetched directly.

A page is stored as one file: its HTML, then the data for moving to it inside the site, which vinext itself would pack as
two. Cloudflare counts files, 20,000 a Worker on the free plan. `scripts/bundler/one-file-pages.ts` puts the halves together
once vinext has packed them, and `one-file-pages-worker.ts` takes them apart when a page is asked for. With a new vinext that
packs or names its files another way the build stops, or `tests/scripts/one-file-pages.test.ts` fails: it holds the two to
vinext's own answers.

Two routes are files at their own addresses, which the Worker never sees (`scripts/bundler/plain-files.ts`):
`/tournaments/stamps.json`, which every open tournament page asks for once a minute, and `/updated.json`, which every page asks
for once. A request that reaches a Worker counts against the free plan's 100,000 a day, which the five sites share.

`pnpm preview:cloudflare` serves that output in workerd, the runtime Cloudflare runs. It differs from the Node servers
only here:

- **Nothing is compressed**: the edge does it in production.
- **A conditional request needs a `Cache-Control` header** to get a 304 through the preview's proxy. A browser sends one.
- **Images are not byte-identical** to the Node builds': another build of the same renderer, 1 to 2 % of pixels.

### The logos

`scvalfh-logos` is one Worker with the school and club logos of all five sites: `public/mascots/` and `public/club-logos/`,
3,552 files and no code. Two routes give it `/mascots/*` and `/club-logos/*` on every site's own origin, and a route goes
before the site's own Worker, so a page names a logo as it always did. A site's build drops its copy
(`scripts/bundler/shared-logos.ts`), which leaves room under Cloudflare's 20,000 files a Worker. The Node servers and
`pnpm dev` serve the logos from `public/`, and `pnpm preview:cloudflare` does the same in the shared Worker's place. A
site's `workers.dev` address has no route, so its pages show no logos.

**A merge that changes a logo uploads them all** (`.github/workflows/deploy-logos.yml`), in less time than a site takes to
build. If that run fails, a page can show a logo that is not up yet: run it again from the Actions tab.

**The routes are set by hand**, from `workers/logos/`, signed in to the Cloudflare account that has the sites; a new site
under ncfh.net needs nothing. This is also how the Worker is made again if it is ever deleted (`deploy`, which sets the
routes too):

```bash
cd workers/logos
npx wrangler@4.177.0 deploy            # the logos and the routes
npx wrangler@4.177.0 triggers deploy   # the routes alone
```

### Start-up

Cloudflare refuses a Worker that takes more than one second of CPU to start (code 10021; its limits page, read
2026-12-22). So nothing loaded at start may import the season's data. Soccer's Worker, measured 2026-12-22, median of
eight starts:

| | With the data at start | Now |
|---|---:|---:|
| Loaded at start | 9,568 KB, 124 modules | 1,208 KB, 70 modules |
| Time to start | 536 ms | 38 ms |

The rule: `proxy.ts` and every file vinext loads at start (`app/layout.tsx`, `sitemap.ts`, `robots.ts`, `manifest.ts`,
each `opengraph-image.tsx`, a root `not-found.tsx` or `error.tsx`) may reach `src/store/season/snapshot.ts` only through
an `import()`. The contents live in `src/site/` and the route file asks for them. The data then loads on an instance's
first page. `scripts/checks/assert-budgets.ts` adds up what each built Worker loads at start and fails over 1,600 KB,
naming the largest modules and what imports each.

### What the Worker ships

The Worker's own bundle renders the pages during the build and is then uploaded, so it also carries what only the build
needed. Three steps take that out (gzip, measured 2026-12-15 for the first two):

| Worker | Before | After | Change |
|---|---:|---:|---:|
| field hockey | 3,073.4 KB | 2,102.3 KB | −32% |
| soccer | 2,972.6 KB | 1,991.4 KB | −33% |
| boys basketball | 3,295.6 KB | 2,310.2 KB | −30% |
| girls volleyball | 3,700.2 KB | 2,707.6 KB | −27% |
| VAL girls soccer | 1,966.7 KB | 984.3 KB | −50% |

- **The image renderer** (`scripts/bundler/worker-prerender-only.ts`). Every preview image is drawn during the build, so
  once the pages are packed the renderer is replaced by a stub that throws, and its WebAssembly is deleted. The build
  fails instead of guessing if the chunk is not exactly what it expects or any image did not render.
- **The other sports' teams, leagues and corrections** (`scripts/bundler/fold-by-sport.ts`). A `bySport({ … })` call whose
  argument names each sport once is replaced by this build's value, so the rest is dropped.
  `pnpm assert:vinext --cloudflare` fails a Worker that names another sport's team.
- **The other sports' part of a shared data file** (`scripts/bundler/own-sport-data.ts`): the links of
  `data/broken-links.json` and the research rounds of `data/commitments.json`.

The data itself stays in the bundle: to answer a 404 the Worker imports the route's module and the root layout. Taking it
out would need vinext to read a route's settings without importing the route.

`scripts/checks/assert-budgets.ts` holds each Worker to these sizes plus about 10 %
([operations/budgets.md](operations/budgets.md) has every limit and where its number comes from).

### The file limit

Cloudflare's free plan takes 20,000 files a Worker, so 20,000 a site, and refuses an upload with more: the site would go on
serving its last version. A page is [one file](#cloudflare-workers), and a game, a team and a day of scores have a preview
image as well. The 3,552 logos are on [a Worker of their own](#the-logos). Files in each
build, 2026-12-30:

| | Files |
|---|---:|
| volleyball | 7,785 |
| basketball | 7,326 |
| field hockey | 5,464 |
| soccer | 4,525 |
| VAL girls soccer | 378 |

Two things watch the number (`scripts/deploy/file-count.mjs`):

- `pnpm assert:vinext --cloudflare` counts every build in CI. It warns from 18,000 and fails from 19,500.
- **A deploy opens an issue** when it passes 18,000, and one more at 19,000. A refresh adds games, two files each, and no
  pull request counts those.

When one is near: a season or a level that is over can leave out its games' preview images; a club season kept from an
earlier year is about 500 files; the paid plan ($5 a month for the account) takes 100,000 files a Worker.

## The vinext patch

`patches/vinext@1.4.9.patch` and `patches/@vinext__cloudflare@1.5.1.patch` are applied when pnpm installs (a third,
`patches/cf@1.0.0-beta.6.patch`, is the `cf` tool's), so `node_modules/vinext` is never the stock package. Each fix has
a comment in the patch, and [operations/vinext-patch.md](operations/vinext-patch.md) goes through them. Without them:

| Gap | What broke |
|---|---|
| `notFound()` in a metadata route | the image of an unknown address was a 500, not a 404 |
| prerendered 404s | a stored 404 went out with the pages' cache rule |
| page lifetime | a `Cache-Control` rule was read back as "re-render after n seconds" |
| ETags | a stored page had no validator, so nothing was ever a 304 |
| prerendering metadata routes and Route Handlers | icons, images, the sitemap and the manifest were rendered on every request |
| one config, two targets | `pnpm build:vinext` could not run beside a `cloudflare.config.ts` |
| build metadata in the upload | a build-only manifest was public |
| `.wasm` in the Cloudflare prerender | the build died on the first image |
| force-static Route Handlers | a header anyone can send made them render again |
| the static-assets adapter (`@vinext/cloudflare`) | the Route Handlers were left out of the packed pages |

One case is left on vinext's Node server: the first request for a page this sport does not have, after a start, is a 404
with the pages' rule (`max-age=0, must-revalidate`, which no cache reuses without asking). Later ones are right.

**Changing a version.** The versions are pinned exactly in `package.json`, and the patches are keyed to them. Install the
new version without the patch, run both vinext builds, their prerender checks and `scripts/checks/smoke-server.sh` on both,
and port only what fails. `@cloudflare/vite-plugin` and `cf` are pre-release and share their internals: move them
together, with the compatibility date in `cloudflare.config.ts`. Drop a patch once upstream has all of its fixes.
