import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import PageHeader from '../../../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { FESTIVAL_EVENTS } from '../../../../../domain/tournaments/live-events';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import TeamCard from '../TeamCard';
import { buildFestivalFollowCss } from '../event-follow-css';
import { buildNitqSeasonView, type NitqSiteCardModel, type NitqWeekendModel } from '../nitq-season-view';

/**
 * /nitq — the National Indoor Tournament Qualifier season (DESIGN §49.8; owner ask, 2026-12-20: "I want the NITQ page
 * to continue to track the qualifiers through each weekend"). USA Field Hockey's fourteen regional qualifiers, Dec 12
 * to Jan 18, each send 12 U-16 and 12 U-19 teams to the NIT in February; the reader's question changes each weekend
 * (how is this weekend going?) and grows across the season (who is in?), so the page answers both:
 *
 * - the status line: which weekend, how many sites played, how many of the NIT's places are decided;
 * - "This weekend" (or "Last weekend"), then "Next": each site with its status and how many it has sent on, and a
 *   link to its pages (/nitq/<site>: the festival family's hub, schedule, divisions, clubs and teams);
 * - "Qualified for the NIT": every team so far, by age group, then by site in the order played, each site marked
 *   Official once USA Field Hockey lists it, a followed team starred;
 * - "California teams": every California club's team at any site, its card as on the site's hub;
 * - "Sites": the whole host table with each site's status;
 * - "About these results".
 *
 * Heading outline: h1 → h2 This/Last weekend (→ h3 per site) → h2 Next (→ h3 per site) → h2 Qualified for the NIT (→ h3
 * per age group → h4 per site) → h2 California teams (→ h3 per site → h4 per team) → h2 Sites → h2 About these results.
 * Static: a refresh's commit rebuilds it. Field hockey's alone. Takes the root OG card.
 */
export function nitqSeasonMetadata(): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const view = buildNitqSeasonView();
  const title = view.title;
  const description = `USA Field Hockey’s ${view.sites.length} National Indoor Tournament Qualifiers, ${view.meta.split(' · ').at(-1)}: every site’s scores, pool tables and crossovers from TourneyMachine, and the teams that have qualified for the NIT so far (${view.filled} of ${view.places}). Unofficial.`;
  const base = FESTIVAL_EVENTS.nitq.base;
  return {
    title,
    description,
    alternates: { canonical: base },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: base },
  };
}

