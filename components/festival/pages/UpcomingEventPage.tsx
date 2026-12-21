import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { eventDates } from '../hub-view';
import PageHeader from '../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../layout/site';
import ExternalLink from '../../ui/ExternalLink';
import SectionHeader from '../../ui/SectionHeader';
import { plural } from '../../words/plural';
import { UPCOMING_EVENTS, type UpcomingEventId, type UpcomingEventInfo } from '../../../lib/festival/upcoming-events';
import { getClubEvents } from '../../../lib/players/club-events';
import { getClub } from '../../../lib/players/clubs';
import { CLUB_REGION_SITE_REGION } from '../../../lib/players/clubs-schema';
import { HAS_CLUB_RESULTS, HAS_FESTIVAL } from '../../../lib/sports/current';
import { pastEditionForPage } from '../../../lib/past-results/past-results';
import { editionOfUpcoming } from '../../../lib/tournaments/registry';
import { editionHref } from '../../past-results/past-results-view';
import type { RegionId } from '../../../lib/types';

/**
 * The page of a tournament whose schedule is not out yet (DESIGN §38): the Sunshine Showcase's
 * /tournaments/sunshine-showcase/2027 (and the Winter Escape's until its schedule was posted, §38.5), an announced
 * edition's page as app/tournaments/[series]/[edition]/page.tsx renders it (DESIGN §56). One page, not the family of six: there are no teams, pools or games to
 * show until TourneyMachine has them. It says so first, then what the organizer has posted (dates, place,
 * divisions, the format, game hours), the site's clubs entered (data/field-hockey/club-events.json's Northern
 * California entrants, and any club the registry names from its own page), where the schedule will appear, and the
 * sources, each quoted.
 *
 * Heading outline: h1 → h2 Schedule → h2 Divisions → h2 Format → h2 Game hours (when posted) → h2 the clubs
 * entered, headed by where they all are (`clubsHeading`; when any) → h2 About this page. Field hockey's alone:
 * another sport's build renders a 404. Takes the root OG card.
 */

/** '2027-01-15'…'2027-01-17' → 'Jan 15–17, 2027' (one year: both events are in January). */
function datesWithYear(e: UpcomingEventInfo): string {
  return `${eventDates(e.startDate, e.endDate)}, ${e.startDate.slice(0, 4)}`;
}

interface EnteredClub {
  slug: string;
  name: string;
  href: string;
  /** The half of the state the club's region sits in; null for a club based elsewhere, or one not in clubs.json. */
  siteRegion: RegionId | null;
}

/**
 * The clubs section's heading, which claims only what holds for every club listed: "Northern California clubs" when
 * each is one, "California clubs" when each is in the state, and "Clubs entered" once one is based elsewhere.
 */
export function clubsHeading(siteRegions: ReadonlyArray<RegionId | null>): string {
  if (siteRegions.every((r) => r === 'norcal')) return 'Northern California clubs';
  if (siteRegions.every((r) => r !== null)) return 'California clubs';
  return 'Clubs entered';
}

/**
 * The site's clubs whose own pages say they enter the event, A–Z, with their pages: the club calendar's entrants
 * (data/field-hockey/club-events.json, Northern California's) and the clubs the registry names itself.
 */
