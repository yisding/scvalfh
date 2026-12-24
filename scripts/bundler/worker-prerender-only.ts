/**
 * Prerender-only code out of the Cloudflare Worker (README "Cloudflare Workers", "What the Worker ships").
 *
 * `pnpm build:cloudflare` prerenders every route by running the Worker bundle itself in Node, and then ships that same
 * bundle. Some of it is needed only by the prerender. The OG images and icons are drawn by next/og (@vercel/og's
 * `index.edge.js`: satori, plus the resvg, harfbuzz and yoga WebAssembly modules), about 950 KB of gzip in every sport's
 * Worker, and every image it draws is a `.route` body in the static cache that the Worker answers from. An unknown
 * param reaches its OG route at run time, but each one calls `notFound()` before it builds an image. So once the
 * prerender has run, the Worker never constructs an `ImageResponse`.
 *
 * After the prerender and the static cache's packaging, `stripPrerenderOnly` puts a stub in place of the
 * `index.edge.js` chunk: an `ImageResponse` that throws if it is ever constructed. It also deletes that chunk's
 * `.wasm` modules and their lines in the Build Output's `worker.config.json`. An image the static cache somehow left
 * out would then answer 500 with a message naming this file, where it used to render. The prerender checks
 * (scripts/checks/assert-vinext-prerender.ts --cloudflare: every staged `.route` is listed in the static cache and present)
 * and the smoke's image checks (scripts/checks/smoke-server.sh: each metadata route a real PNG of its size, unknown
 * params an empty 404) cover that. Every step is checked here: if the chunk cannot be found by its source in
 * Vite's manifest, is imported statically, exports anything but `ImageResponse`, or one of its `.wasm` files is
 * still referenced by another file of the bundle, the build fails rather than ship a Worker that might load what
 * was taken out.
 *
 * `stripAfterPrerender()` runs it from vite.config.ts in the `cloudflare` mode, by wrapping the static cache adapter:
 * vinext calls the adapter's `finalizePrerenderOutput` after the prerender in both `pnpm build:cloudflare` and
 * `pnpm deploy:cloudflare` (whose deploy step runs the prerender itself, after the Vite build has returned).
 */

import fs from 'node:fs';
import path from 'node:path';

/** The next/og runtime: its source path, as Vite's manifest records it. */
const OG_ENGINE_SOURCE = /(^|\/)@vercel\/og\/dist\/index\.edge\.js$/;

/** What stands in for the next/og chunk in the shipped Worker. */
export const OG_ENGINE_STUB = `/**
 * Prerender-only (scripts/bundler/worker-prerender-only.ts): next/og draws images while \`pnpm build:cloudflare\`
 * prerenders. The Worker serves every image from the static cache and never draws one.
 */
export class ImageResponse extends Response {
  constructor() {
    throw new Error('next/og is prerender-only in this Worker (scripts/bundler/worker-prerender-only.ts): an image was requested that the build did not prerender');
  }
}
`;

interface ManifestChunk {
  file: string;
  src?: string;
  imports?: string[];
  dynamicImports?: string[];
  isEntry?: boolean;
  isDynamicEntry?: boolean;
}

export interface StripReport {
  /** The chunk replaced by the stub, relative to the bundle directory. */
  stubbed: string;
  /** The `.wasm` files deleted, relative to the bundle directory. */
  removed: string[];
  /** gzip-free bytes taken out: the chunk's minus the stub's, plus every removed file's. */
  rawBytes: number;
}

function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

