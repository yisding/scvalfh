import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import ClubEventList from '../../club-calendar/ClubEventList';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE, SITE_NAME, SITE_WORDMARK } from '../../../metadata/site';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { buildClubSeasonView } from '../club-season-view';
import { hubLeagues } from '../hub-view';
import { HubLeagueBlock, HubYourTeams } from '../league/HubParts';
import { canonicalPath } from '../../../../catalog/sports/home';
import { SPORT, SPORT_SEASON } from '../../../../catalog/sports/current';
import { HAS_CLUB_HUB } from '../../../../catalog/sports/features';

/**
 * /club-season — the club season's hub (DESIGN §40; docs/MULTI-SPORT.md, "The home page and the high school season",
 * owner, 2026-12-06). app/club-season/page.tsx renders it at its own address, and app/page.tsx renders it at `/`
 * while the build's home is the club season (src/catalog/sports/home-switch.ts SPORT_HOME); the page `/` renders is canonically
 * `/` at both its addresses (src/catalog/sports/home.ts canonicalPath). Volleyball's alone (HAS_CLUB_HUB): another build renders a
 * 404.
 *
 * Source order is reading order:
 *   - "High school season", the first block, above the fold on a phone: links to the final scores (/schedule),
 *     standings, playoffs and teams. It is the page's first `<section>` and carries `data-first`, because after the
 *     hidden h1 it is not `:first-child`;
 *   - "Your teams" (where the build has a league file): one sentence on following and "Find a club team", the finder on
 *     /club-season/your-teams; once the head script has stamped a followed team a stylesheet hides the sentence and
 *     shows "Your teams" first in the row (DESIGN §41.8, §46.1); the cards are on that page, not here;
 *   - one block per NCVA league of the page's own season (HAS_CLUB_LEAGUE; DESIGN §41.9): where it stood on the
 *     day its file was read, its next or most recent day of play, the top of each age group's standings and every day
 *     of play with a page, with the stamp and never a "Live" mark;
 *   - "Season calendar": the events of the build's club-events.json not over on the day the list was read
 *     (/club-calendar's list, never the build's clock: DESIGN §34.2), each with its `id`, so `/#<event>` works as on
 *     /club-calendar, in the short form (DESIGN §46.2): dates, sites and the event's page, with "Full details" to its
 *     entry on /club-calendar. The earlier events, where fixtures are posted and how the list is made stay there;
 *   - one block per NCVA league of another season (last season's results): below the calendar, since what is coming
 *     is what a reader opens the page for (DESIGN §46.2);
 *   - "Local clubs": the clubs based in LOCAL_REGIONS, by area, each linking its club page.
 *
 * Heading outline: the visually hidden h1 (it starts with the site name, as on every score page; the header's lit
 * item and the first section head are the visible title) → h2 High school season → h2 Your teams → h2 per NCVA league
 * of this season (→ h3 Age groups, h3 Days of play) → h2 Season calendar (→ h3 per month → h4 per event) → h2 per NCVA
 * league of another season → h2 Local clubs (→ h3 per area). Nothing on it is a client component. `/club-season` takes
 * the root OG card; `/` has the root card as its own file image (app/opengraph-image.tsx).
 */
export function clubSeasonMetadata(at: '/' | '/club-season'): Metadata {
  if (!HAS_CLUB_HUB) return { title: 'Page not found' };
  const view = buildClubSeasonView();
  const title = `Club season ${view.span}`;
  const description = `The ${view.span} ${SPORT_SEASON.gender} club ${SPORT.noun} season in Northern California: ${plural(view.eventCount, 'league and tournament', 'leagues and tournaments')} with dates and sites, ${plural(view.clubCount, 'local club')}, and the high school season’s scores and standings. Unofficial.`;
  const url = canonicalPath('/club-season');
  return {
    // Absolute, so `/` and /club-season print the same <title>: the layout's template does not apply to app/page.tsx.
    title: { absolute: `${title} — ${SITE_WORDMARK}` },
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, ...(at === '/' ? {} : ROOT_OG_IMAGE), title, description, url },
  };
}

export function ClubSeasonPage() {
  if (!HAS_CLUB_HUB) notFound();
  const view = buildClubSeasonView();
  const { calendar } = view;
  const leagues = hubLeagues(view.span);

  return (
    <div className="pb-section-lg">
      <PageHeader title={`${SITE_NAME}, club season ${view.span}`} titleHidden />

      <section aria-labelledby="high-school" className="sx-section" data-first="">
        <SectionHeader id="high-school" kicker="High school season" meta={view.highSchool.season} />
        <ul className="sx-linkrow">
          {view.highSchool.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} prefetch={false} className="sx-action">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {leagues.length > 0 ? <HubYourTeams /> : null}

      {leagues.filter((l) => l.season === view.span).map((league) => (
        <HubLeagueBlock key={league.key} league={league} />
      ))}

      <section aria-labelledby="calendar" className="sx-section">
        <SectionHeader
          id="calendar"
          kicker="Season calendar"
          meta={`As listed ${calendar.checkedOn}`}
          action={{ href: '/club-calendar', label: 'Club calendar' }}
        />
        <p className="sx-note max-w-prose">
          Dates and sites change: check an event’s own page before you go.
        </p>
        {calendar.underway.length > 0 ? (
          <div className="mt-4">
            <SectionHeader strip as="h3" id="under-way" kicker="Under way" />
            <ClubEventList events={calendar.underway} as="h4" compact />
          </div>
        ) : null}
        {calendar.months.map((month) => (
          <div key={month.id} className="mt-4">
            <SectionHeader strip as="h3" id={`month-${month.id}`} kicker={month.heading} meta={plural(month.events.length, 'event')} />
            <ClubEventList events={month.events} as="h4" compact />
          </div>
        ))}
        {calendar.undated.length > 0 ? (
          <div className="mt-4">
            <SectionHeader strip as="h3" id="not-announced" kicker="Dates not announced yet" />
            <ClubEventList events={calendar.undated} as="h4" compact />
          </div>
        ) : null}
      </section>

      {leagues.filter((l) => l.season !== view.span).map((league) => (
        <HubLeagueBlock key={league.key} league={league} />
      ))}

      <section aria-labelledby="clubs" className="sx-section">
        <SectionHeader id="clubs" kicker="Local clubs" meta={plural(view.clubCount, 'club')} action={{ href: '/clubs', label: 'All clubs' }} />
        {view.clubRegions.map((region) => (
          <div key={region.id}>
            <h3 className="mt-4 mb-0 text-lead text-ink">{region.heading}</h3>
            <ul className="sx-linkrow">
              {region.clubs.map((c) => (
                <li key={c.slug}>
                  <Link href={c.href} prefetch={false} className="sx-action whitespace-normal">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

    </div>
  );
}

export default ClubSeasonPage;
