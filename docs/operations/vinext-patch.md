# The vinext patches

pnpm applies three patches at install (`patchedDependencies` in pnpm-workspace.yaml), so `node_modules/vinext` is never the
stock package. The third is [one setting added to `cf`](#the-one-setting-added-to-cf). The other two close ten gaps of vinext 1.4.9 and one of `@vinext/cloudflare` 1.5.1 that broke this site's contract
with `next build` and `next start`, or kept one of the two vinext targets from building or serving it. Each hunk carries a
comment citing the Next behaviour it matches.

## The ten gaps of vinext 1.4.9

`patches/vinext@1.4.9.patch`, 54 hunks in 16 files. Paths are under `node_modules/vinext/dist/`.

| # | Gap | Files |
| --- | --- | --- |
| 1 | `notFound()` in a metadata route was a 500 | server/metadata-route-response.js |
| 2 | A prerendered 404 went out cacheable | server/app-page-cache.js, app-rsc-response-finalizer.js, internal-marker-headers.js (new) |
| 3 | A `headers()` rule became every page's ISR lifetime | build/prerender.js, server/app-page-response.js, app-route-handler-dispatch.js, internal-marker-headers.js |
| 4 | Cached pages had no ETag, so no 304 | server/app-page-cache.js, prod-server.js, app-router-entry.js |
| 5 | Metadata routes and static Route Handlers were not prerendered | build/prerender.js, prerender.d.ts, server/metadata-route-response.js, prerender-manifest.js and .d.ts, seed-cache.js |
| 6 | A Node build was refused beside a cloudflare.config.ts | index.js |
| 7 | The client entry manifest was served publicly | index.js |
| 8 | A Cloudflare prerender could not import next/og's `.wasm` | build/prerender-cloudflare-loader.js |
| 9 | A `force-static` Route Handler could run again | server/app-route-handler-dispatch.js |
| 10 | Two builds of the same code shared no page | config/next-config.js |

1. **`notFound()` in a metadata route.** The OG images of a game, a date and a team answered an unknown param with a 500
   instead of a 404.
2. **Prerendered 404s.** A page whose prerender ends in `notFound()` (one sport's page in another sport's build) is stored
   with its 404 and served from the cache, where the `headers()` rule replaced its policy. It now gets the never-cache
   header a 404 rendered on request has. One case is left, on the Node server only: that build skips those pages, so the
   first request for one after a start renders it under the pages' rule (`public, max-age=0, must-revalidate`, which no
   cache may reuse without asking). Every later request has the never-cache header.
3. **ISR lifetime.** The prerender read a `headers()` Cache-Control back as each page's revalidate time, so under a rule
   with `s-maxage=300`, `vinext start` rendered every static page again after five minutes. Pages are `revalidate: false`,
   as on Next. Dormant under today's rule, which has no `s-maxage`.
4. **ETags and 304s.** Pages served from the cache had no validator, so a revalidation always got the whole body. They carry
   Next's FNV-1a ETag, and the Node server and the Worker entry answer a matching `If-None-Match` with a 304. Cached Route
   Handler and metadata route bodies get none, as on Next.
5. **Metadata routes and Route Handlers.** Only `"use cache"` metadata routes were prerendered, and no Route Handler, so the
   icons, every OG image, the manifest, the sitemap and robots rendered per request. `next build` prerenders all of them. A
   Route Handler with a numeric `revalidate` keeps it as its ISR lifetime, as on Next.
6. **One config, two targets.** With a cloudflare.config.ts in the repository, vinext refused every build without the
   `cloudflare()` plugin, so `pnpm build:vinext` could not run. A Vite config that imports `cloudflare` from
   `@cloudflare/vite-plugin` and calls it now chooses per build, found by the text scan `vinext-cloudflare deploy` uses:
   that is why vite.config.ts must import and call it in its own text. The guard still stops a project that never wired the
   plugin in. A `vinext-cloudflare deploy` that leaves it out (no `--env cloudflare`) is refused too, since `cf deploy`
   would upload whatever Workers build was left over.
7. **Build metadata in the upload.** vinext's `.assetsignore` listed only `.vite`, so Workers Static Assets served
   `vinext-client-entry-manifest.json`, where `vinext start` and Next answer 404.
8. **`.wasm` in the Cloudflare prerender.** The prerender runs the Worker bundle in Node, which could not import next/og's
   `.wasm` modules the workerd way, so `pnpm build:cloudflare` died on the first OG image. A loader hook gives each as a
   compiled `WebAssembly.Module`, as workerd does.
9. **Force-static Route Handlers.** A request that vinext answers past the shared cache (one with an
   `X-Vinext-Interception-Context` header it cannot verify, which anyone can send) ran `/icon-192` and `/icon-512` again.
   The Worker cannot draw an image (scripts/bundler/worker-prerender-only.ts), so they answered 500. A `force-static`
   handler reads no request, so its stored body is always the answer.