export function NitqSeasonPage() {
  if (!HAS_FESTIVAL) notFound();
  const view = buildNitqSeasonView();
  const marks = buildFestivalFollowCss(view.slugs, { event: 'nitq' });
  return (
    <div className="pb-section-lg">
      <style dangerouslySetInnerHTML={{ __html: marks }} />
      <PageHeader title={view.title} meta={view.meta} />
      <p className="mt-3 mb-0 text-body font-semibold text-ink">{view.status}</p>

      {view.current ? <Weekend id="weekend" weekend={view.current} /> : null}
      {view.next ? <Weekend id="next" weekend={view.next} /> : null}

      <section aria-labelledby="qualified" className="sx-section">
        <SectionHeader
          id="qualified"
          kicker="Qualified for the NIT"
          meta={`${view.filled} of ${view.places} places decided`}
          action={{ href: view.qualifiedUrl, label: 'USA Field Hockey’s list', external: true }}
        />
        <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
          Each site sends 12 teams of each age group to the National Indoor Tournament: each pool’s winner and the winner
          of each 2nd v 3rd crossover. A site is marked Official once USA Field Hockey lists its teams, a day or two after
          it plays; until then the teams are read from the results. Follow a team on its site’s pages to star it here.
        </p>
        <div className="sx-two">
          {view.ages.map((age) => (
            <div key={age.age} className="mt-2">
              <SectionHeader as="h3" strip kicker={age.name} meta={`${age.filled} of ${age.places} · NIT ${age.nit}`} />
              {age.sites.length === 0 ? (
                <p className="sx-empty mt-2">None yet.</p>
              ) : (
                age.sites.map((site) => (
                  <div key={site.slug} className="mt-3">
                    <h4 className="m-0 flex flex-wrap items-baseline gap-x-2 text-body font-semibold text-ink">
                      <Link href={site.href} prefetch={false} className="sx-link">
                        {site.place}
                      </Link>{' '}
                      <span className="text-cell font-normal text-ink-2">
                        {site.date} · {site.official ? 'Official' : 'From the results'}
                        {site.decided.startsWith('12 of') ? null : ` · ${site.decided} decided`}
                      </span>
                    </h4>
                    <ul className="m-0 grid list-none grid-cols-1 gap-x-4 p-0 sm:grid-cols-2">
                      {site.teams.map((team) => (
                        <li key={team.id} className="min-w-0 border-t border-hairline py-1 text-cell">
                          <span data-fest-team={team.slug}>
                            <Link href={team.href} prefetch={false} className="sx-link">
                              {team.name}
                            </Link>
                            <span className="sx-pin-note" hidden>
                              {' Following '}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
        <p className="sx-note">
          A site not marked Official is unofficial until USA Field Hockey posts it on its{' '}
          <ExternalLink href={view.qualifiedUrl} arrow={false}>
            qualified teams page
          </ExternalLink>
          .
        </p>
      </section>

      {view.california.length > 0 ? (
        <section aria-labelledby="california" className="sx-section">
          <SectionHeader id="california" kicker="California teams" />
          {view.california.map((site) => (
            <div key={site.slug} className="mt-4">
              <SectionHeader as="h3" strip kicker={site.place} meta={site.dates} action={{ href: site.href, label: 'Site results' }} />
              <ul className="m-0 list-none p-0">
                {site.cards.map((card) => (
                  <TeamCard key={card.team.id} card={card} as="h4" />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="sites" className="sx-section">
        <SectionHeader id="sites" kicker="Sites" meta={`${view.sites.length} qualifiers`} action={{ href: view.infoUrl, label: 'USA Field Hockey’s page', external: true }} />
        <ul className="m-0 list-none p-0">
          {view.sites.map((site) => (
            <li key={site.slug} className="flex flex-wrap items-baseline gap-x-3 border-t border-hairline py-2 first:border-t-0">
              <span className="w-24 shrink-0 text-cell text-ink-2">{site.dates}</span>{' '}
              {site.href ? (
                <Link href={site.href} prefetch={false} className="sx-action font-semibold">
                  {site.place}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{site.place}</span>
              )}{' '}
              <span className="text-cell text-ink-2">{[site.venue, site.ages].filter(Boolean).join(' · ')}</span>{' '}
              <span className="ml-auto text-cell text-ink-2">{siteStatus(site)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          <p className="m-0">
            The <ExternalLink href={view.infoUrl}>National Indoor Tournament Qualifiers</ExternalLink> are USA Field
            Hockey’s regional indoor tournaments for U-16 and U-19 girls’ teams; the top 12 of each age group at each site
            go to the National Indoor Tournament in February. Each site’s scores and pool tables come from its results on
            TourneyMachine, where USA Field Hockey posts them, and appear here once its schedule is posted. Times are
            Eastern (ET), with Pacific (PT) beside each.
          </p>
          <p className="m-0">
            While a site’s games are on, new scores are checked for every 10 minutes; a new site’s schedule is looked for
            every day. Scores are often entered late, and these results are unofficial.
          </p>
          <p className="m-0">
            See a wrong score or a team under the wrong club? <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}

/** The sites table's status words: 'Final · 24 qualified', a site's own status line, or 'Schedule not posted yet'. */
function siteStatus(site: NitqSiteCardModel): string {
  if (site.state === 'final') return `Final${site.official ? ' · Official list' : ''}`;
  return site.status;
}

function Weekend({ id, weekend }: { id: string; weekend: NitqWeekendModel }) {
  return (
    <section aria-labelledby={id} className="sx-section">
      <SectionHeader id={id} kicker={weekend.heading} meta={weekend.dates} />
      <ul className="m-0 list-none p-0">
        {weekend.sites.map((site) => (
          <li key={site.slug} className="border-t border-hairline py-3 first:border-t-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h3 className="m-0 text-lead text-ink">
                {site.href ? (
                  <Link href={site.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                    {site.place}
                  </Link>
                ) : (
                  site.place
                )}
              </h3>{' '}
              <span className="text-cell text-ink-2">{[site.venue, site.dates, site.ages].filter(Boolean).join(' · ')}</span>
            </div>
            <p className="m-0 text-cell text-ink">{site.status}</p>
            {site.qualified ? (
              <p className="m-0 text-cell text-ink-2">
                {site.qualified}
                {site.official ? ' · Official' : ''}
              </p>
            ) : null}
            {site.href ? (
              <ul className="sx-linkrow mt-1 text-cell">
                <li>
                  <Link href={site.href} prefetch={false} className="sx-action">
                    Results<span className="sr-only"> — {site.place}</span>
                  </Link>
                </li>
                <li>
                  <Link href={`${site.href}/schedule`} prefetch={false} className="sx-action">
                    Schedule<span className="sr-only"> — {site.place}</span>
                  </Link>
                </li>
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default NitqSeasonPage;
