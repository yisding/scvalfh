import type { Metadata, Viewport } from 'next';
import { Barlow_Semi_Condensed, Public_Sans } from 'next/font/google';

import Attribution from '../components/layout/Attribution';
import BottomTabBar from '../components/layout/BottomTabBar';
import SiteHeader from '../components/layout/SiteHeader';
import { BUILD_INSTANT } from '../components/layout/build-instant';
import { DISCLOSURE_SCRIPT } from '../components/layout/disclosure-script';
import { aheadMidnights, aheadTargets, dayAheadScript } from '../components/layout/day-behind';
import { clubFollowHeadScript } from '../components/club-season/follow/follow-script';
import { festivalHeadScript } from '../components/festival/follow-script';
import { festivalNoticeCloses } from '../components/home/FestivalNotice';
import { nitqSeasonSpan } from '../lib/festival/nitq-season';
import { buildLeagueScopeCss } from '../components/prefs/league-scope-css';
import { buildPrefsScript } from '../components/prefs/prefs-script';
import { OG_BASE, SITE_DESCRIPTION, SITE_NAME, SITE_URL, SITE_WORDMARK } from '../components/layout/site';
import { PINNED_TEAM_SCRIPT } from '../components/prefs/pinned-team-script';
import { THEME_COLOR, THEME_SCRIPT } from '../components/prefs/theme-script';
import PinnedTeamMarks from '../components/prefs/PinnedTeamMarks';
import TwinMarks from '../components/layout/TwinMarks';
import { getFetchedAt, getGameDates, getSitePhase, getTeams, getToday } from '../lib/data';
import { getFestival } from '../lib/festival/festival';
import { HOME_IS_SCORES } from '../lib/home';
import { DEFAULT_REGION } from '../lib/league-config/sections';
import { LEAGUE_IDS, regionOf } from '../lib/leagues';
import { HAS_CLUB_LEAGUE, HAS_FESTIVAL } from '../lib/sports/current';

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
  // og:title (components/layout/site.ts OG_BASE).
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
  // (components/prefs/theme-script.ts), from the same THEME_COLOR pair.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
};

/**
 * `{ slug: league }` for every team: embedded in the prefs script (to validate a pin and derive its
 * league before first paint) and handed to the nav (so `/teams/<slug>` has a page league). Built
 * once per process; one object, so the RSC payload can refer back to it.
 */
const SLUG_LEAGUE: Readonly<Record<string, string>> = Object.fromEntries(
  getTeams().map((t) => [t.slug, t.league]),
);
/**
 * `{ slug: short name }` for every team: the phone More sheet names the reader's pinned team from it
 * (the pin is a slug in localStorage, so the name cannot be server-rendered).
 */
const TEAM_NAMES: Readonly<Record<string, string>> = Object.fromEntries(getTeams().map((t) => [t.slug, t.shortName]));
/** `{ league: region }`, from the config (lib/leagues.ts regionOf): the prefs script ships the non-default part. */
const LEAGUE_REGION: Readonly<Record<string, string>> = Object.fromEntries(LEAGUE_IDS.map((id) => [id, regionOf(id)]));
const PREFS_SCRIPT = buildPrefsScript({
  leagueIds: LEAGUE_IDS,
  slugLeague: SLUG_LEAGUE,
  leagueRegion: LEAGUE_REGION,
  defaultRegion: DEFAULT_REGION,
});
const SCOPE_CSS = buildLeagueScopeCss(LEAGUE_IDS);
/** The festival head script, with the instant the home page's notice comes down baked in (field hockey only). */
const FEST_HEAD_SCRIPT = HAS_FESTIVAL
  ? festivalHeadScript(festivalNoticeCloses(getFestival().tournament), [
      // Shooting Star Thanksgiving's follows (data-star-follow) and its notice's over-stamp (DESIGN §37).
      { event: 'shootingstar', closesMs: festivalNoticeCloses(getFestival('shootingstar').tournament) },
      // The National Indoor Tournament Qualifier season's (data-nitq-follow, data-nitq-over; DESIGN §49.8).
      { event: 'nitq', closesMs: festivalNoticeCloses(nitqSeasonSpan()) },
      // The NFHCA Winter Escape Showcase's (data-wes-follow, data-wes-over; DESIGN §54).
      { event: 'winterescape', closesMs: festivalNoticeCloses(getFestival('winterescape').tournament) },
    ])
  : '';

/** The followed club teams' head script (DESIGN §41.8): the volleyball build's, which has the club league's pages. */
const CLUB_HEAD_SCRIPT = HAS_CLUB_LEAGUE ? clubFollowHeadScript() : '';
// The club script takes the festival script's place in the head (so a build with neither renders what it did before the
// club league): a build with both would lose one of them, so it fails here, at build time, and not silently on the site.
if (HAS_FESTIVAL && HAS_CLUB_LEAGUE) throw new Error('app/layout.tsx: a build with both the festival and the club league needs both head scripts');

