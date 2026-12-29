import type { ReactNode } from 'react';

import Attribution from './Attribution';
import BottomTabBar from './BottomTabBar';
import SiteHeader from './SiteHeader';
import { BUILD_INSTANT } from '../layout/build-instant';
import { DISCLOSURE_SCRIPT } from './disclosure-script';
import { aheadMidnights, aheadTargets, dayAheadScript } from '../features/schedule/day-behind';
import { clubFollowHeadScript } from '../features/club-season/follow/follow-script';
import { eventFollowHeadScript } from '../features/tournaments/event/event-follow-script';
import { eventNoticeCloses } from '../features/home/EventNotice';
import { nitqSeasonSpan } from '../../domain/tournaments/nitq-season';
import { buildLeagueScopeCss } from '../prefs/league-scope-css';
import { buildPrefsScript } from '../prefs/prefs-script';
import { PINNED_TEAM_SCRIPT } from '../prefs/pinned-team-script';
import { THEME_SCRIPT } from '../prefs/theme-script';
import PinnedTeamMarks from '../prefs/PinnedTeamMarks';
import TwinMarks from './TwinMarks';
import { getFetchedAt, getToday } from '../../store/season/snapshot';
import { getGameDates } from '../../store/season/games';
import { getSitePhase } from '../../store/season/phase';
import { getTeams } from '../../store/season/teams';
import { getFestival } from '../../store/tournaments/live-event-files';
import { HOME_IS_SCORES } from '../../catalog/sports/home';
import { DEFAULT_REGION } from '../../catalog/leagues/config/sections';
import { LEAGUE_IDS, regionOf } from '../../catalog/leagues/leagues';
import { HAS_CLUB_LEAGUE, HAS_FESTIVAL } from '../../catalog/sports/features';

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
/**
 * `{ league: region }`, from the config (src/catalog/leagues/leagues.ts regionOf): the prefs script ships the
 * non-default part.
 */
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
  ? eventFollowHeadScript(eventNoticeCloses(getFestival().tournament), [
      // Shooting Star Thanksgiving's follows (data-star-follow) and its notice's over-stamp (DESIGN §37).
      { event: 'shootingstar', closesMs: eventNoticeCloses(getFestival('shootingstar').tournament) },
      // The National Indoor Tournament Qualifier season's (data-nitq-follow, data-nitq-over; DESIGN §49.8).
      { event: 'nitq', closesMs: eventNoticeCloses(nitqSeasonSpan()) },
      // The NFHCA Winter Escape Showcase's (data-wes-follow, data-wes-over; DESIGN §54).
      { event: 'winterescape', closesMs: eventNoticeCloses(getFestival('winterescape').tournament) },
    ])
  : '';

/** The followed club teams' head script (DESIGN §41.8): the volleyball build's, which has the club league's pages. */
const CLUB_HEAD_SCRIPT = HAS_CLUB_LEAGUE ? clubFollowHeadScript() : '';
// The club script takes the festival script's place in the head (so a build with neither renders what it did before the
// club league): a build with both would lose one of them, so it fails here, at build time, and not silently on the
// site.
if (HAS_FESTIVAL && HAS_CLUB_LEAGUE) throw new Error('src/site/shell/RootShell.tsx: a build with both the festival and the club league needs both head scripts');

/**
 * The day-ahead head script (src/site/features/schedule/day-behind.ts): once the reader's Pacific date is past the
 * snapshot's, the date bar's "Today" moves to the reader's day and today's score view (src/catalog/sports/home.ts)
 * opens on the latest game day up to it, so a build a failed refresh left up stops calling yesterday "Today". Not once
 * every league's season is over: the updates stop on purpose then, as the stale strip's do (LastUpdated.tsx).
 */
const DAY_AHEAD_SCRIPT =
  getSitePhase() === 'complete'
    ? ''
    : dayAheadScript(aheadMidnights(getToday()), aheadTargets(getToday(), getGameDates()), HOME_IS_SCORES);

/**
 * The document every page is rendered in: the head scripts, the header, `<main>`, the footer and the phone tab bar.
 * app/layout.tsx renders it and holds the fonts, whose class names it passes in.
 *
 * What it shows of the data is in the build ID (scripts/bundler/build-id.ts): the snapshot, and the events' dates. A page
 * left open across a deploy with the same ID keeps this document, so anything more it reads of an event's file goes there.
 */
export default function RootShell({ children, fontVariables }: { children: ReactNode; fontVariables: string }) {
  const snapshotAt = getFetchedAt();
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- app/layout.tsx's own document, in a file of its own */}
      <head>
        {/* ~300 bytes, blocking, before first paint: stamps data-theme so an explicit
            Light/Dark choice never flashes the other theme, and gives the browser chrome the
            chosen theme-color (DESIGN §7.14). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Marks the pinned team's row on /standings and its tile on /teams before the first
            paint, once the DOM is parsed. `DOMContentLoaded` fires once per document, so
            <PinnedTeamMarks /> below re-applies it after every client-side navigation; see
            src/site/prefs/pinned-team-script.ts for why this pass still lives here. */}
        <script dangerouslySetInnerHTML={{ __html: PINNED_TEAM_SCRIPT }} />
        {/* The followed festival teams (DESIGN §35): stamps data-fest-follow on <html> before first
            paint, so /festival's stylesheet marks them in the first paint and after every client-side
            navigation; see src/site/features/tournaments/event/event-follow-script.ts. It also stamps
            data-fest-over once the reader's clock is past the home page notice's window, which hides the notice
            without a rebuild (src/site/features/home/EventNotice.tsx). Field hockey's build only. */}
        {/* The followed club teams (DESIGN §41.8), the volleyball build's: stamps data-club-follow on <html> before
            first paint, so the hub's and the day pages' stylesheets reveal and mark them in the first paint and after
            every client-side navigation (src/site/features/club-season/follow/follow-script.ts). It takes the festival
            script's place in the tree: no build has both. */}
        {HAS_FESTIVAL ? (
          <script dangerouslySetInnerHTML={{ __html: FEST_HEAD_SCRIPT }} />
        ) : HAS_CLUB_LEAGUE ? (
          <script dangerouslySetInnerHTML={{ __html: CLUB_HEAD_SCRIPT }} />
        ) : null}
        {/* The remembered league and region (DESIGN §15.3, §24.3), a SEPARATE blocking
            script: stamps data-js, data-league, data-region (SoCal only), data-pin and
            data-pin-stale on <html> before first paint, so the scope stylesheet below paints the
            right region and home panel first (CLS 0, no reordering). */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        {/* ~1 KB, blocking: once the reader's Pacific day is past the snapshot's (no refresh has landed since),
            stamps data-day-behind and data-day-ahead, moves "Today" to the reader's day and sends today's
            score view there (src/site/features/schedule/day-behind.ts). */}
        {DAY_AHEAD_SCRIPT ? <script dangerouslySetInnerHTML={{ __html: DAY_AHEAD_SCRIPT }} /> : null}
        {/* Unlayered on purpose: it must outrank every @layer, utilities included. Tailwind
            cannot generate one selector per league id (src/site/prefs/league-scope-css.ts);
            the region rules ride in the same sheet. */}
        <style dangerouslySetInnerHTML={{ __html: SCOPE_CSS }} />
        {/* Scrolls a <details> the reader just opened into view when its panel lands under the
            phone tab bar; see src/site/shell/disclosure-script.ts. */}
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
