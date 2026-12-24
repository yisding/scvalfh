/**
 * scripts/bundler/worker-prerender-only.ts on a Worker bundle built in memory: next/og's chunk becomes the stub and its
 * `.wasm` modules leave the bundle and worker.config.json, and every precondition that does not hold stops it before
 * anything is changed.
 */
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  OG_ENGINE_STUB,
  exportedNames,
  stripAfterPrerender,
  strippedProblems,
  stripPrerenderOnly,
  wasmImports,
} from '../../scripts/bundler/worker-prerender-only';
import { imageRoutes, unrenderedImageProblems } from '../../scripts/bundler/image-routes';

const OG_SRC = 'node_modules/.pnpm/@vercel+og@1.0.3/node_modules/@vercel/og/dist/index.edge.js';
const ENGINE = [
  'import"./rolldown-runtime-a.js";import e from"./media/hb.x1.wasm";import t from"./media/yoga.y2.wasm";',
  'var lv=import(`./media/resvg.z3.wasm`).then(function(e){return e.default});',
  'var u=new URL(`./media/resvg.z3.wasm`, import.meta.url);',
  'var Ov=class extends Response{};export{Ov as ImageResponse};',
].join('');

let dirs: string[] = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

/** A Worker Build Output in a temp folder: the bundle and its worker.config.json. */
function fixture(opts: { engine?: string; staticImporter?: boolean; otherNamesWasm?: boolean } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'worker-'));
  dirs.push(root);
  const bundle = path.join(root, 'bundle');
  const media = path.join(bundle, '_next', 'static', 'media');
  mkdirSync(media, { recursive: true });
  mkdirSync(path.join(bundle, '.vite'));
  for (const f of ['hb.x1.wasm', 'yoga.y2.wasm', 'resvg.z3.wasm']) writeFileSync(path.join(media, f), Buffer.alloc(1000));
  writeFileSync(path.join(bundle, '_next', 'static', 'index.edge-AAAA.js'), opts.engine ?? ENGINE);
  writeFileSync(
    path.join(bundle, '_next', 'static', 'monogram-image-BBBB.js'),
    opts.otherNamesWasm ? 'import("./media/yoga.y2.wasm");' : 'export async function f(){return import(`./index.edge-AAAA.js`)}',
  );
  writeFileSync(path.join(bundle, 'index.js'), 'export{}');
  writeFileSync(
    path.join(bundle, '.vite', 'manifest.json'),
    JSON.stringify({
      [OG_SRC]: { file: '_next/static/index.edge-AAAA.js', src: OG_SRC, isDynamicEntry: true, imports: ['_rolldown-runtime-a.js'] },
      '_monogram-image-BBBB.js': {
        file: '_next/static/monogram-image-BBBB.js',
        ...(opts.staticImporter ? { imports: [OG_SRC] } : { dynamicImports: [OG_SRC] }),
      },
    }),
  );
  const config = path.join(root, 'worker.config.json');
  const modules = Object.fromEntries(['hb.x1.wasm', 'yoga.y2.wasm', 'resvg.z3.wasm'].map((f) => [`_next/static/media/${f}`, { type: 'wasm' }]));
  writeFileSync(config, JSON.stringify({ name: 'w', manifest: { type: 'partial', mainModule: 'index.js', modules } }));
  return { root, bundle, config };
}

/** The Worker's Static Assets directory beside the fixture's bundle, with a static cache index holding `entries`. */
function assets(root: string, entries: Record<string, unknown>): string {
  const dir = path.join(root, 'assets');
  mkdirSync(path.join(dir, '_vinext', 'static-cache'), { recursive: true });
  writeFileSync(path.join(dir, '_vinext', 'static-cache', 'index.json'), JSON.stringify(entries));
  return dir;
}
const IMAGE = { kind: 'route', headers: { 'content-type': 'image/png' } };

/** The app the fixture's prerender drew (one icon) and that prerender's record of it, under `root`. */
function prerendered(root: string, icon: { status: string; reason?: string } = { status: 'rendered' }): void {
  mkdirSync(path.join(root, 'app'), { recursive: true });
  writeFileSync(path.join(root, 'app', 'icon.tsx'), 'export default function Icon() {}');
  mkdirSync(path.join(root, 'dist', 'server'), { recursive: true });
  writeFileSync(
    path.join(root, 'dist', 'server', 'vinext-prerender.json'),
    JSON.stringify({ routes: [{ route: '/icon', ...icon }, { route: '/playoffs/[league]/opengraph-image', status: 'skipped', reason: 'empty-static-params' }] }),
  );
}

