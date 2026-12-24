import type { MetadataRoute } from 'next';

/**
 * The entries: src/site/shell/sitemap-entries.ts. The Worker loads this file when it starts, so it imports that one
 * only when it is needed (README "Cloudflare Workers", "Start-up").
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await import('../src/site/shell/sitemap-entries')).sitemapEntries();
}
