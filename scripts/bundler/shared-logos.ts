/**
 * The logos a Cloudflare site does not ship (docs/deployment.md, "The logos"). `scvalfh-logos`, one Worker for all five
 * sites, answers `/mascots/*` and `/club-logos/*` on each site's own origin, and the 3,552 files would otherwise count
 * against every site's 20,000. The Node targets, and `pnpm dev`, serve them from public/ as before.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/** public/'s folders of logos: the schools' (src/catalog/schools/mascots.ts) and the clubs' (src/domain/clubs/club-logos.ts). */
export const LOGO_FOLDERS = ['mascots', 'club-logos'] as const;

interface PrerenderOutput {
  root: string;
  clientOutDir: string;
}

/** Wraps a vinext cache adapter (vite.config.ts) so the logos Vite copied out of public/ leave the Static Assets again. */
export function withoutLogos<A extends { output: { finalizePrerenderOutput: (output: PrerenderOutput) => void | Promise<void> } }>(adapter: A): A {
  const finalize = adapter.output.finalizePrerenderOutput;
  return {
    ...adapter,
    output: {
      ...adapter.output,
      async finalizePrerenderOutput(output: PrerenderOutput) {
        await finalize.call(adapter.output, output);
        for (const folder of LOGO_FOLDERS) fs.rmSync(path.join(output.clientOutDir, folder), { recursive: true, force: true });
      },
    },
  };
}

/** The logo in public/ that an address names, or null. */
export function logoAt(root: string, url: string): string | null {
  const [, name] = /^\/((?:mascots|club-logos)\/[a-z0-9-]+\.webp)(?:\?|$)/.exec(url) ?? [];
  const file = name && path.join(root, 'public', name);
  return file && fs.existsSync(file) ? file : null;
}

/** Answers for the logos' Worker in `pnpm preview:cloudflare`, which runs the site's alone. Goes before `cloudflare()`. */
export function logosInPreview(root: string): Plugin {
  return {
    name: 'scvalfh:logos-in-preview',
    configurePreviewServer({ middlewares }) {
      middlewares.use((req, res, next) => {
        const file = logoAt(root, req.url ?? '');
        if (!file) return next();
        res.setHeader('Content-Type', 'image/webp');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}
