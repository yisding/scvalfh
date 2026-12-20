import { FESTIVAL_EVENTS, festivalSlots, festivalTeamSlugs, getFestival, type FestivalEventId } from '../../../lib/festival/festival';
import { shortRefreshWindows } from '../../../lib/festival/festival-crons';
import { HAS_FESTIVAL } from '../../../lib/sports/current';
import FestivalFollowSync from '../FestivalFollowSync';
import FestivalLiveWindow from '../FestivalLiveWindow';
import { buildFestivalFollowCss } from '../follow-css';

/**
 * Every page of an event (DESIGN §35, §37), as app/festival/layout.tsx and app/shootingstar/layout.tsx render it: the
 * followed-team stylesheet, generated from the event's team slugs (components/festival/follow-css.ts), which turns
 * the head script's `<html data-fest-follow>` (Shooting Star: `data-star-follow`) stamp into stars and bold names
 * before first paint; the client cleanup of followed slugs the event no longer has; and, while the file has a game in
 * progress, the clock that lets the pages call it "Live" only during the event's 10-minute refreshes
 * (components/festival/live-window.ts). Only the event's pages carry
 * these, so no other route's HTML or first-load JS grows. Another sport's build renders the pages as 404s and this
 * adds nothing.
 *
 * Below the 48rem breakpoint the site's bottom chrome is hidden (owner ask, 2026-11-26): the fixed tab bar
 * (Scores, Standings, Playoffs, Teams, More) and the footer's index read as the event's own sections on a phone.
 * The body and scroll padding that cleared the tab bar go with it. Both stay in the HTML; the header's wordmark
 * still leads back to the site, and the event's pages credit their source in FestivalChrome's
 * "Scores as of …, from TourneyMachine" line. Unlayered, so it outranks globals.css's layered rules.
 */
const FOOTER_CSS =
  '@media not all and (min-width:48rem){.sx-tabbar,.sx-foot{display:none}' +
  'html{scroll-padding-bottom:0}body{padding-bottom:calc(2rem + env(safe-area-inset-bottom))}}';

const SLUGS: Record<FestivalEventId, string[]> = {
  festival: festivalTeamSlugs('festival'),
  shootingstar: festivalTeamSlugs('shootingstar'),
  nitq: festivalTeamSlugs('nitq'),
  winterescape: festivalTeamSlugs('winterescape'),
};
const CSS: Record<FestivalEventId, string> = {
  festival: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.festival, { event: 'festival' })}${FOOTER_CSS}` : '',
  shootingstar: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.shootingstar, { event: 'shootingstar' })}${FOOTER_CSS}` : '',
  nitq: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.nitq, { event: 'nitq' })}${FOOTER_CSS}` : '',
  winterescape: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.winterescape, { event: 'winterescape' })}${FOOTER_CSS}` : '',
};

/**
 * The event's short-refresh windows as FestivalLiveWindow takes them ('start-end,start-end', ms), or null when no
 * game in the file is in progress: then no page has a live word to show, and none carries the clock.
 */
export function liveWindowsOf(event: FestivalEventId): string | null {
  const file = getFestival(event);
  if (!file.games.some((g) => g.status === 'live')) return null;
  return shortRefreshWindows(festivalSlots(file, FESTIVAL_EVENTS[event].scheduleGameMinutes))
    .map((w) => `${w.start}-${w.end}`)
    .join(',');
}

export function EventLayout({ event, children }: { event: FestivalEventId; children: React.ReactNode }) {
  if (!HAS_FESTIVAL) return children;
  const liveWindows = liveWindowsOf(event);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS[event] }} />
      <FestivalFollowSync knownSlugs={SLUGS[event]} event={event} />
      {liveWindows !== null ? <FestivalLiveWindow windows={liveWindows} /> : null}
      {children}
    </>
  );
}
