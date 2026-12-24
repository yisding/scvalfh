import { AWARDS_NOTICE_SHOWN } from './AwardsNotice';
import { BUILD_INSTANT } from '../../layout/build-instant';
import { SectionHeader } from '../../ui/SectionHeader';
import { getFestival } from '../../../store/tournaments/live-event-files';
import {
  FESTIVAL_EVENTS,
  FESTIVAL_EVENT_IDS,
  type FestivalEventId,
} from '../../../domain/tournaments/live-events';
import { type FestivalTournament } from '../../../domain/tournaments/event-file-schema';
import { NITQ_SEASON, nitqSeasonSpan } from '../../../domain/tournaments/nitq-season';
import { FOLLOW_CONFIG } from '../tournaments/event/event-follow-script';
import { dateSpan } from '../../../core/dates';
import { eventPlace } from '../../words/event-place';
import { HAS_FESTIVAL } from '../../../catalog/sports/features';

/**
 * The home page's pointer to a live event (DESIGN §35.8, §37, §49, §54): a section head with where and when beside it
 * and one link to the event's pages. A heading row, not a filled banner: navy is the band's alone and the tint is for
 * group strips (tests/architecture/design-rules.test.ts). It has the section face, whose end wraps, and not a strip's:
 * "Naples, Fla. · Nov 26–28" and the link together are wider than a 320px phone row.
 *
 * Field hockey's build only, from a week before the event's first day to three days after its last (eventNoticeShown,
 * tests/site/routes/festival-surfacing.test.ts). The page is static, so the build decides whether the notice is in it,
 * and there may be no build after the event’s last day, so the event head script also stamps `<html>` once the reader's
 * clock reaches eventNoticeCloses (event-follow-script.ts eventFollowHeadScript), and app/globals.css hides the notice
 * under the stamp, before first paint. Each event has its own attribute and stamp (FOLLOW_CONFIG). Without JavaScript
 * the notice stays until the next build.
 */

/** Days before the first day the notice goes up, and after the last that it stays. */
export const NOTICE_DAYS_BEFORE = 7;
export const NOTICE_DAYS_AFTER = 3;

const DAY_MS = 86_400_000;

/**
 * Whether `instant` (ISO UTC) falls inside the notice's window: from the venue's midnight NOTICE_DAYS_BEFORE days
 * before `startDate` to the end of the venue's day NOTICE_DAYS_AFTER days after `endDate`.
 */
export function eventNoticeShown(
  instant: string,
  tournament: Pick<FestivalTournament, 'startDate' | 'endDate' | 'utcOffset'>,
): boolean {
  const opens = Date.parse(`${tournament.startDate}T00:00:00${tournament.utcOffset}`) - NOTICE_DAYS_BEFORE * DAY_MS;
  const at = Date.parse(instant);
  return at >= opens && at < eventNoticeCloses(tournament);
}

/** The instant (ms) the notice comes down: the end of the venue's day NOTICE_DAYS_AFTER days after `endDate`. */
export function eventNoticeCloses(tournament: Pick<FestivalTournament, 'endDate' | 'utcOffset'>): number {
  return Date.parse(`${tournament.endDate}T00:00:00${tournament.utcOffset}`) + (NOTICE_DAYS_AFTER + 1) * DAY_MS;
}

/**
 * "Naples, Fla. · Nov 26–28"; with more than one complex their towns, one state named once ("Glen Allen and
 * Midlothian, Va. · Nov 27–29").
 */
export function eventNoticeMeta(tournament: Pick<FestivalTournament, 'startDate' | 'endDate' | 'venue' | 'venues'>): string {
  return `${eventPlace(tournament)} · ${dateSpan(tournament.startDate, tournament.endDate)}`;
}

/**
 * The span an event's notice keys off: its file's dates, or for the NITQ the season's (DESIGN §49.8: the notice stays
 * up from a week before the first site to three days after the last).
 */
export function noticeSpan(event: FestivalEventId): Pick<FestivalTournament, 'startDate' | 'endDate' | 'utcOffset'> {
  return event === 'nitq' ? nitqSeasonSpan() : getFestival(event).tournament;
}

/**
 * One event's notice, in the registry's order under the awards notice (AwardsNotice.tsx). The first one shown takes the
 * first-section spacing (`data-first`); when the reader's clock takes the festival's down, app/globals.css gives
 * Shooting Star's that spacing. The link says "brackets" only where the event calls its placement games finals:
 * Shooting Star Thanksgiving, the NITQ (whose crossovers decide no title, DESIGN §49) and the Winter Escape Showcase
 * have none.
 */
export function EventNotice({ now = BUILD_INSTANT, event }: { now?: string; event: FestivalEventId }) {
  if (!HAS_FESTIVAL) return null;
  const span = noticeSpan(event);
  if (!eventNoticeShown(now, span)) return null;
  const info = FESTIVAL_EVENTS[event];
  const hook = { [FOLLOW_CONFIG[event].noticeAttr]: '' };
  const finals = event !== 'nitq' && info.placementWord === 'finals' && getFestival(event).games.some((g) => g.kind === 'placement');
  // First when no event before it in the registry's order shows its notice now.
  const earlier = FESTIVAL_EVENT_IDS.slice(0, FESTIVAL_EVENT_IDS.indexOf(event));
  const first = !AWARDS_NOTICE_SHOWN && earlier.every((e) => !eventNoticeShown(now, noticeSpan(e)));
  const meta =
    event === 'nitq'
      ? `${NITQ_SEASON.sites.length} sites · ${dateSpan(span.startDate, span.endDate)}`
      : eventNoticeMeta(getFestival(event).tournament);
  const label = event === 'nitq' ? 'Results and qualified teams' : finals ? 'Results and brackets' : 'Results and pool tables';
  return (
    <section className="sx-section" data-first={first ? '' : undefined} {...hook}>
      <SectionHeader kicker={info.title} meta={meta} action={{ href: info.base, label }} />
    </section>
  );
}

export default EventNotice;