describe('worker-prerender-only', () => {
  it('reads a chunk’s exports and every way it names a .wasm module', () => {
    expect(exportedNames(ENGINE)).toEqual(['ImageResponse']);
    expect(exportedNames('let a;export{a as b,c};')).toEqual(['b', 'c']);
    expect(exportedNames('let a;export{a as ImageResponse};\n//# sourceMappingURL=index.edge-AAAA.js.map\n')).toEqual(['ImageResponse']);
    expect(wasmImports(ENGINE)).toEqual(['./media/hb.x1.wasm', './media/yoga.y2.wasm', './media/resvg.z3.wasm', './media/resvg.z3.wasm']);
  });

  it('stubs next/og and takes its WebAssembly out of the bundle and worker.config.json', () => {
    const { bundle, config } = fixture();
    expect(strippedProblems(bundle, config)).not.toEqual([]);
    const report = stripPrerenderOnly(bundle, config);
    expect(report.stubbed).toBe('_next/static/index.edge-AAAA.js');
    expect(report.removed).toEqual(['_next/static/media/hb.x1.wasm', '_next/static/media/resvg.z3.wasm', '_next/static/media/yoga.y2.wasm']);
    expect(readFileSync(path.join(bundle, report.stubbed), 'utf8')).toBe(OG_ENGINE_STUB);
    for (const rel of report.removed) expect(existsSync(path.join(bundle, rel))).toBe(false);
    const written = JSON.parse(readFileSync(config, 'utf8'));
    expect(written.manifest).toEqual({ type: 'partial', mainModule: 'index.js', modules: {} });
    expect(written.name).toBe('w');
    expect(strippedProblems(bundle, config)).toEqual([]);
  });

  it('the stub exports the one name next/og did and throws only when an image is built', async () => {
    const mod = await import(`data:text/javascript,${encodeURIComponent(OG_ENGINE_STUB)}`);
    expect(Object.keys(mod)).toEqual(['ImageResponse']);
    expect(() => new mod.ImageResponse(null)).toThrow(/prerender-only/);
  });

  const refused: Array<[string, Parameters<typeof fixture>[0], RegExp]> = [
    ['a static import of next/og', { staticImporter: true }, /imported only dynamically/],
    ['a second export', { engine: ENGINE.replace('{Ov as ImageResponse}', '{Ov as ImageResponse,lv as x}') }, /not ImageResponse alone/],
    ['another module naming its .wasm', { otherNamesWasm: true }, /also names _next\/static\/media\/yoga\.y2\.wasm/],
    ['no .wasm', { engine: 'var Ov=class extends Response{};export{Ov as ImageResponse};' }, /imports no \.wasm/],
  ];
  for (const [what, opts, error] of refused) {
    it(`refuses, changing nothing, on ${what}`, () => {
      const { bundle, config } = fixture(opts);
      const before = readFileSync(path.join(bundle, '_next/static/index.edge-AAAA.js'), 'utf8');
      const configBefore = readFileSync(config, 'utf8');
      expect(() => stripPrerenderOnly(bundle, config)).toThrow(error);
      expect(readFileSync(path.join(bundle, '_next/static/index.edge-AAAA.js'), 'utf8')).toBe(before);
      expect(readFileSync(config, 'utf8')).toBe(configBefore);
      for (const f of ['hb.x1.wasm', 'yoga.y2.wasm', 'resvg.z3.wasm']) expect(existsSync(path.join(bundle, '_next/static/media', f))).toBe(true);
    });
  }

  it('runs after the cache adapter has packaged the prerender, and passes the rest of the adapter through', async () => {
    const { root, bundle, config } = fixture();
    prerendered(root);
    const order: string[] = [];
    const adapter = {
      adapter: '/runtime.js',
      options: { binding: 'ASSETS' },
      capabilities: { warmup: 'data-cache' },
      output: {
        finalizePrerenderOutput({ clientOutDir }: { root: string; clientOutDir: string }) {
          order.push('package');
          assets(path.dirname(clientOutDir), { a: IMAGE, b: { kind: 'html' } });
        },
      },
    };
    const wrapped = stripAfterPrerender(adapter);
    expect({ ...wrapped, output: undefined }).toEqual({ ...adapter, output: undefined });
    await wrapped.output.finalizePrerenderOutput({ root, clientOutDir: path.join(root, 'assets') });
    order.push('after');
    expect(order).toEqual(['package', 'after']);
    expect(strippedProblems(bundle, config)).toEqual([]);
  });

  it('refuses, changing nothing, where the static cache holds no image or there is no Worker beside it', async () => {
    const { root, bundle, config } = fixture();
    prerendered(root);
    const noImage = stripAfterPrerender({ output: { finalizePrerenderOutput: () => void assets(root, { b: { kind: 'html' } }) } });
    await expect(noImage.output.finalizePrerenderOutput({ root, clientOutDir: path.join(root, 'assets') })).rejects.toThrow(/lists no prerendered image/);
    expect(strippedProblems(bundle, config)).not.toEqual([]);
    const elsewhere = mkdtempSync(path.join(tmpdir(), 'assets-'));
    dirs.push(elsewhere);
    const noWorker = stripAfterPrerender({ output: { finalizePrerenderOutput: () => void assets(elsewhere, { a: IMAGE }) } });
    await expect(noWorker.output.finalizePrerenderOutput({ root, clientOutDir: path.join(elsewhere, 'assets') })).rejects.toThrow(/no Worker Build Output/);
  });

  it('refuses, changing nothing, where the prerender failed an image', async () => {
    const { root, bundle, config } = fixture();
    prerendered(root, { status: 'skipped', reason: 'dynamic' });
    const wrapped = stripAfterPrerender({ output: { finalizePrerenderOutput: () => void assets(root, { a: IMAGE }) } });
    await expect(wrapped.output.finalizePrerenderOutput({ root, clientOutDir: path.join(root, 'assets') })).rejects.toThrow(
      /1 image\(s\) were not prerendered.*\/icon \(skipped: dynamic\)/,
    );
    expect(strippedProblems(bundle, config)).not.toEqual([]);
  });

  it('refuses a Worker stripped already, before the adapter rewrites the static cache (deploy --skip-build)', async () => {
    const { root, bundle, config } = fixture();
    prerendered(root);
    stripPrerenderOnly(bundle, config);
    let packaged = false;
    const wrapped = stripAfterPrerender({ output: { finalizePrerenderOutput: () => void (packaged = true) } });
    await expect(wrapped.output.finalizePrerenderOutput({ root, clientOutDir: path.join(root, 'assets') })).rejects.toThrow(/already stripped/);
    expect(packaged).toBe(false);
  });

  it('reports a missing worker.config.json', () => {
    const { bundle, config } = fixture();
    stripPrerenderOnly(bundle, config);
    rmSync(config);
    expect(strippedProblems(bundle, config)).toEqual([`no worker.config.json at ${config}`]);
  });
});