10. **One ID for the same code.** Every prerendered page carries two IDs of its build: the build ID, which `generateBuildId`
    sets, and a token the browser compares before it uses the next page's data, which was random whatever the build ID was.
    So every page of every build was a new file, and a deploy uploaded all of them. The token is now a hash of the build ID
    when the project sets one. Next compares the build ID itself, so there two builds with one ID are already one build.
    `scripts/bundler/build-id.ts` makes ours. Two builds with one ID are one to a page left open as well: it keeps its
    layouts and takes only the next page's data, so the ID changes with anything a layout shows.

The patch also adds one thing no Next.js has, in build/prerender.js: before it draws a page, the prerender offers it to the
function at `globalThis[Symbol.for("scvalfh.keptPage")]`, where there is one. `scripts/bundler/kept-pages.ts` puts it there,
and returns a page an earlier build drew ([what a deploy draws](../deployment.md#how-the-sites-deploy)). Without it a build
draws every page.

## The one gap of @vinext/cloudflare 1.5.1

`patches/@vinext__cloudflare@1.5.1.patch`, one hunk, in dist/cache/static-assets-adapter.build.js. `staticAssetsAdapter()`
packaged the prerendered pages and metadata routes but not Route Handlers, so the Worker rendered `/icon-192` and
`/icon-512` on every request. It packages them as it does metadata routes, under the key the Worker reads.

## The one setting added to cf

`patches/cf@1.0.0-beta.6.patch`, one line of dist/containers-BY8pinEV.mjs. `cf deploy` uploads the files Cloudflare does not
have in batches of 50, three batches at once, and has no option for more. Field hockey's 7,354 files took 83 seconds that
way (2026-12-28). The patch reads the number from `SCVAL_UPLOADS_AT_ONCE`, three when it is unset. `.github/workflows/deploy.yml`
sets eight, and deploys again at three if that fails: `cf` retries a batch five times itself, and what is already up is not
sent twice. Cloudflare documents no limit, so watch the first deploys for warnings from the upload. A new version of `cf` has the number under
another name in another file: find `concurrency` beside "asset upload". Without the patch a deploy works, only slower.

## Taking a new version

All three patches are pinned to exact versions: package.json pins the packages, and the `patchedDependencies` keys name
them. A new version means checking each hunk against upstream. What works: install the new versions unpatched, run both
builds, both prerender assertions and scripts/checks/smoke-server.sh on both targets, and port only what fails. From 1.4.5 to 1.4.9
(2026-12-28) every hunk was still needed; only the metadata routes' (gap 5) had to be rewritten.

Four more fixes were in the patch for 1.0.0, and 1.4.5 ships them: a header source with a nested group
(`/:path((?!_next/static/).*)`), the no-store header of a 404 rendered on request, the root not-found for an unknown param
under `dynamicParams = false`, and a static Route Handler that reads the cache. The smoke test still checks each of them on
all three servers, and that the patch's two internal headers (`x-vinext-prerender-page-cache-control`,
`x-vinext-cached-not-found-page`) never leave the server.

The Cloudflare tooling is pre-release and pinned with it: pnpm-workspace.yaml says which versions belong together.

## The size of the page cache

`vinext start` seeds an in-memory cache with every prerendered route. `cacheMaxMemorySize` (next.config.ts) is at least twice
the bytes of dist/server/prerendered-routes after `pnpm build:vinext`, rounded up to a multiple of 128 MB. Under that, the
first pages seeded are evicted while the rest are read, and their first request renders on demand: scripts/checks/
smoke-server.sh fails on the `x-nextjs-cache: MISS`.

| Measured | Bytes | Files (.html, .rsc, .route) | Setting | Why |
| --- | --- | --- | --- | --- |
| 2026-12-21 | 979,885,283 | 3,478, 3,477, 1,746 | 1,920 MB (2.05 ×) | The archive's editions and the national clubs (DESIGN §58, §59). 1,664 MB was 1.78 × |
| 2026-12-20 | 820,824,780 | 2,728, 2,727, 1,746 | 1,664 MB (2.13 ×) | The Winter Escape (DESIGN §54.6). It was over the 768 MB then set, and the smoke test found 619 pages at MISS |
| 2026-10-06 | 367,917,653 | 1,081, 1,080, 1,062 | 768 MB (2.19 ×) | Southern California (DESIGN §24). 384 MB was 1.09 × |
| 2026-10-04 | 163,011,433 | 537, 536, 522 | 384 MB (2.47 ×) | Five leagues, 49 teams |
| 2026-10-02 | 127,990,691 | not recorded | 384 MB | 43 teams |
