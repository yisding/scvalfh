import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { buildHubView } from '../../components/past-results/past-results-view';
import LocalTeamList from '../../components/past-results/LocalTeamList';
import PageHeader from '../../components/layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../components/layout/site';
import RecruitingTabs from '../../components/recruiting/RecruitingTabs';
import ExternalLink from '../../components/ui/ExternalLink';
import SectionHeader from '../../components/ui/SectionHeader';
import { plural } from '../../components/words/plural';
import { dateWithYear } from '../../lib/format';
import { getPastEditions, getPastMissing } from '../../lib/past-results/past-results';
import { HAS_CLUB_RESULTS } from '../../lib/sports/current';

const PAGE_TITLE = 'Last season’s club results';

/**
 * /club-results — "How did last year's edition go, and how did our club do?" (DESIGN §44).
 *
 * The hub of last season's results: every archived edition of data/field-hockey/past-results/, grouped by where it
 * is played (Northern California, Southern California, the national events), newest first in each, each with its
 * dates, its size, its champions, the teams of clubs on this site and how they finished, and the link to this year's
 * edition; then the clubs with teams in the archive, each linked to its club page's results; then the events whose
 * last edition published no results we could find, with the pages we read; then how the results were gathered.
 *
 * Heading outline: h1 → h2 per region (→ h3 per edition) → h2 By club → h2 No results found → h2 How these results
 * were gathered. Under the Clubs tab of the recruiting family's tab row, as /club-calendar is. Field hockey's alone
 * (HAS_CLUB_RESULTS): another sport's build renders a 404. Takes the root OG card. No client component.
 */
export function generateMetadata(): Metadata {
  if (!HAS_CLUB_RESULTS) return { title: 'Page not found' };
  const view = buildHubView(getPastEditions(), getPastMissing().events);
  const description = `Results of the 2025-26 club field hockey tournaments and national events Northern California club teams played in: ${plural(view.editionCount, 'event')}, with every division’s pool tables, scores and champions. Unofficial.`;
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: '/club-results' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: '/club-results' },
  };
}