function enteredClubs(e: UpcomingEventInfo): { clubs: EnteredClub[]; fromCalendar: boolean; fromRegistry: boolean } {
  const entry = e.clubEventId === null ? undefined : getClubEvents().find((c) => c.id === e.clubEventId);
  const calendar = entry?.clubs ?? [];
  const own = e.clubs.filter((slug) => !calendar.includes(slug));
  const clubs = [...calendar, ...own]
    .map((slug) => {
      const club = getClub(slug);
      return {
        slug,
        name: club?.name ?? slug,
        href: `/clubs/${slug}`,
        siteRegion: club === undefined ? null : CLUB_REGION_SITE_REGION[club.region],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return { clubs, fromCalendar: calendar.length > 0, fromRegistry: own.length > 0 };
}

/** Where the About section says the clubs come from; empty with none. */
function clubsCredit(fromCalendar: boolean, fromRegistry: boolean): string {
  if (fromCalendar && fromRegistry) {
    return '; the clubs are from the club calendar, which cites each club’s page, and from the clubs’ own pages listed here';
  }
  if (fromCalendar) return '; the clubs are from the club calendar, which cites each club’s page';
  if (fromRegistry) return '; the clubs are from their own pages, listed here too';
  return '';
}

export function upcomingEventMetadata(event: UpcomingEventId): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const e = UPCOMING_EVENTS[event];
  // The dates between the name and the venue: the copy gate holds every page to no 40-letter run of a club-tie quote,
  // and one quotes a player's profile listing "NFHCA Winter Escape Showcase Boombah Sports Complex, Sanford".
  const description = `The ${e.title}, ${datesWithYear(e)}, at the ${e.venue} in ${e.place}: ${plural(e.divisions.length, 'division')}. The schedule is not posted yet; scores and pool tables follow here once it is, from TourneyMachine. Unofficial.`;
  return {
    title: e.title,
    description,
    alternates: { canonical: e.base },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: e.title, description, url: e.base },
  };
}

export function UpcomingEventPage({ event }: { event: UpcomingEventId }) {
  if (!HAS_FESTIVAL) notFound();
  const e = UPCOMING_EVENTS[event];
  const { clubs, fromCalendar, fromRegistry } = enteredClubs(e);
  const clubsKicker = clubsHeading(clubs.map((c) => c.siteRegion));
  // Last year's edition on this site (DESIGN §44), when /club-results has it.
  // The archive joins on the series' short address ('/sunshine'), not on the edition's (DESIGN §56.4).
  const short = editionOfUpcoming(event).shortPath;
  const archived = HAS_CLUB_RESULTS && short ? pastEditionForPage(short) : null;

  return (
    <div className="pb-section-lg">
      <PageHeader
        title={e.title}
        meta={
          <>
            <span>{e.place}</span>
            <span>{datesWithYear(e)}</span>
          </>
        }
      />
      <p className="mt-3 mb-0 text-body font-semibold text-ink" data-upcoming-status="">
        Schedule not posted yet.
      </p>

      <section aria-labelledby="schedule" className="sx-section">
        <SectionHeader id="schedule" kicker="Schedule" />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          <p className="m-0">
            {e.scheduleNote} Once it is, this page will carry the schedule, pool tables and scores.
          </p>
          <p className="m-0">
            Played at the {e.venue} in {e.place}, and run by {e.organizer}; the event is on{' '}
            <ExternalLink href={e.infoUrl}>{e.infoLabel}</ExternalLink>.
          </p>
          {archived ? (
            <p className="m-0">
              Last year’s results, every division’s pool tables and scores:{' '}
              <Link href={editionHref(archived)} prefetch={false} className="sx-action">
                {archived.name}
              </Link>
              {e.lastEdition ? (
                <>
                  {' '}
                  (also on <ExternalLink href={e.lastEdition.url}>TourneyMachine</ExternalLink>)
                </>
              ) : null}
              .
            </p>
          ) : e.lastEdition ? (
            <p className="m-0">
              Last year’s games: <ExternalLink href={e.lastEdition.url}>{e.lastEdition.label}</ExternalLink>, on
              TourneyMachine.
            </p>
          ) : null}
          {e.coachList ? (
            <p className="m-0">
              College coaches signed up to attend: <ExternalLink href={e.coachList.url}>{e.coachList.label}</ExternalLink>.
            </p>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="divisions" className="sx-section">
        <SectionHeader id="divisions" kicker="Divisions" meta={plural(e.divisions.length, 'division')} />
        <ul className="m-0 list-none p-0">
          {e.divisions.map((d) => (
            <li key={d} className="border-t border-hairline py-2 text-body text-ink first:border-t-0">
              {d}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="format" className="sx-section">
        <SectionHeader id="format" kicker="Format" />
        <ul className="m-0 flex max-w-prose list-disc flex-col gap-1 pl-5 text-body text-ink-2">
          {e.format.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>

      {e.hours.length > 0 ? (
        <section aria-labelledby="hours" className="sx-section">
          <SectionHeader id="hours" kicker="Game hours" meta="Eastern" />
          <ul className="m-0 list-none p-0">
            {e.hours.map((h) => (
              <li key={h.day} className="flex flex-wrap gap-x-3 border-t border-hairline py-2 text-body first:border-t-0">
                <span className="font-semibold text-ink">{h.day}</span>{' '}
                <span className="text-ink-2">{h.hours}</span>
              </li>
            ))}
          </ul>
          {e.hoursNotes.map((n) => (
            <p key={n} className="mt-3 mb-0 max-w-prose text-cell text-ink-2">
              {n}
            </p>
          ))}
        </section>
      ) : null}

      {clubs.length > 0 ? (
        <section aria-labelledby="clubs" className="sx-section">
          <SectionHeader
            id="clubs"
            kicker={clubsKicker}
            meta={plural(clubs.length, 'club')}
            action={fromCalendar ? { href: '/club-calendar', label: 'Club calendar' } : undefined}
          />
          <p className="mt-0 max-w-prose text-cell text-ink-2">Clubs whose own pages say they are entered.</p>
          <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0">
            {clubs.map((c) => (
              <li key={c.slug}>
                <Link href={c.href} prefetch={false} className="sx-action">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About this page" meta={`Checked ${eventDates(e.checkedOn, e.checkedOn)}, ${e.checkedOn.slice(0, 4)}`} />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          <p className="m-0">
            The event’s facts above are the organizers’ own, from these pages{clubsCredit(fromCalendar, fromRegistry)}:
          </p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {e.sources.map((s) => (
              <li key={`${s.url} ${s.quote}`}>
                <ExternalLink href={s.url}>{s.what}</ExternalLink>
                <blockquote className="m-0 mt-1 border-l-2 border-hairline pl-3 text-cell">“{s.quote}”</blockquote>
              </li>
            ))}
          </ul>
          <p className="mb-0">
            See something out of date? <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}
