import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { plural } from '../../../../../core/words';
import PageHeader from '../../../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import ClubTeamRows from '../ClubTeamRows';
import { FESTIVAL_EVENTS } from '../../../../../domain/tournaments/live-events';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import QualifiedTeams, { NAMES, ROW } from '../QualifiedTeams';
import { buildEventFollowCss } from '../event-follow-css';
import { buildNitqSeasonView, type NitqSiteCardModel, type NitqWeekendModel } from '../nitq-season-view';

/**
 * The National Indoor Tournament Qualifier season's page (DESIGN §49.8, §74.4). USA Field Hockey's regional qualifiers
 * send U16 and U19 teams to the NIT; the reader's question changes each weekend (how is this weekend going?)
 * and grows across the season (who is in?). So: the status line; the weekend being played, or the next one; the
 * California teams at any site; "Qualified for the NIT", by age group and then by site, the latest first, each headed by
 * its games between pool winners; every site; and "About these results".
 *
 * Heading outline: h1 → h2 This weekend / Next (→ h3 per site) → h2 California teams (→ h3 per site) → h2 Qualified for
 * the NIT (→ h3 per age group → h4 per site) → h2 All sites → h2 About these results. Static: a refresh's commit rebuilds
 * it. Field hockey's alone. Takes the root OG card.
 */
export function nitqSeasonMetadata(): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const view = buildNitqSeasonView();
  const title = view.title;
  const description = `USA Field Hockey’s ${view.sites.length} National Indoor Tournament Qualifiers, ${view.meta.split(' · ').at(-1)}: every site’s scores, pool tables and crossovers from TourneyMachine, and the teams that have qualified for the NIT so far. Unofficial.`;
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
  const marks = buildEventFollowCss(view.slugs, { event: 'nitq' });
  return (
    <div className="pb-section-lg">
      <style dangerouslySetInnerHTML={{ __html: marks }} />
      <PageHeader title={view.title} meta={view.meta} />
      <p className="mt-3 mb-0 text-body font-semibold text-ink">{view.status}</p>

      {view.weekends.map((w) => (
        <Weekend key={w.id} id={w.id} weekend={w} />
      ))}

      {view.california.length > 0 ? (
        <section aria-labelledby="california" className="sx-section">
          <SectionHeader id="california" kicker="California teams" />
          {view.california.map((site) => (
            <div key={site.slug} className="mt-4 first-of-type:mt-0">
              <h3 className="m-0 text-body font-semibold">
                <Link href={site.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                  {site.place}
                </Link>
              </h3>
              <p className="m-0 mb-1 text-cell text-ink-2">
                {site.dates} · {site.status}
              </p>
              <ClubTeamRows teams={site.teams} />
            </div>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="qualified" className="sx-section">
        <SectionHeader
          id="qualified"
          kicker="Qualified for the NIT"
          meta={view.filled > 0 ? `${plural(view.filled, 'team')} so far` : undefined}
          action={{ href: view.qualifiedUrl, label: 'USA Field Hockey’s list', external: true }}
        />
        <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
          Each site sends 12 teams of each age group to the National Indoor Tournament: each pool’s winner and the winner
          of each 2nd v 3rd crossover.{' '}
          {view.exceptions.map((s) => `${s} `)}
          A site is marked Official once USA Field Hockey lists its teams, a day or two after it plays; until then they are
          read from the results.
        </p>
        <ul className="sx-linkrow">
          {view.ages.map((age) => (
            <li key={age.age}>
              <a href={`#qualified-${age.age.toLowerCase()}`} className="sx-action">
                {age.age}
              </a>
            </li>
          ))}
        </ul>
        <div className="sx-two">
          {view.ages.map((age) => (
            <div key={age.age} className="mt-2">
              <SectionHeader as="h3" strip id={`qualified-${age.age.toLowerCase()}`} kicker={age.age} meta={`${age.filled > 0 ? `${plural(age.filled, 'team')} · ` : ''}NIT ${age.nit}`} />
              {age.filled === 0 && age.sites.length === 0 ? (
                <p className="sx-empty mt-2">None yet.</p>
              ) : (
                age.sites.map((site) => (
                  <div key={site.slug} className="mt-3">
                    <h4 className="m-0 flex flex-wrap items-baseline gap-x-2 text-body font-semibold text-ink">
                      <Link href={site.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                        {site.place}
                      </Link>{' '}
                      <span className="text-cell font-normal text-ink-2">
                        {[site.date, site.official ? 'Official' : null, site.undecided].filter(Boolean).join(' · ')}
                      </span>
                    </h4>
                    <QualifiedTeams division={site} scores={false} fold={!site.latest} />
                  </div>
                ))
              )}
              {age.lists.map((list) => (
                <div key={list.heading} className="mt-3">
                  <h4 className="m-0 flex flex-wrap items-baseline gap-x-2 text-body font-semibold text-ink">
                    {list.heading} <span className="text-cell font-normal text-ink-2">Official</span>
                  </h4>
                  <ul className={NAMES}>
                    {list.teams.map((name) => (
                      <li key={name} className={ROW}>
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sites" className="sx-section">
        <SectionHeader id="sites" kicker="All sites" meta={`${view.sites.length} qualifiers`} action={{ href: view.infoUrl, label: 'USA Field Hockey’s page', external: true }} />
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
            Hockey’s regional indoor tournaments for U16 and U19 girls’ teams. Each site’s scores and pool tables come from its results on
            TourneyMachine, where USA Field Hockey posts them, and appear here once its schedule is posted. Times are
            Eastern (ET), with Pacific (PT) beside each.
          </p>
          <p className="m-0">
            While a site’s games are on, new scores are checked for every few minutes; a new site’s schedule is looked for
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

/** A site's words in the list of every site: 'Final · Official list', else its own status line. */
function siteStatus(site: NitqSiteCardModel): string {
  return [site.status === 'Final results' ? 'Final' : site.status, site.official ? 'Official list' : null].filter(Boolean).join(' · ');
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
                    {site.state === 'scheduled' ? 'Teams and pools' : 'Results'}
                    <span className="sr-only"> — {site.place}</span>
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