/**
 * The day-ahead head script (components/layout/day-behind.ts): once the reader's Pacific date is past the snapshot's,
 * the date bar's "Today" moves to the reader's day and today's score view (lib/home.ts) opens on the latest game day up
 * to it, so a build a failed refresh left up stops calling yesterday "Today". Not once every league's season is over:
 * the updates stop on purpose then, as the stale strip's do (LastUpdated.tsx).
 */
const DAY_AHEAD_SCRIPT =
  getSitePhase() === 'complete'
    ? ''
    : dayAheadScript(aheadMidnights(getToday()), aheadTargets(getToday(), getGameDates()), HOME_IS_SCORES);

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const snapshotAt = getFetchedAt();
  return (
    <html lang="en" className={[publicSans.variable, barlowSemiCondensed.variable].join(' ')} suppressHydrationWarning>
      <head>
        {/* ~300 bytes, blocking, before first paint: stamps data-theme so an explicit
            Light/Dark choice never flashes the other theme, and gives the browser chrome the
            chosen theme-color (DESIGN §7.14). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Marks the pinned team's row on /standings and its tile on /teams before the first
            paint, once the DOM is parsed. `DOMContentLoaded` fires once per document, so
            <PinnedTeamMarks /> below re-applies it after every client-side navigation; see
            components/prefs/pinned-team-script.ts for why this pass still lives here. */}
        <script dangerouslySetInnerHTML={{ __html: PINNED_TEAM_SCRIPT }} />
        {/* The followed festival teams (DESIGN §35): stamps data-fest-follow on <html> before first
            paint, so /festival's stylesheet marks them in the first paint and after every client-side
            navigation; see components/festival/follow-script.ts. It also stamps data-fest-over once the
            reader's clock is past the home page notice's window, which hides the notice without a rebuild
            (components/home/FestivalNotice.tsx). Field hockey's build only. */}
        {/* The followed club teams (DESIGN §41.8), the volleyball build's: stamps data-club-follow on <html> before
            first paint, so the hub's and the day pages' stylesheets reveal and mark them in the first paint and after
            every client-side navigation (components/club-season/follow/follow-script.ts). It takes the festival's
            place in the tree (no build has both), so a build with neither renders the same children as before. */}
        {HAS_FESTIVAL ? (
          <script dangerouslySetInnerHTML={{ __html: FEST_HEAD_SCRIPT }} />
        ) : HAS_CLUB_LEAGUE ? (
          <script dangerouslySetInnerHTML={{ __html: CLUB_HEAD_SCRIPT }} />
        ) : null}
        {/* The remembered league and region (SPEC §8.2, DESIGN-socal §2.4), a SEPARATE blocking
            script: stamps data-js, data-league, data-region (SoCal only), data-pin and
            data-pin-stale on <html> before first paint, so the scope stylesheet below paints the
            right region and home panel first (CLS 0, no reordering). */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        {/* ~1 KB, blocking: once the reader's Pacific day is past the snapshot's (no refresh has landed since),
            stamps data-day-behind and data-day-ahead, moves "Today" to the reader's day and sends today's
            score view there
            (components/layout/day-behind.ts). */}
        {DAY_AHEAD_SCRIPT ? <script dangerouslySetInnerHTML={{ __html: DAY_AHEAD_SCRIPT }} /> : null}
        {/* Unlayered on purpose: it must outrank every @layer, utilities included. Tailwind
            cannot generate one selector per league id (components/prefs/league-scope-css.ts);
            the region rules ride in the same sheet. */}
        <style dangerouslySetInnerHTML={{ __html: SCOPE_CSS }} />
        {/* Scrolls a <details> the reader just opened into view when its panel lands under the
            phone tab bar; see components/layout/disclosure-script.ts. */}
        <script dangerouslySetInnerHTML={{ __html: DISCLOSURE_SCRIPT }} />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:bg-ink focus:px-3 focus:py-2 focus:text-meta focus:font-semibold focus:text-bg"
        >
          Skip to content
        </a>
        <PinnedTeamMarks />
        <TwinMarks />
        <SiteHeader snapshotAt={snapshotAt} now={BUILD_INSTANT} slugLeague={SLUG_LEAGUE} />
        {/* `tabIndex={-1}` is what makes the skip link actually MOVE focus. Without it only
            browsers that implement the sequential-focus-navigation starting point continue from
            here; elsewhere `#main` scrolls into view while focus stays on <body> and a screen
            reader's virtual cursor does not move. A negative value keeps it out of the tab ring,
            and `:focus-visible` draws no ring on a programmatic focus. */}
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-content px-gutter md:px-gutter-lg xl:px-gutter-xl"
        >
          {children}
        </main>
        <Attribution snapshotAt={snapshotAt} now={BUILD_INSTANT} />
        <BottomTabBar slugLeague={SLUG_LEAGUE} teamNames={TEAM_NAMES} />
      </body>
    </html>
  );
}