export default function ClubResultsPage() {
  if (!HAS_CLUB_RESULTS) notFound();
  const view = buildHubView(getPastEditions(), getPastMissing().events);

  return (
    <div className="pb-section-lg">
      <PageHeader
        title={PAGE_TITLE}
        meta={
          <>
            <span>2025-26 club season</span>
            {view.capturedOn ? <span>Read {dateWithYear(view.capturedOn)}</span> : null}
          </>
        }
      >
        <RecruitingTabs current="clubs" exact={false} />
      </PageHeader>

      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
        The last edition of each club tournament and national event on the club calendar, as its organizer published the
        results: pool tables, scores and champions, and how the teams of the clubs on this site did. Find your club below,
        or open an event to see every division.
      </p>
      <ul className="sx-linkrow">
        {view.regions.map((r) => (
          <li key={r.id}>
            <a href={`#${r.id}`} className="sx-action">
              {r.heading}
            </a>
          </li>
        ))}
        {view.clubs.length > 0 ? (
          <li>
            <a href="#by-club" className="sx-action">
              By club
            </a>
          </li>
        ) : null}
        <li>
          <Link href="/club-calendar" prefetch={false} className="sx-action">
            Club calendar
          </Link>
        </li>
      </ul>

      {view.regions.map((region) => (
        <section key={region.id} aria-labelledby={region.id} className="sx-section">
          <SectionHeader id={region.id} kicker={region.heading} meta={plural(region.editions.length, 'event')} />
          <ul className="m-0 list-none p-0">
            {region.editions.map((e) => (
              <li key={e.id} id={e.id} className="min-w-0 scroll-mt-24 border-b border-hairline py-3">
                <h3 className="m-0 text-body font-semibold">
                  <Link href={e.href} prefetch={false} className="inline-flex min-h-6 items-center">
                    {e.name}
                  </Link>
                </h3>
                <p className="m-0 flex flex-wrap gap-x-3 text-cell text-ink">
                  <span>{e.when}</span> {e.place ? <span>{e.place}</span> : null}
                </p>
                <p className="m-0 text-cell text-ink-2">
                  {e.counts} · Run by {e.organizer}
                </p>
                {e.champions.length > 0 ? (
                  <p className="mt-1 mb-0 max-w-prose text-cell text-ink">
                    <span className="font-semibold">{e.champions.length === 1 ? 'Champion' : 'Champions'}: </span>
                    {e.champions.map((c, i) => (
                      <span key={c.division}>
                        {i > 0 ? '; ' : null}
                        {e.champions.length === 1 && c.division === e.name ? c.team : `${c.division}, ${c.team}`}
                      </span>
                    ))}
                  </p>
                ) : null}
                {e.local.length > 0 ? (
                  <div className="mt-1">
                    <LocalTeamList teams={e.local} />
                  </div>
                ) : null}
                <ul className="sx-linkrow">
                  <li>
                    <Link href={e.href} prefetch={false} className="sx-action whitespace-normal">
                      <span>
                        <span className="sr-only">{e.name}: </span>
                        Every division
                      </span>
                    </Link>
                  </li>
                  {e.next ? (
                    <li>
                      <Link href={e.next.href} prefetch={false} className="sx-action whitespace-normal">
                        <span>
                          <span className="sr-only">{e.name}: </span>
                          {e.next.label}
                        </span>
                      </Link>
                    </li>
                  ) : null}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {view.clubs.length > 0 ? (
        <section aria-labelledby="by-club" className="sx-section">
          <SectionHeader id="by-club" kicker="By club" meta={plural(view.clubs.length, 'club')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            Each club’s page lists its teams’ results from these events, with their records and finishes.
          </p>
          <ul className="sx-auto m-0 list-none p-0">
            {view.clubs.map((c) => (
              <li key={c.slug} className="min-w-0 border-b border-hairline py-1.5">
                <Link href={`${c.href}#last-season`} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                  {c.name}
                </Link>{' '}
                <span className="block text-cell text-ink-2">
                  {plural(c.teams, 'team')} at {plural(c.events, 'event')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.missing.length > 0 ? (
        <section aria-labelledby="not-found" className="sx-section">
          <SectionHeader id="not-found" kicker="No results found" meta={plural(view.missing.length, 'event')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            Events whose last edition published no results we could find on {dateWithYear(getPastMissing().checkedOn)},
            with the pages we read. If you know where they are, please tell us.
          </p>
          <ul className="m-0 list-none p-0">
            {view.missing.map((m) => (
              <li key={m.series} className="min-w-0 border-b border-hairline py-3">
                <h3 className="m-0 text-body font-semibold text-ink">{m.name}</h3>
                {m.when ? <p className="m-0 text-cell text-ink">{m.when}</p> : null}
                <p className="mt-1 mb-0 max-w-prose text-cell text-ink-2">{m.note}</p>
                <p className="m-0 text-cell text-ink-2">
                  Looked at:{' '}
                  {m.looked.map((l, i) => (
                    <span key={l.url}>
                      {i > 0 ? ' · ' : null}
                      <ExternalLink href={l.url}>
                        <span>
                          <span className="sr-only">{m.name}: </span>
                          {l.what}
                        </span>
                      </ExternalLink>
                    </span>
                  ))}
                </p>
                {m.next ? (
                  <ul className="sx-linkrow">
                    <li>
                      <Link href={m.next.href} prefetch={false} className="sx-action whitespace-normal">
                        <span>
                          <span className="sr-only">{m.name}: </span>
                          {m.next.label}
                        </span>
                      </Link>
                    </li>
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="how-made" className="sx-section">
        <SectionHeader id="how-made" kicker="How these results were gathered" />
        <div className="max-w-prose text-body text-ink-2">
          <p className="mt-0">
            Each event’s results were read from where its organizer published them: TourneyMachine’s results pages for the
            national events, and for the Northern California tournaments the tournament’s own site, a club’s page or the
            organizer’s write-up. Each event’s page names its sources. Nothing is from social media, and nothing is
            filled in: a table or score the source did not print is not here.
          </p>
          <p className="mt-0">
            A team is shown as a club’s only when a source ties it to the club. A team’s players are listed only where an
            organizer, a club or a report published its roster, and only in divisions of high school age and older (U14
            and up): a name and a shirt number, nothing else. No U12 or younger player is listed.
          </p>
          <p className="mb-0">
            Spot a mistake, or know where a missing event’s results are?{' '}
            <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}
