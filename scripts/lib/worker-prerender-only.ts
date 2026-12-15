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
 * (scripts/assert-vinext-prerender.ts --cloudflare: every staged `.route` is listed in the static cache and present)
 * and the smoke's image checks (scripts/smoke-server.sh: each metadata route a real PNG of its size, unknown
 * params an empty 404) cover that. Every step is checked here: if the chunk cannot be found by its source in
 * Vite's manifest, is imported statically, exports anything but `ImageResponse`, or one of its `.wasm` files is
 * still referenced by another file of the bundle, the build fails rather than ship a Worker that might load what
 * was taken out.
 *
 * `prerenderOnlyPlugin()` runs it from vite.config.ts in the `cloudflare` mode. vinext prerenders in the `buildApp`
 * hook of its `vinext:build-lifecycle-finalize` plugin, which it moves to the end of the plugin list, so this plugin
 * wraps that hook and runs once the hook has finished. It fails the build if that plugin or hook is not there.
 */

import fs from 'node:fs';
import path from 'node:path';

import type { Plugin, ResolvedConfig } from 'vite';

/** The next/og runtime: its source path, as Vite's manifest records it. */
const OG_ENGINE_SOURCE = /(^|\/)@vercel\/og\/dist\/index\.edge\.js$/;

/** What stands in for the next/og chunk in the shipped Worker. */
export const OG_ENGINE_STUB = `/**
 * Prerender-only (scripts/lib/worker-prerender-only.ts): next/og draws images while \`pnpm build:cloudflare\`
 * prerenders. The Worker serves every image from the static cache and never draws one.
 */
export class ImageResponse extends Response {
  constructor() {
    throw new Error('next/og is prerender-only in this Worker (scripts/lib/worker-prerender-only.ts): an image was requested that the build did not prerender');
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

/** The names a minified ES module exports from its final `export{…}` clause (`export{a as B,c}` gives B and c). */
export function exportedNames(code: string): string[] | null {
  const m = /export\s*\{([^}]*)\}\s*;?\s*$/.exec(code.trimEnd());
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
 * What scripts/assert-vinext-prerender.ts --cloudflare checks of a built Worker: the next/og chunk is the stub and no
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
  const workerConfig = JSON.parse(fs.readFileSync(workerConfigPath, 'utf8')) as { manifest?: { modules?: Record<string, unknown> } };
  for (const rel of Object.keys(workerConfig.manifest?.modules ?? {})) {
    if (!fs.existsSync(path.join(bundleDir, rel))) problems.push(`worker.config.json lists ${rel}, which is not in the bundle`);
  }
  return problems;
}

/** The Worker's bundle directory and the worker.config.json beside it, from the Worker environment's outDir. */
function workerOutput(config: ResolvedConfig): { bundleDir: string; workerConfigPath: string } {
  const rsc = config.environments.rsc;
  if (!rsc) throw new Error('worker-prerender-only: the build has no `rsc` environment (the Worker)');
  const bundleDir = path.resolve(config.root, rsc.build.outDir);
  return { bundleDir, workerConfigPath: path.join(path.dirname(bundleDir), 'worker.config.json') };
}

/**
 * The Vite plugin: wraps vinext's finalize `buildApp` hook (which prerenders and packages the static cache) so the
 * Worker is stripped right after it. For the `cloudflare` mode only (vite.config.ts).
 */
export function prerenderOnlyPlugin(): Plugin {
  let resolved: ResolvedConfig | null = null;
  return {
    name: 'scvalfh:worker-prerender-only',
    apply: 'build',
    configResolved(config) {
      resolved = config;
      const finalize = config.plugins.find((p) => p.name === 'vinext:build-lifecycle-finalize');
      const hook = finalize?.buildApp;
      if (!finalize || !hook || typeof hook !== 'object' || typeof hook.handler !== 'function') {
        throw new Error('worker-prerender-only: vinext:build-lifecycle-finalize has no buildApp { handler } to run after (has vinext changed?)');
      }
      const prerender = hook.handler;
      (finalize as { buildApp: typeof hook }).buildApp = {
        ...hook,
        async handler(this: unknown, ...args: Parameters<typeof prerender>) {
          await prerender.apply(this as never, args);
          const { bundleDir, workerConfigPath } = workerOutput(resolved!);
          if (!fs.existsSync(workerConfigPath)) throw new Error(`worker-prerender-only: no Worker at ${workerConfigPath} after the prerender`);
          const report = stripPrerenderOnly(bundleDir, workerConfigPath);
          console.log(
            `  Prerender-only: stubbed ${report.stubbed}, removed ${report.removed.length} .wasm modules (${(report.rawBytes / 1024).toFixed(0)} KB raw)`,
          );
        },
      };
    },
  };
}
