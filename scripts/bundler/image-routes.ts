/**
 * The images the app draws with next/og, and whether the prerender drew each. The Worker ships without the renderer
 * (worker-prerender-only.ts), so one that was not drawn at build time cannot be drawn at all.
 */

import fs from 'node:fs';
import path from 'node:path';
import { filesUnder } from './files-under';

/**
 * How many `image/png` Route Handler bodies the static cache index under `clientOutDir` lists (0 when there is none).
 */
export function cachedImageCount(clientOutDir: string): number {
  const indexPath = path.join(clientOutDir, '_vinext', 'static-cache', 'index.json');
  if (!fs.existsSync(indexPath)) return 0;
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as Record<string, { kind?: string; headers?: Record<string, string> }>;
  return Object.values(index).filter((e) => e.kind === 'route' && e.headers?.['content-type'] === 'image/png').length;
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
 * An image the app draws with next/og: its route as vinext's prerender records it, and the page route it belongs to.
 */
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
