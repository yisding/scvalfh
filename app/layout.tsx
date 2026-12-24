import type { Metadata, Viewport } from 'next';
import { Barlow_Semi_Condensed, Public_Sans } from 'next/font/google';
import { OG_BASE, SITE_DESCRIPTION, SITE_NAME, SITE_URL, SITE_WORDMARK } from '../src/site/metadata/site';
import { THEME_COLOR } from '../src/site/prefs/theme-script';

import './globals.css';

/**
 * Two self-hosted families (DESIGN §33), both `display: 'swap'`, so text is never invisible:
 *  - Public Sans (variable) for text: names, labels, prose.
 *  - Barlow Semi Condensed 500 / 600 / 700 for FIGURES (scores, records, points, start times, seeds:
 *    `.sx-num` and the `font-mono` utility) and for TITLES (`h1`, `h2`, `.sx-title` and the wordmark,
 *    through one base rule in app/globals.css). Its figures share one width. It is preloaded: the h1
 *    and the wordmark are set in it. The site's heaviest weight is 700.
 *
 * The options are written inline as literals, not as a shared const: vinext's font plugin reads
 * them from the source and only self-hosts a call whose object is all literals
 * (node_modules/vinext/dist/plugins/fonts.js).
 *
 * Each keeps next/font's metric-adjusted fallback face ("Public Sans Fallback", "Barlow Semi
 * Condensed Fallback": Arial, size-adjusted) and takes NO `fallback` list: under Turbopack a
 * `fallback` REPLACES the adjusted face rather than following it. The generic tail
 * (`ui-sans-serif, system-ui, sans-serif`) is appended where the variables are used instead, by
 * `--font-sans` / `--font-mono` in app/globals.css' @theme, so a reader without Arial (Android,
 * most Linux) still gets a sans. The bold twins of both fallback faces are app/globals.css' own
 * @font-face blocks.
 */
const publicSans = Public_Sans({
  variable: '--font-public-sans',
  subsets: ['latin'],
  display: 'swap',
});

const barlowSemiCondensed = Barlow_Semi_Condensed({
  weight: ['500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-num',
  display: 'swap',
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // The suffix is the WORDMARK, the header's own "NorCal HS Field Hockey", not SITE_NAME: search
  // results cut a title at about 60 characters, and the 33-character "— NorCal High School Field
  // Hockey" pushed most team, league and date titles past it, so the page's own words (which now
  // carry "field hockey" themselves) were what got cut. og:site_name still states SITE_NAME.
  title: {
    default: SITE_NAME,
    template: `%s — ${SITE_WORDMARK}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // The fallback for metadata that declares no `openGraph` of its own (a `generateMetadata` that
  // answers an unknown param); every page, the 404 included, replaces it whole and states its own
  // og:title (src/site/metadata/site.ts OG_BASE).
  openGraph: { ...OG_BASE },
  twitter: { card: 'summary_large_image' },
  // No `robots` here on purpose. `index, follow` is what a crawler assumes when the tag is absent,
  // so stating it bought nothing on a 200, and on a 404 it was actively wrong: not-found metadata
  // does not override it, so every 404 shipped the framework's `noindex` AND this `index, follow`
  // as two contradictory <meta name="robots"> tags (measured on `next start` and `vinext start`
  // alike). Leaving it unset lets the 404's own `noindex` stand alone.
  other: { 'format-detection': 'telephone=no' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Matches --sx-band (the header) in each mode, so a phone's browser bar continues it. These follow
  // the OS; an explicit Light/Dark choice prepends a media-less meta that outranks them
  // (src/site/prefs/theme-script.ts), from the same THEME_COLOR pair.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
};

/**
 * The document itself is src/site/shell/RootShell.tsx. The Worker loads this file when it starts and that one imports
 * the season's data, so it is imported only when a page is rendered (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const { default: RootShell } = await import('../src/site/shell/RootShell');
  return <RootShell fontVariables={[publicSans.variable, barlowSemiCondensed.variable].join(' ')}>{children}</RootShell>;
}
