import {
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
  hasFestival,
} from '../../../../../store/tournaments/live-event-files';
import { type FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { festivalSlots } from '../../../../../domain/tournaments/event-slots';
import { shortRefreshWindows } from '../../../../../domain/tournaments/event-crons';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import type { TournamentEdition } from '../../../../../domain/tournaments/editions';
import TournamentCrumbs from '../../crumbs/TournamentCrumbs';
import { editionCrumbs } from '../../crumbs/edition-crumbs';
import FestivalFollowSync from '../FestivalFollowSync';
import FestivalLiveWindow from '../FestivalLiveWindow';
import { buildFestivalFollowCss } from '../event-follow-css';

/**
 * Every page of an event (DESIGN §35, §37), as EditionLayout below renders it for the festival family's events: the
 * followed-team stylesheet, generated from the event's team slugs (src/site/features/tournaments/event/event-follow-css.ts), which turns
 * the head script's `<html data-fest-follow>` (Shooting Star: `data-star-follow`) stamp into stars and bold names
 * before first paint; the client cleanup of followed slugs the event no longer has; and, while the file has a game in
 * progress, the clock that lets the pages call it "Live" only during the event's 10-minute refreshes
 * (src/site/features/tournaments/event/live-window.ts). Only the event's pages carry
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

type OwnEvent = 'festival' | 'shootingstar' | 'winterescape';

const SLUGS: Record<OwnEvent, string[]> = {
  festival: festivalTeamSlugs('festival'),
  shootingstar: festivalTeamSlugs('shootingstar'),
  winterescape: festivalTeamSlugs('winterescape'),
};
const CSS: Record<OwnEvent, string> = {
  festival: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.festival, { event: 'festival' })}${FOOTER_CSS}` : '',
  shootingstar: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.shootingstar, { event: 'shootingstar' })}${FOOTER_CSS}` : '',
  winterescape: HAS_FESTIVAL ? `${buildFestivalFollowCss(SLUGS.winterescape, { event: 'winterescape' })}${FOOTER_CSS}` : '',
};

/**
 * A tournament's short-refresh windows as FestivalLiveWindow takes them ('start-end,start-end', ms), or null when no
 * game in the file is in progress: then no page has a live word to show, and none carries the clock.
 */
export function liveWindowsOf(key: FestivalKey): string | null {
  const file = getFestival(key);
  if (!file.games.some((g) => g.status === 'live')) return null;
  return shortRefreshWindows(festivalSlots(file, festivalInfo(key).scheduleGameMinutes))
    .map((w) => `${w.start}-${w.end}`)
    .join(',');
}

export function EventLayout({ event, children }: { event: OwnEvent; children: React.ReactNode }) {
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

/**
 * Every NITQ page (DESIGN §49.8): the season hub and each site's. The phone chrome rule. The season's sites share one follow list, but no page
 * carries every site's slugs: a site's layout (NitqSiteLayout) marks its own teams, and the season hub marks the
 * teams it lists. So the stale-follow cleanup, which needs every slug the season has, is left out: a followed team
 * that withdraws simply marks nothing.
 */
export function NitqLayout({ children }: { children: React.ReactNode }) {
  if (!HAS_FESTIVAL) return children;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FOOTER_CSS }} />
      {children}
    </>
  );
}

/** One NITQ site's pages (/tournaments/nitq-<site>/2027/…): its followed-team marks, and the live clock while a game is in progress. */
export function NitqSiteLayout({ site, children }: { site: string; children: React.ReactNode }) {
  const key: FestivalKey = `nitq/${site}`;
  if (!HAS_FESTIVAL || !hasFestival(key)) return children;
  const liveWindows = liveWindowsOf(key);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: buildFestivalFollowCss(festivalTeamSlugs(key), { event: 'nitq' }) }} />
      {liveWindows !== null ? <FestivalLiveWindow windows={liveWindows} /> : null}
      {children}
    </>
  );
}

/**
 * Every page of a tournament edition, /tournaments/<series>/<edition>/… (DESIGN §57.2), by the edition's kind: an
 * event of the festival family its EventLayout; an NITQ site the season's chrome rule and its own marks (NitqLayout
 * around NitqSiteLayout, as the /nitq and /nitq/<site> layouts nested them); the NITQ season hub NitqLayout; an
 * announced event's page nothing. Then the way up (TournamentCrumbs), above the page's own header.
 */
export function EditionLayout({ edition, children }: { edition: TournamentEdition; children: React.ReactNode }) {
  if (!HAS_FESTIVAL) return children;
  const page = (
    <>
      <TournamentCrumbs crumbs={editionCrumbs(edition)} />
      {children}
    </>
  );
  if (edition.kind === 'season') return <NitqLayout>{page}</NitqLayout>;
  const key = edition.festivalKey;
  if (edition.state !== 'live' || key === null) return page;
  if (key.startsWith('nitq/')) {
    return (
      <NitqLayout>
        <NitqSiteLayout site={key.slice('nitq/'.length)}>{page}</NitqSiteLayout>
      </NitqLayout>
    );
  }
  return <EventLayout event={key as OwnEvent}>{page}</EventLayout>;
}
