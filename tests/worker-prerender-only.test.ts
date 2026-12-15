/**
 * scripts/lib/worker-prerender-only.ts on a Worker bundle built in memory: next/og's chunk becomes the stub and its
 * `.wasm` modules leave the bundle and worker.config.json, and every precondition that does not hold stops it before
 * anything is changed.
 */
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { OG_ENGINE_STUB, exportedNames, strippedProblems, stripPrerenderOnly, wasmImports } from '../scripts/lib/worker-prerender-only';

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
  return { bundle, config };
}

describe('worker-prerender-only', () => {
  it('reads a chunk’s exports and every way it names a .wasm module', () => {
    expect(exportedNames(ENGINE)).toEqual(['ImageResponse']);
    expect(exportedNames('let a;export{a as b,c};')).toEqual(['b', 'c']);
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
});