describe('every image the app draws is prerendered', () => {
  it('finds the image metadata files and the Route Handlers that draw one, as vinext records their routes', () => {
    const app = mkdtempSync(path.join(tmpdir(), 'app-'));
    dirs.push(app);
    const write = (rel: string, text = 'export default function I() {}') => {
      mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
      writeFileSync(path.join(app, rel), text);
    };
    write('icon.tsx');
    write('opengraph-image.tsx');
    write('(site)/teams/[slug]/opengraph-image.tsx');
    write('icon-192/route.tsx', "import { monogramImage } from '../../src/site/metadata/monogram-image';");
    write('og/[id]/route.ts', "import { ImageResponse } from 'next/og';");
    write('cards/[...path]/route.ts', "import { ImageResponse } from 'next/og';");
    write('api/route.ts', "export function GET() { return Response.json({}); }");
    write('teams/[slug]/page.tsx');
    expect(imageRoutes(app).map(({ route, page }) => [route, page])).toEqual([
      ['/teams/[slug]/opengraph-image', '/teams/:slug'],
      ['/cards/:path+', '/cards/:path+'],
      ['/icon-192', '/icon-192'],
      ['/icon', '/'],
      ['/og/:id', '/og/:id'],
      ['/opengraph-image', '/'],
    ]);
  });

  it('fails an image route with no rendered record, unless the build skips its page', () => {
    const images = [
      { file: 'icon.tsx', route: '/icon', page: '/' },
      { file: 'game/[id]/opengraph-image.tsx', route: '/game/[id]/opengraph-image', page: '/game/:id' },
      { file: 'playoffs/[league]/opengraph-image.tsx', route: '/playoffs/[league]/opengraph-image', page: '/playoffs/:league' },
    ];
    const records = [
      { route: '/icon', status: 'rendered' },
      { route: '/game/[id]/opengraph-image', status: 'skipped' },
    ];
    expect(unrenderedImageProblems(images, records, ['/playoffs/:league'])).toEqual([
      '/game/[id]/opengraph-image (app/game/[id]/opengraph-image.tsx) has no prerendered image, and the Worker cannot draw one',
    ]);
  });

  it('holds every image of this app', () => {
    const routes = imageRoutes('app').map((i) => i.route);
    expect(routes).toEqual(expect.arrayContaining(['/icon', '/apple-icon', '/icon-192', '/icon-512', '/opengraph-image', '/teams/[slug]/opengraph-image']));
  });
});
