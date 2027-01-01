import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import ClubEventList from '../ClubEventList';
import { buildClubCalendarView } from '../calendar-view';
import { CALENDAR_WORDS } from '../calendar-words';
import PageHeader from '../../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { NAV_LABELS } from '../../../words/nav-labels';
import RecruitingTabs from '../../recruiting/RecruitingTabs';
import TournamentTabs from '../../tournaments/TournamentTabs';
import { CLUB_LIST_TITLE } from '../../../shared/clubs/club-list-title';
import ExternalLink from '../../../ui/ExternalLink';
import OpenAtHash from '../../../ui/OpenAtHash';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_FESTIVAL } from '../../../../catalog/sports/features';

/**
 * /club-calendar — "When and where do Northern California club teams play?" (DESIGN §34): the tournaments, league days
 * and national events of the build's data/<sport>/club-events.json, as their organizers' own pages listed them on the
 * file's `capturedAt` day, which the header prints.
 *
 * It heads with the tournaments' tab row in field hockey's build (DESIGN §74.6) and, in the others, sits under the Clubs
 * tab of the recruiting family's, lit as a club page lights it (`exact={false}`). It is a top-level route rather than /clubs/calendar because /clubs/<slug> is the club pages' family, whose prerendered
 * files are checked against the club slugs exactly (scripts/checks/lib/prerender/fixed-pages.ts). Not in the nav
 * (DESIGN §17.6); with a club season's hub, its link row leads there too. Field hockey's and volleyball's: another
 * sport's build renders it as a 404. The words that name the sport or its sources come from ../calendar-words.ts. Takes
 * the root OG card.
 *
 * Heading outline: the h1, then "Under way on <the day>", one h2 per month with an event coming up (each event an h3), "Dates not
 * announced yet", "Where club fixtures are posted", "Earlier in 2026" (the events over with no results on this site, folded) and "How this list is made".
 */
const PAGE_TITLE = 'Club calendar';

export function clubCalendarMetadata(): Metadata {
  if (!HAS_CLUB_CALENDAR || !CALENDAR_WORDS) return { title: 'Page not found' };
  const view = buildClubCalendarView();
  const description = `Northern California club ${CALENDAR_WORDS.sport} tournaments, leagues and national events for the 2026-27 club season, with links to each event’s page and where its fixtures and results are posted. As listed ${view.checkedOn}. Unofficial and incomplete.`;
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: '/club-calendar' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: '/club-calendar' },
  };
}

export function ClubCalendarPage() {
  if (!HAS_CLUB_CALENDAR || !CALENDAR_WORDS) notFound();
  const words = CALENDAR_WORDS;
  const view = buildClubCalendarView();

  return (
    <div className="pb-section-lg">
      <OpenAtHash />
      <PageHeader
        title={PAGE_TITLE}
        meta={
          <>
            <span>Northern California</span>
            <span>As listed {view.checkedOn}</span>
          </>
        }
      >
        {HAS_FESTIVAL ? <TournamentTabs current="calendar" /> : <RecruitingTabs current="clubs" exact={false} />}
      </PageHeader>

      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
        Club tournaments, leagues and the national events Northern California club teams travel to, as listed on{' '}
        {view.checkedOn}. Check an event’s own page before you go: dates and {words.places} change.
      </p>
      <ul className="sx-linkrow">
        <li>
          <Link href="#where-posted" className="sx-action">
            Where club fixtures are posted
          </Link>
        </li>
        {/* The clubs are a tab of field hockey's row. */}
        {HAS_FESTIVAL ? null : (
          <li>
            <Link href="/clubs" prefetch={false} className="sx-action">
              {CLUB_LIST_TITLE}
            </Link>
          </li>
        )}
        {/* By the hub's existence, not by the home switch: after August, when the header link and the More row are
            gone, this is the link that keeps /club-season reachable from the site (DESIGN §40). */}
        {HAS_CLUB_HUB ? (
          <li>
            <Link href="/club-season" prefetch={false} className="sx-action">
              {NAV_LABELS.clubSeason}
            </Link>
          </li>
        ) : null}
      </ul>

      {view.underway.length > 0 ? (
        <section aria-labelledby="under-way" className="sx-section">
          <SectionHeader id="under-way" kicker={`Under way on ${view.checkedOn}`} />
          <ClubEventList events={view.underway} />
        </section>
      ) : null}

      {view.months.map((month) => (
        <section key={month.id} aria-labelledby={`month-${month.id}`} className="sx-section">
          <SectionHeader id={`month-${month.id}`} kicker={month.heading} meta={plural(month.events.length, 'event')} />
          <ClubEventList events={month.events} />
        </section>
      ))}

      {view.undated.length > 0 ? (
        <section aria-labelledby="not-announced" className="sx-section">
          <SectionHeader id="not-announced" kicker="Dates not announced yet" meta={plural(view.undated.length, 'event')} />
          <p className="sx-note max-w-prose">
            Events held every year whose next dates were not posted on {view.checkedOn}. Each says when it usually runs
            and when it was last held.
          </p>
          <ClubEventList events={view.undated} />
        </section>
      ) : null}

      <section aria-labelledby="where-posted" className="sx-section">
        <SectionHeader id="where-posted" kicker="Where club fixtures are posted" />
        <p className="sx-note max-w-prose">
          No one site lists every club game. These pages are where Northern California’s club events and their
          schedules appear first.
        </p>
        <ul className="m-0 list-none p-0">
          {view.resources.map((r) => (
            <li key={r.id} id={`posted-${r.id}`} className="min-w-0 border-b border-hairline py-3">
              <h3 className="m-0 text-body font-semibold text-ink">{r.name}</h3>
              <p className="m-0 text-cell text-ink-2">{r.organizer}</p>
              <p className="mt-1 mb-0 max-w-prose text-cell text-ink">{r.what}</p>
              <ul className="sx-linkrow">
                <li>
                  <ExternalLink href={r.href} className="sx-action whitespace-normal">
                    <span>
                      <span className="sr-only">{r.name}: </span>
                      Open the page
                    </span>
                  </ExternalLink>
                </li>
                {r.feed ? (
                  <li>
                    <ExternalLink href={r.feed} className="sx-action whitespace-normal">
                      <span>
                        <span className="sr-only">{r.name}: </span>
                        Calendar feed
                      </span>
                    </ExternalLink>
                  </li>
                ) : null}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {view.earlier.length > 0 ? (
        <section aria-labelledby="earlier" className="sx-section">
          <SectionHeader id="earlier" kicker="Earlier in 2026" />
          <details className="sx-disclosure">
            <summary>{plural(view.earlier.length, 'event')} over by {view.checkedOn}</summary>
            <ClubEventList events={view.earlier} />
          </details>
        </section>
      ) : null}

      <section aria-labelledby="how-made" className="sx-section">
        <SectionHeader id="how-made" kicker="How this list is made" />
        <div className="max-w-prose text-body text-ink-2">
          <p className="mt-0">
            Every event here was read from {words.readFrom} on {view.checkedOn}. A club is named on an event only when
            its own page or the event’s schedule lists it. This list is not updated with each change, so trust the
            event’s own page.
          </p>
          <p className="mb-0">
            Know of an event that is missing, or a date that has changed?{' '}
            <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}
