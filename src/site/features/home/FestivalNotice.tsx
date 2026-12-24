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
import { monthDay } from '../../../core/dates';
import { HAS_FESTIVAL } from '../../../catalog/sports/features';

/**
 * The home page's pointer to the National Hockey Festival (DESIGN §35.8): a section head, "National Hockey
 * Festival", with where and when beside it and one link, "Results and brackets", to /festival. A heading row, not a
 * filled banner: navy is the band's alone and the tint is for group strips (tests/architecture/design-rules.test.ts).
 *
 * It is the default (section) face, not a strip, because a strip's right end does not wrap: "Naples, Fla. · Nov
 * 26–28" and the link together are wider than a 320px phone row. In the section face the meta drops under the
 * heading and the link keeps its line.
 *
 * Shown only in field hockey's build (HAS_FESTIVAL) and only while the build instant falls between a week before the
 * first day and three days after the last (festivalNoticeShown): the page is static, so the build decides whether it
 * is rendered. Taking it down cannot wait for a build: field hockey's last scheduled refresh of the season is the
 * festival's last day (update-data.yml, Saturdays to November; the festival job ends Nov 28), and the other sports'
 * refreshes do not rebuild its Worker, so a page built inside the window would keep the notice until the next code
 * push. So the root layout's festival head script also stamps `<html data-fest-over>` once the reader's clock reaches
 * festivalNoticeCloses (embedded at build time; follow-script.ts festivalHeadScript), and app/globals.css hides
 * `[data-festival-notice]` under it, before first paint. Without JS it stays until the next build.
 */

/** Days before the first day the notice goes up, and after the last that it stays. */
export const NOTICE_DAYS_BEFORE = 7;
export const NOTICE_DAYS_AFTER = 3;

const DAY_MS = 86_400_000;

/** AP state abbreviations for the venue line ("Naples, Fla."); a state not listed prints as the feed gives it. */
const AP_STATE: Readonly<Record<string, string>> = { FL: 'Fla.', VA: 'Va.' };

/**
 * Whether `instant` (ISO UTC) falls inside the notice's window: from the venue's midnight NOTICE_DAYS_BEFORE days
 * before `startDate` to the end of the venue's day NOTICE_DAYS_AFTER days after `endDate`.
 */
export function festivalNoticeShown(
  instant: string,
  tournament: Pick<FestivalTournament, 'startDate' | 'endDate' | 'utcOffset'>,
): boolean {
  const opens = Date.parse(`${tournament.startDate}T00:00:00${tournament.utcOffset}`) - NOTICE_DAYS_BEFORE * DAY_MS;
  const at = Date.parse(instant);
  return at >= opens && at < festivalNoticeCloses(tournament);
}

/** The instant (ms) the notice comes down: the end of the venue's day NOTICE_DAYS_AFTER days after `endDate`. */
export function festivalNoticeCloses(tournament: Pick<FestivalTournament, 'endDate' | 'utcOffset'>): number {
  return Date.parse(`${tournament.endDate}T00:00:00${tournament.utcOffset}`) + (NOTICE_DAYS_AFTER + 1) * DAY_MS;
}

/** "Nov 26–28", or "Nov 30–Dec 2" across a month. */
export function festivalDates(startDate: string, endDate: string): string {
  const [start, end] = [monthDay(startDate), monthDay(endDate)];
  if (start === end) return start;
  return start.split(' ')[0] === end.split(' ')[0] ? `${start}–${end.split(' ')[1]}` : `${start}–${end}`;
}

/**
 * "Naples, Fla. · Nov 26–28"; with more than one complex their towns, one state named once ("Glen Allen and
 * Midlothian, Va. · Nov 27–29").
 */
export function festivalNoticeMeta(tournament: Pick<FestivalTournament, 'startDate' | 'endDate' | 'venue' | 'venues'>): string {
  const venues = tournament.venues ?? [tournament.venue];
  const states = [...new Set(venues.map((v) => v.state))];
  const place =
    states.length === 1
      ? `${[...new Set(venues.map((v) => v.city))].join(' and ')}, ${AP_STATE[states[0]!] ?? states[0]}`
      : venues.map((v) => `${v.city}, ${AP_STATE[v.state] ?? v.state}`).join(' and ');
  return `${place} · ${festivalDates(tournament.startDate, tournament.endDate)}`;
}

/**
 * One event's notice. Shooting Star Thanksgiving's (DESIGN §37) has its own hook,
 * `data-star-notice`, hidden under its own over-stamp, `<html data-star-over>`, and says "Results and pool tables":
 * it has no finals. The first notice shown takes the first-section spacing (`data-first`): the awards notice's when it
 * is up (AwardsNotice.tsx, above these), else the festival's, else Shooting Star's; and once the reader's clock takes
 * the festival's down (`data-fest-over`), app/globals.css gives Shooting Star's that spacing too, unless the awards
 * notice is above it. The National Indoor Tournament Qualifier's (DESIGN §49), `data-nitq-notice` under
 * `<html data-nitq-over>`, comes after both; its crossovers are no finals, so it too says "Results and pool tables". The NFHCA Winter Escape
 * Showcase's (DESIGN §54), `data-wes-notice` under `<html data-wes-over>`, comes last and says the same: its 7v7
 * placement games are not called finals by the event.
 */
/**
 * The span an event's notice keys off: its file's dates, or for the NITQ the season's (DESIGN §49.8: the notice stays
 * up from a week before the first site to three days after the last).
 */
export function noticeSpan(event: FestivalEventId): Pick<FestivalTournament, 'startDate' | 'endDate' | 'utcOffset'> {
  return event === 'nitq' ? nitqSeasonSpan() : getFestival(event).tournament;
}

export function FestivalNotice({ now = BUILD_INSTANT, event }: { now?: string; event: FestivalEventId }) {
  if (!HAS_FESTIVAL) return null;
  const span = noticeSpan(event);
  if (!festivalNoticeShown(now, span)) return null;
  const info = FESTIVAL_EVENTS[event];
  const hook = { [FOLLOW_CONFIG[event].noticeAttr]: '' };
  // "Brackets" only where the placement games are finals: the NITQ's crossovers decide no title (DESIGN §49).
  const finals = event !== 'nitq' && info.placementWord === 'finals' && getFestival(event).games.some((g) => g.kind === 'placement');
  // First when no event before it in the registry's order shows its notice now.
  const earlier = FESTIVAL_EVENT_IDS.slice(0, FESTIVAL_EVENT_IDS.indexOf(event));
  const first = !AWARDS_NOTICE_SHOWN && earlier.every((e) => !festivalNoticeShown(now, noticeSpan(e)));
  const meta =
    event === 'nitq'
      ? `${NITQ_SEASON.sites.length} sites · ${festivalDates(span.startDate, span.endDate)}`
      : festivalNoticeMeta(getFestival(event).tournament);
  const label = event === 'nitq' ? 'Results and qualified teams' : finals ? 'Results and brackets' : 'Results and pool tables';
  return (
    <section className="sx-section" data-first={first ? '' : undefined} {...hook}>
      <SectionHeader kicker={info.title} meta={meta} action={{ href: info.base, label }} />
    </section>
  );
}

export default FestivalNotice;
