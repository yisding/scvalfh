/**
 * Routes a Cloudflare site answers with a plain file (docs/deployment.md, "Cloudflare Workers"). A page's address reaches
 * the Worker, which looks the body up among the packed ones, and every such request counts against the free plan's
 * 100,000 a day. A file at an address of its own is served without the Worker, and is not counted.
 *
 * Only for a route asked for often that needs none of the Worker's headers: Cloudflare gives a file its own ETag, the
 * content type of its extension and `public, max-age=0, must-revalidate`.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Each a Route Handler with `force-static`, at an address with the extension of what it answers. */
export const PLAIN_FILES = ['/tournaments/stamps.json', '/updated.json'] as const;

interface PrerenderOutput {
  root: string;
  clientOutDir: string;
}

/** Copies each route's prerendered body to its own address in the Static Assets directory. Throws when one has none. */
export function writePlainFiles({ root, clientOutDir }: PrerenderOutput): void {
  for (const route of PLAIN_FILES) {
    const body = path.join(root, 'dist', 'server', 'prerendered-routes', `${route}.route`);
    if (!fs.existsSync(body)) throw new Error(`plain-files: the build did not prerender ${route} (no ${body})`);
    const file = path.join(clientOutDir, route);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(body, file);
  }
}

/** Wraps a vinext cache adapter (vite.config.ts) so the files are written once it has packed the prerender. */
export function withPlainFiles<A extends { output: { finalizePrerenderOutput: (output: PrerenderOutput) => void | Promise<void> } }>(adapter: A): A {
  const finalize = adapter.output.finalizePrerenderOutput;
  return {
    ...adapter,
    output: {
      ...adapter.output,
      async finalizePrerenderOutput(output: PrerenderOutput) {
        await finalize.call(adapter.output, output);
        writePlainFiles(output);
      },
    },
  };
}
