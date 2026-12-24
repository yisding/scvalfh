import Link from 'next/link';

import { DATA_CORRECTIONS_URL } from '../../../metadata/site';
import LocalTeamList from '../archive/LocalTeamList';
import type { HubView } from '../archive/past-results-view';
import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import { dateWithYear } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import { getPastMissing } from '../../../../store/tournaments/past-results';
import type { ArchiveSeriesGroup } from './tournaments-view';

/**
 * The archive's part of the tournaments index (DESIGN §44, §58.3), what /club-results showed until it moved here: last
 * season's editions by where they are played (Northern California, Southern California, the national events), newest
 * first in each, each with its dates, its size, its champions, the teams of clubs on this site and how they finished,
 * and its divisions' links; the clubs with teams in it, each linked to its club page's results; the events whose last
 * edition published no results we could find; how the results were gathered. Then (MoreResultsSection) the
 * ranking-results editions, a compact list by series.
 *
 * Anchors kept from /club-results: each region's id ('norcal'), each edition's file id ('cal-cup-2026'), 'by-club',
 * 'not-found', 'how-made'.
 */
export function ArchiveIndexSections({ view }: { view: HubView }) {
  return (
    <>
      <section aria-labelledby="last-season" className="sx-section">
        <SectionHeader id="last-season" kicker="Last season" meta={plural(view.editionCount, 'event')} />
        <p className="mt-0 max-w-prose text-body text-ink-2">
          The last edition of each club tournament and national event on the club calendar, as its organizer published
          the results: pool tables, scores and champions, and how the teams of the clubs on this site did.
          {view.capturedOn ? ` Read ${dateWithYear(view.capturedOn)}.` : null}
        </p>
        {view.regions.map((region) => (
          <div key={region.id} className="mt-4">
            <h3 id={region.id} className="m-0 scroll-mt-24 text-body font-semibold text-ink-2">
              {region.heading} <span className="font-normal">· {plural(region.editions.length, 'event')}</span>
            </h3>
            <ul className="m-0 list-none p-0">
              {region.editions.map((e) => (
                <li key={e.id} id={e.id} className="min-w-0 scroll-mt-24 border-b border-hairline py-3">
                  <h4 className="m-0 text-body font-semibold">
                    <Link href={e.href} prefetch={false} className="inline-flex min-h-6 items-center">
                      {e.name}
                    </Link>
                  </h4>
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
          </div>
        ))}
      </section>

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
            Each event’s results were read from where its organizer published them, and each event’s page names its
            sources. A table or score the source did not print is not here.
          </p>
          <p className="mt-0">
            A team is shown as a club’s only when a source ties it to the club. Players are listed, by name and shirt
            number only, where a roster was published, and only in U14 and older divisions.
          </p>
          <p className="mb-0">
            Spot a mistake, or know where a missing event’s results are?{' '}
            <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </>
  );
}

/** The ranking-results editions (DESIGN §50, §58.3): each series' name, linked to its page, and its editions' years. */
export function MoreResultsSection({ groups }: { groups: readonly ArchiveSeriesGroup[] }) {
  const n = groups.reduce((k, g) => k + g.editions.length, 0);
  return (
    <section aria-labelledby="more-results" className="sx-section">
      <SectionHeader id="more-results" kicker="More results" meta={plural(n, 'edition')} />
      <p className="mt-0 max-w-prose text-cell text-ink-2">
        USA Field Hockey’s regional club championships, indoor qualifiers and festivals, Junior Premier Hockey’s leagues,
        clubs’ own tournaments and earlier editions of the events above, as TourneyMachine and the leagues’ results site
        published them: scores, pool tables and the places the source names. Their teams are not tied to the clubs on
        this site.
      </p>
      <ul className="m-0 list-none p-0">
        {groups.map((g) => (
          <li key={g.series} className="min-w-0 border-b border-hairline py-2">
            <h3 className="m-0 text-body font-semibold">
              <Link href={g.href} prefetch={false} className="inline-flex min-h-6 items-center">
                {g.name}
              </Link>
            </h3>
            <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 text-cell">
              {g.editions.map((e) => (
                <li key={e.path}>
                  <Link href={e.path} prefetch={false} className="inline-flex min-h-6 items-center">
                    <span>
                      <span className="sr-only">{g.name}: </span>
                      {e.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
