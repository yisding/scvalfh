/**
 * Whether this is the Cloudflare Worker, which has no project folder and renders no prerendered page: workerd gives
 * `navigator.userAgent` 'Cloudflare-Workers'; Node, where the build prerenders, gives 'Node.js/…'. The readers of the
 * files a build reads and never bundles (src/store/build-file.ts) give nothing here instead of throwing.
 */
export function onWorker(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
}