/** Every file under `dir`, relative and with `/` separators. */
function filesUnder(dir: string): string[] {
  return (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter((rel) => fs.statSync(path.join(dir, rel)).isFile())
    .map(toPosix);
}

/**
 * The names a minified ES module exports from its final `export{…}` clause (`export{a as B,c}` gives B and c), past
 * any trailing `//# sourceMappingURL=` comment.
 */
export function exportedNames(code: string): string[] | null {
  const lines = code.split('\n');
  while (lines.length > 0 && (lines[lines.length - 1].trim() === '' || /^\s*\/\/[#@] ?sourceMappingURL=/.test(lines[lines.length - 1]))) lines.pop();
  const m = /export\s*\{([^}]*)\}\s*;?$/.exec(lines.join('\n').trimEnd());
  if (!m) return null;
  return m[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.split(/\s+as\s+/).pop()!.trim());
}

/**
 * The relative `.wasm` modules a chunk names, however it loads them: `import x from"./media/y.wasm"`,
 * `import(\`./media/y.wasm\`)` (next/og loads resvg that way) or `new URL(\`./media/y.wasm\`, import.meta.url)`.
 */
export function wasmImports(code: string): string[] {
  return [...code.matchAll(/["'`](\.{1,2}\/[^"'`\s]+\.wasm)["'`]/g)].map((m) => m[1]);
}

/**
 * Puts the stub in place of the next/og chunk of the Worker bundle in `bundleDir` and removes its `.wasm` modules
 * from it and from `workerConfigPath` (the Build Output's worker.config.json, whose `manifest.modules` lists them).
 * Throws, changing nothing, when any precondition in this file's comment does not hold.
 */
export function stripPrerenderOnly(bundleDir: string, workerConfigPath: string): StripReport {
  const manifestPath = path.join(bundleDir, '.vite', 'manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error(`worker-prerender-only: no Vite manifest at ${manifestPath}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ManifestChunk>;

  const engines = Object.entries(manifest).filter(([key, c]) => OG_ENGINE_SOURCE.test(toPosix(c.src ?? key)) && c.file.endsWith('.js'));
  if (engines.length !== 1) {
    throw new Error(`worker-prerender-only: expected one @vercel/og index.edge.js chunk in ${manifestPath}, found ${engines.length}`);
  }
  const [engineKey, engine] = engines[0];
  const staticImporters = Object.entries(manifest).filter(([, c]) => c.imports?.includes(engineKey)).map(([, c]) => c.file);
  if (staticImporters.length > 0 || engine.isEntry || !engine.isDynamicEntry) {
    throw new Error(
      `worker-prerender-only: ${engine.file} must be imported only dynamically (it is ${engine.isEntry ? 'an entry' : `imported statically by ${staticImporters.join(', ') || 'nothing, and not a dynamic entry'}`})`,
    );
  }

  const enginePath = path.join(bundleDir, engine.file);
  const code = fs.readFileSync(enginePath, 'utf8');
  const exported = exportedNames(code);
  if (!exported || exported.length !== 1 || exported[0] !== 'ImageResponse') {
    throw new Error(`worker-prerender-only: ${engine.file} exports ${exported ? exported.join(', ') || 'nothing' : 'something this file cannot read'}, not ImageResponse alone`);
  }

  const engineDir = path.posix.dirname(engine.file);
  const wasm = [...new Set(wasmImports(code).map((rel) => path.posix.normalize(path.posix.join(engineDir, rel))))];
  if (wasm.length === 0) throw new Error(`worker-prerender-only: ${engine.file} imports no .wasm module; is it the next/og runtime?`);
  for (const rel of wasm) {
    if (!fs.existsSync(path.join(bundleDir, rel))) throw new Error(`worker-prerender-only: ${engine.file} imports ${rel}, which is not in the bundle`);
  }

  // A .wasm file another module of the bundle still names must stay; this one is the only importer it may have.
  const others = filesUnder(bundleDir).filter((rel) => rel.endsWith('.js') && rel !== engine.file);
  for (const rel of others) {
    const text = fs.readFileSync(path.join(bundleDir, rel), 'utf8');
    const named = wasm.filter((w) => text.includes(path.posix.basename(w)));
    if (named.length > 0) throw new Error(`worker-prerender-only: ${rel} also names ${named.join(', ')}`);
  }

  const workerConfig = JSON.parse(fs.readFileSync(workerConfigPath, 'utf8')) as { manifest?: { modules?: Record<string, unknown> } };
  const modules = workerConfig.manifest?.modules ?? {};
  const unlisted = wasm.filter((w) => !(w in modules));
  if (unlisted.length > 0) throw new Error(`worker-prerender-only: ${workerConfigPath} does not list ${unlisted.join(', ')}`);

  // Every check passed: change the bundle.
  let rawBytes = Buffer.byteLength(code) - Buffer.byteLength(OG_ENGINE_STUB);
  fs.writeFileSync(enginePath, OG_ENGINE_STUB);
  for (const rel of wasm) {
    rawBytes += fs.statSync(path.join(bundleDir, rel)).size;
    fs.rmSync(path.join(bundleDir, rel));
    delete modules[rel];
  }
  fs.writeFileSync(workerConfigPath, JSON.stringify(workerConfig));
  return { stubbed: engine.file, removed: wasm.sort(), rawBytes };
}

/**
 * What scripts/checks/assert-vinext-prerender.ts --cloudflare checks of a built Worker: the next/og chunk is the stub and no
 * `.wasm` module is left in the bundle or in worker.config.json. One line per problem; none when it holds.
 */
export function strippedProblems(bundleDir: string, workerConfigPath: string): string[] {
  const problems: string[] = [];
  const manifestPath = path.join(bundleDir, '.vite', 'manifest.json');
  if (!fs.existsSync(manifestPath)) return [`no Vite manifest at ${manifestPath}`];
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ManifestChunk>;
  const engines = Object.entries(manifest).filter(([key, c]) => OG_ENGINE_SOURCE.test(toPosix(c.src ?? key)) && c.file.endsWith('.js'));
  if (engines.length !== 1) problems.push(`expected one @vercel/og index.edge.js chunk in the Vite manifest, found ${engines.length}`);
  for (const [, c] of engines) {
    const p = path.join(bundleDir, c.file);
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== OG_ENGINE_STUB) problems.push(`${c.file} is not the prerender-only stub: the Worker ships next/og`);
  }
  for (const rel of filesUnder(bundleDir)) if (rel.endsWith('.wasm')) problems.push(`${rel} ships in the Worker`);
  if (!fs.existsSync(workerConfigPath)) return [...problems, `no worker.config.json at ${workerConfigPath}`];
  const workerConfig = JSON.parse(fs.readFileSync(workerConfigPath, 'utf8')) as { manifest?: { modules?: Record<string, unknown> } };
  for (const rel of Object.keys(workerConfig.manifest?.modules ?? {})) {
    if (!fs.existsSync(path.join(bundleDir, rel))) problems.push(`worker.config.json lists ${rel}, which is not in the bundle`);
  }
  return problems;
}

/** The vinext cache adapter step this file runs after (`staticAssetsAdapter().output.finalizePrerenderOutput`). */
type FinalizePrerenderOutput = (output: { root: string; clientOutDir: string }) => void | Promise<void>;

/** How many `image/png` Route Handler bodies the static cache index under `clientOutDir` lists (0 when there is none). */
export function cachedImageCount(clientOutDir: string): number {
  const indexPath = path.join(clientOutDir, '_vinext', 'static-cache', 'index.json');
  if (!fs.existsSync(indexPath)) return 0;
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as Record<string, { kind?: string; headers?: Record<string, string> }>;
  return Object.values(index).filter((e) => e.kind === 'route' && e.headers?.['content-type'] === 'image/png').length;
}

/**
 * Strips the Worker whose Static Assets directory is `clientOutDir`: the Build Output puts `bundle/` and
 * worker.config.json beside it. Refuses, changing nothing, when there is no such Worker or the static cache in
 * `clientOutDir` lists no image, which would mean the prerender has not run (or drew nothing) and the renderer is
 * still needed.
 */
export function stripWorkerAfterPrerender(clientOutDir: string, root = process.cwd()): StripReport {
  const { bundleDir, workerConfigPath } = workerBesideAssets(clientOutDir);
  const images = cachedImageCount(clientOutDir);
  if (images === 0) {
    throw new Error(`worker-prerender-only: the static cache in ${clientOutDir} lists no prerendered image, so next/og stays in the Worker`);
  }
  // vinext keeps building when one image's prerender fails or comes out dynamic; the Worker drew such an image on
  // request before, and would answer it 500 now. Workers Builds deploys without scripts/checks/assert-vinext-prerender.ts, so
  // the strip itself refuses.
  const failed = failedImagePrerenders(root);
  if (failed.length > 0) {
    throw new Error(`worker-prerender-only: ${failed.length} image(s) were not prerendered, so next/og stays in the Worker: ${failed.slice(0, 5).join('; ')}`);
  }
  return stripPrerenderOnly(bundleDir, workerConfigPath);
}

/** The Worker Build Output beside a Static Assets directory: its `bundle/` and worker.config.json. Throws if absent. */
function workerBesideAssets(clientOutDir: string): { bundleDir: string; workerConfigPath: string } {
  const workerDir = path.dirname(path.resolve(clientOutDir));
  const workerConfigPath = path.join(workerDir, 'worker.config.json');
  const bundleDir = path.join(workerDir, 'bundle');
  if (!fs.existsSync(workerConfigPath) || !fs.existsSync(bundleDir)) {
    throw new Error(`worker-prerender-only: no Worker Build Output (bundle/ and worker.config.json) beside ${clientOutDir}`);
  }
  return { bundleDir, workerConfigPath };
}

/** Whether the bundle's next/og chunk is already the stub: a Worker this file has stripped. */
export function isStripped(bundleDir: string): boolean {
  const manifestPath = path.join(bundleDir, '.vite', 'manifest.json');
  if (!fs.existsSync(manifestPath)) return false;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ManifestChunk>;
  return Object.entries(manifest).some(([key, c]) => {
    if (!OG_ENGINE_SOURCE.test(toPosix(c.src ?? key))) return false;
    const p = path.join(bundleDir, c.file);
    return fs.existsSync(p) && fs.readFileSync(p, 'utf8') === OG_ENGINE_STUB;
  });
}

/**
 * The prerender's records (dist/server/vinext-prerender.json under `root`) of an image route that did not render, one
 * line each. A route the build skips for want of params (`empty-static-params`) has nothing to draw and is not one.
 */
export function failedImagePrerenders(root: string): string[] {
  const recordPath = path.join(root, 'dist', 'server', 'vinext-prerender.json');
  if (!fs.existsSync(recordPath)) return [`no prerender record at ${recordPath}`];
  const { routes } = JSON.parse(fs.readFileSync(recordPath, 'utf8')) as {
    routes: Array<{ route: string; path?: string; status: string; reason?: string }>;
  };
  const images = new Set(imageRoutes(path.join(root, 'app')).map((i) => i.route));
  return routes
    .filter((r) => images.has(r.route) && r.status !== 'rendered' && r.reason !== 'empty-static-params')
    .map((r) => `${r.path ?? r.route} (${r.status}${r.reason ? `: ${r.reason}` : ''})`);
}

/**
 * Wraps a vinext cache adapter (vite.config.ts: `staticAssetsAdapter()`) so the Worker is stripped right after the
 * adapter packages the prerender into the static cache. vinext calls `output.finalizePrerenderOutput` once the
 * prerender has run, in `pnpm build:cloudflare` (vinext's build lifecycle) and in `pnpm deploy:cloudflare` alike
 * (@vinext/cloudflare's deploy defers the prerender to after the build and calls it there), so this is the one point
 * both reach with every image drawn. Everything else about the adapter is passed through as is.
 */
export function stripAfterPrerender<A extends { output: { finalizePrerenderOutput: FinalizePrerenderOutput } }>(
  adapter: A,
): A & { output: { finalizePrerenderOutput: FinalizePrerenderOutput } } {
  const finalize = adapter.output.finalizePrerenderOutput;
  return {
    ...adapter,
    output: {
      ...adapter.output,
      async finalizePrerenderOutput(output: { root: string; clientOutDir: string }) {
        // A Worker stripped already (`vinext-cloudflare deploy --skip-build` after a build: deploy.js prerenders again,
        // against the stub) drew no image this time; packaging that prerender would replace the static cache with one
        // that has none. Stop before the adapter touches it.
        const { bundleDir } = workerBesideAssets(output.clientOutDir);
        if (isStripped(bundleDir)) {
          throw new Error(
            'worker-prerender-only: this Worker was already stripped of next/og by an earlier build, so this prerender could draw no image; build again (`pnpm deploy:cloudflare` without --skip-build)',
          );
        }
        await finalize.call(adapter.output, output);
        const report = stripWorkerAfterPrerender(output.clientOutDir, output.root);
        console.log(
          `  Prerender-only: stubbed ${report.stubbed}, removed ${report.removed.length} .wasm modules (${(report.rawBytes / 1024).toFixed(0)} KB raw)`,
        );
      },
    },
  };
}

/** An image the app draws with next/og: its route as vinext's prerender records it, and the page route it belongs to. */
export interface ImageRoute {
  /** The source file, relative to the app directory. */
  file: string;
  /** vinext's route pattern in dist/server/vinext-prerender.json (`/teams/[slug]/opengraph-image`, `/icon-192`). */
  route: string;
  /** The page route it hangs off (`/teams/:slug`), which a build may skip outright (SKIPPED_ROUTES). */
  page: string;
}

const IMAGE_METADATA = /^(opengraph-image|twitter-image|icon|apple-icon)\.(tsx|ts|jsx|js)$/;
const ROUTE_HANDLER = /^route\.(tsx|ts|jsx|js)$/;
/** A Route Handler that draws an image: it imports next/og, or the components that wrap it (src/site/metadata). */
const DRAWS_IMAGE = /from\s*['"](next\/og|[^'"]*site\/metadata\/[^'"]*)['"]/;

/**
 * Every image the app under `appDir` draws: its image metadata files (opengraph-image, twitter-image, icon,
 * apple-icon, in code) and the Route Handlers that draw one. Route groups and parallel-route slots are not URL
 * segments; vinext records a metadata route with its params in brackets and a Route Handler with `:param`.
 */
export function imageRoutes(appDir: string): ImageRoute[] {
  const out: ImageRoute[] = [];
  for (const rel of filesUnder(appDir).sort()) {
    const base = path.posix.basename(rel);
    const segments = path.posix.dirname(rel).split('/').filter((s) => s !== '.' && !/^\(.*\)$/.test(s) && !s.startsWith('@'));
    // vinext's pattern for a segment: `[id]` is `:id`, `[...slug]` `:slug+`, `[[...slug]]` `:slug*`.
    const page = '/' + segments.map((s) => s.replace(/^\[\[\.\.\.(.+)\]\]$/, ':$1*').replace(/^\[\.\.\.(.+)\]$/, ':$1+').replace(/^\[([^.[\]]+)\]$/, ':$1')).join('/');
    if (IMAGE_METADATA.test(base)) {
      out.push({ file: rel, route: '/' + [...segments, base.replace(/\.[^.]+$/, '')].join('/'), page });
    } else if (ROUTE_HANDLER.test(base) && DRAWS_IMAGE.test(fs.readFileSync(path.join(appDir, rel), 'utf8'))) {
      out.push({ file: rel, route: page, page });
    }
  }
  return out;
}

/**
 * The Worker cannot draw an image (the stub throws), so every image route must have been drawn by the prerender: at
 * least one rendered record of it in dist/server/vinext-prerender.json, unless the build skips the page it belongs to
 * (a page with no params or a 404 there, `skipped`). One line per image route that has none.
 */
export function unrenderedImageProblems(
  images: readonly ImageRoute[],
  records: ReadonlyArray<{ route: string; status: string }>,
  skipped: readonly string[],
): string[] {
  const rendered = new Set(records.filter((r) => r.status === 'rendered').map((r) => r.route));
  return images
    .filter((img) => !rendered.has(img.route) && !skipped.includes(img.page))
    .map((img) => `${img.route} (app/${img.file}) has no prerendered image, and the Worker cannot draw one`);
}
