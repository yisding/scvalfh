/**
 * Whether this is the Cloudflare Worker, which has no project folder and renders no prerendered page: workerd gives
 * `navigator.userAgent` 'Cloudflare-Workers'; Node, where the build prerenders, gives 'Node.js/…'. The loaders that
 * read data files with node:fs at build time (src/store/club-season/ncva.ts, src/store/tournaments/past-results.ts) give nothing here
 * instead of throwing.
 */
export function onWorker(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
}
