/**
 * Reads the pages one-file-pages.ts packed, in the Worker: vinext's own reader of the static cache for all but a page's
 * HTML and data, which are two parts of one file. Every page a site serves comes through `get`.
 */

import createStockAdapter, { StaticAssetsCacheAdapter } from '@vinext/cloudflare/cache/static-assets-adapter.runtime';

/** A line of the static cache's index as vinext writes it (static-assets-adapter.build.js). */
export interface StockEntry {
  kind: string;
  lastModified: number;
  cacheControl?: { revalidate: number | false; expire?: number; stale?: number };
  headers?: Record<string, string>;
  status?: number;
}
/** A page's: its data starts at this byte of its file, and has headers of its own when it redirects. */
export interface PageEntry extends StockEntry {
  dataAt: number;
  dataHeaders?: Record<string, string>;
}

type Stored = Awaited<ReturnType<StaticAssetsCacheAdapter['get']>>;

/** The name of an entry's file and of its line in the index, from its cache key. */
export async function assetId(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export class OneFilePages extends StaticAssetsCacheAdapter {
  override async get(key: string): Promise<Stored> {
    // A key ends with what it is of: `…:html` and `…:rsc` are a page's, and both are filed under the first.
    const [, page, kind] = /^(.*):(html|rsc)$/s.exec(key) ?? [];
    if (!page) return super.get(key);
    const id = await assetId(`${page}:html`);
    // vinext reads the index once an instance; its type calls that private.
    const index = await (this as unknown as { loadIndex(): Promise<Record<string, StockEntry | PageEntry> | null> }).loadIndex();
    const entry = index?.[id];
    if (!entry || !('dataAt' in entry)) return super.get(key);
    const response = await this.assets.fetch(`https://vinext.invalid/_vinext/static-cache/${id}.page`);
    if (!response.ok) return null;
    const file = await response.arrayBuffer();
    const ofHtml = kind === 'html';
    return {
      lastModified: entry.lastModified,
      ...(entry.cacheControl ? { cacheControl: entry.cacheControl } : {}),
      value: {
        kind: 'APP_PAGE',
        html: ofHtml ? new TextDecoder().decode(new Uint8Array(file, 0, entry.dataAt)) : '',
        rscData: ofHtml ? undefined : file.slice(entry.dataAt),
        headers: ofHtml ? entry.headers : entry.dataHeaders,
        postponed: undefined,
        prerendered: true,
        status: entry.status,
      },
    } as Stored;
  }
}

/** What vinext calls for the adapter: its own while the build prerenders, and this one over the same assets in the Worker. */
export default function createOneFilePages(options?: Parameters<typeof createStockAdapter>[0]): ReturnType<typeof createStockAdapter> {
  const stock = createStockAdapter(options);
  return stock instanceof StaticAssetsCacheAdapter ? new OneFilePages(stock.assets) : stock;
}
