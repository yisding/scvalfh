/**
 * First-load JS of a vinext page, the counterpart of `firstLoadUncompressedJsBytes` in Next's
 * .next/diagnostics/route-bundle-stats.json (scripts/checks/assert-budgets.ts `--vinext`): the uncompressed bytes of every
 * script the prerendered page loads before it is interactive. That is each `/_next/static/….js` the page names in a
 * `<script src>` or a `<link rel="modulepreload">`, and every chunk those import statically (`import "./x.js"`,
 * `from "./x.js"`), each counted once. A dynamic `import("./x.js")` is loaded on demand, so it is not followed, as
 * Next does not count one either.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * The Node target's client output (`pnpm build:vinext`), then the Worker's Static Assets (`pnpm build:cloudflare`). Both
 * builds empty `dist/` first and the Worker build moves its client output out of it, so `dist/client` exists only when
 * the last build was the Node target's, the build that wrote the prerendered pages; `.cloudflare/output` is then a
 * leftover of an earlier Worker build, whose chunk names may differ, and is read only when `dist/client` is absent.
 */
const CANDIDATES = ['dist/client', '.cloudflare/output/v0/workers/default/assets'];

/** The directory the page's `/_next/static/…` URLs are served from, or null when no build has one. */
export function clientAssetsDir(): string | null {
  return CANDIDATES.find((dir) => existsSync(path.join(dir, '_next/static'))) ?? null;
}

/** The `/_next/static/….js` URLs a page loads first, in the order it names them. */
export function pageScripts(html: string): string[] {
  const urls = new Set<string>();
  // Tag and attribute names in any case, as HTML reads them.
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    if (/^<link/i.test(tag) && !/\brel="modulepreload"/i.test(tag)) continue;
    const url = /\b(?:src|href)="(\/_next\/static\/[^"?#]+\.js)"/i.exec(tag)?.[1];
    if (url) urls.add(url);
  }
  return [...urls];
}

/** The static imports of a chunk, as URLs: `import "./x.js"`, `import{a}from"./x.js"`, never `import("./x.js")`. */
export function staticImports(url: string, code: string): string[] {
  return [...code.matchAll(/\b(?:import|from)\s*["'](\.{1,2}\/[^"']+\.js)["']/g)].map(([, rel]) => path.posix.join(path.posix.dirname(url), rel));
}

/** Measures pages against one client output, reading each chunk once however many pages load it. */
export function firstLoadMeter(assets: string): { bytes: (html: string) => number; missing: Set<string> } {
  const chunks = new Map<string, { size: number; imports: string[] } | null>();
  const missing = new Set<string>();
  const chunk = (url: string) => {
    if (!chunks.has(url)) {
      const p = path.join(assets, url);
      chunks.set(url, existsSync(p) ? { size: statSync(p).size, imports: staticImports(url, readFileSync(p, 'utf8')) } : null);
    }
    return chunks.get(url)!;
  };
  return {
    missing,
    bytes(html: string): number {
      const seen = new Set<string>();
      const queue = pageScripts(html);
      let total = 0;
      while (queue.length) {
        const url = queue.pop()!;
        if (seen.has(url)) continue;
        seen.add(url);
        const c = chunk(url);
        if (!c) {
          missing.add(url);
          continue;
        }
        total += c.size;
        queue.push(...c.imports);
      }
      return total;
    },
  };
}

/** One route of dist/server/vinext-prerender.json (scripts/checks/assert-vinext-prerender.ts reads the same file). */
export interface PrerenderedRoute {
  /** The route pattern, params as `:name` (`/teams/:slug`). */
  route: string;
  /** The concrete URL when it differs from the pattern. */
  path?: string;
  status: string;
}

/**
 * A route as Next's stats name it (`/teams/[slug]`) to the pages vinext prerendered for it (`teams/<slug>.html`), read
 * from the prerender's own record of which route made each page, so a static page beside a dynamic one
 * (`/tournaments/[series]/[edition]/schedule` beside `…/[edition]/[division]`) is never counted as the dynamic route's.
 */
export function routePages(route: string, routes: readonly PrerenderedRoute[]): string[] {
  const pattern = route.replace(/\[([^\]/]+)\]/g, ':$1');
  return routes
    .filter((r) => r.route === pattern && r.status === 'rendered')
    .map((r) => {
      const url = r.path ?? r.route;
      return url === '/' ? 'index.html' : `${url.slice(1)}.html`;
    })
    .sort();
}
