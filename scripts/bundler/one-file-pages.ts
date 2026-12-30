/**
 * One file a page in a Cloudflare site's upload (docs/deployment.md, "The file limit"). A page is prerendered twice, as
 * HTML and as the data for moving to it inside the site, and vinext packs each as a file. Cloudflare counts files, 20,000
 * a site, so here a page's data goes after its HTML in one `.page`, and the page's line in the index says where it starts.
 * one-file-pages-worker.ts takes the two apart again.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appIsrCacheKey } from 'vinext/internal/server/isr-cache';
import { normalizePregeneratedPathname } from 'vinext/internal/server/pregenerated-concrete-paths';
import { readPrerenderManifest } from 'vinext/internal/server/prerender-manifest';
import { assetId, type PageEntry, type StockEntry } from './one-file-pages-worker';

interface PrerenderOutput {
  root: string;
  clientOutDir: string;
}

/**
 * Puts together each page of the static cache vinext has packed in `clientOutDir`, and returns how many. Throws when
 * there is none, or a page has one half only: this vinext names or packs them another way, and the site would answer
 * from neither.
 */
export async function packPages({ root, clientOutDir }: PrerenderOutput): Promise<number> {
  const dir = path.join(clientOutDir, '_vinext', 'static-cache');
  const indexPath = path.join(dir, 'index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as Record<string, StockEntry | PageEntry>;
  const manifest = readPrerenderManifest(path.join(root, 'dist', 'server', 'vinext-prerender.json'));
  let packed = 0;
  for (const route of manifest?.routes ?? []) {
    if (route.router !== 'app' || route.status !== 'rendered') continue;
    const pathname = normalizePregeneratedPathname(route.path ?? route.route);
    const [html, data] = await Promise.all((['html', 'rsc'] as const).map((kind) => assetId(appIsrCacheKey(pathname, kind, manifest!.buildId))));
    const [page, rest] = [index[html!], index[data!]];
    if (!page && !rest) continue;
    // The one page with no data: nothing links to a 404.
    if (page && !rest && pathname === '/404') continue;
    if (!page || !rest) throw new Error(`one-file-pages: ${pathname} has ${page ? 'no data' : 'no HTML'} in the static cache`);
    const [first, second] = [path.join(dir, `${html}.html`), path.join(dir, `${data}.rsc`)];
    index[html!] = { ...page, dataAt: fs.statSync(first).size, ...(rest.headers ? { dataHeaders: rest.headers } : {}) };
    delete index[data!];
    fs.appendFileSync(first, fs.readFileSync(second));
    fs.renameSync(first, path.join(dir, `${html}.page`));
    fs.rmSync(second);
    packed += 1;
  }
  if (packed === 0) throw new Error(`one-file-pages: no page in the static cache of ${clientOutDir}`);
  fs.writeFileSync(indexPath, JSON.stringify(index));
  return packed;
}

/** Wraps `staticAssetsAdapter()` (vite.config.ts) so its output has one file a page, and the Worker reads it so. */
export function withOneFilePages<A extends { adapter: string; output: { finalizePrerenderOutput: (output: PrerenderOutput) => void | Promise<void> } }>(adapter: A): A {
  const finalize = adapter.output.finalizePrerenderOutput;
  return {
    ...adapter,
    adapter: fileURLToPath(new URL('./one-file-pages-worker.ts', import.meta.url)),
    output: {
      ...adapter.output,
      async finalizePrerenderOutput(output: PrerenderOutput) {
        await finalize.call(adapter.output, output);
        console.log(`  One file a page: ${await packPages(output)} pages`);
      },
    },
  };
}
