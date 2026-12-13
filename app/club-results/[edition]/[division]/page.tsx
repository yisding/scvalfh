import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { buildDivisionView, divisionHref, editionHref } from '../../../../components/past-results/past-results-view';
import LocalTeamList from '../../../../components/past-results/LocalTeamList';
import PastGameList from '../../../../components/past-results/PastGameList';
import PastPoolTable from '../../../../components/past-results/PastPoolTable';
import PageHeader from '../../../../components/layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../components/layout/site';
import ExternalLink from '../../../../components/ui/ExternalLink';
import SectionHeader from '../../../../components/ui/SectionHeader';
import { plural } from '../../../../components/words/plural';
import { getPastDivision, getPastEditions } from '../../../../lib/past-results/past-results';
import { HAS_CLUB_RESULTS } from '../../../../lib/sports/current';

/**
 * /club-results/[edition]/[division] — one division of a finished edition (DESIGN §44): its champion and any other
 * place the source states, the teams of clubs on this site, the pool tables (each row its team's anchor, the target
 * of a club page's link), the teams in no table, and every game by day.
 *
 * Heading outline: h1 → h2 the clubs' teams (when any) → h2 Pools (→ h3 per pool) → h2 Teams (teams in no pool table,
 * when any) → h2 Games (→ h3 per day) → h2 Rosters (when any were published, DESIGN §45; → h3 per team, its anchor the
 * target of a club page's "Roster" link). Every division is prerendered (`dynamicParams = false`); field hockey's alone.
 * Takes the root OG card. No client component: the game rows' names are in-page links.
 */
export const dynamicParams = false;

export function generateStaticParams(): { edition: string; division: string }[] {
  if (!HAS_CLUB_RESULTS) return [];
  return getPastEditions().flatMap((e) => e.divisions.map((d) => ({ edition: e.id, division: d.slug })));
}

export async function generateMetadata({ params }: PageProps<'/club-results/[edition]/[division]'>): Promise<Metadata> {
  const { edition, division } = await params;
  const found = HAS_CLUB_RESULTS ? getPastDivision(edition, division) : undefined;
  if (!found) return { title: 'Page not found' };
  const { edition: e, division: d } = found;
  const title = `${d.name} · ${e.name}`;
  const parts = [plural(d.teams.length, 'team')];
  if (d.pools.length > 0) parts.push(plural(d.pools.length, 'pool'));
  if (d.games.length > 0) parts.push(plural(d.games.length, 'game'));
  const description = `${d.name} results of the ${e.name}: ${parts.join(', ')}, as ${e.organizer} published them. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: divisionHref(e, d) },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: divisionHref(e, d) },
  };
}

export default async function Page({ params }: PageProps<'/club-results/[edition]/[division]'>) {
  if (!HAS_CLUB_RESULTS) notFound();
  const { edition, division } = await params;
  const found = getPastDivision(edition, division);
  if (!found) notFound();
  const view = buildDivisionView(found.edition, found.division);
  const { edition: e, division: d } = view;

  return (
    <div className="pb-section-lg">
      <PageHeader
        title={d.name}
        meta={
          <>
            <span>{e.name}</span>
            <span>{view.when}</span>
            {d.format ? <span>{d.format}</span> : null}
          </>
        }
      />
      {view.placements.length > 0 ? (
        <ul className="mt-4 mb-0 list-none p-0">
          {view.placements.map((p) => (
            <li key={p.place} className="text-body text-ink">
              <span className="font-semibold">{p.place}:</span> <a href={p.href.slice(p.href.indexOf('#'))}>{p.team}</a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 mb-0 text-body text-ink-2">The source names no champion for this division.</p>
      )}
      {d.note ? <p className="mt-2 mb-0 max-w-prose text-cell text-ink-2">{d.note}</p> : null}
      <ul className="sx-linkrow">
        <li>
          <Link href={editionHref(e)} prefetch={false} className="sx-action whitespace-normal">
            {e.name}: every division
          </Link>
        </li>
        {e.resultsUrl ? (
          <li>
            <ExternalLink href={e.resultsUrl} className="sx-action whitespace-normal">
              The results as published
            </ExternalLink>
          </li>
        ) : null}
        {view.rosters.length > 0 ? (
          <li>
            <a href="#rosters" className="sx-action">
              Rosters
            </a>
          </li>
        ) : null}
      </ul>

      {view.local.length > 0 ? (
        <section aria-labelledby="clubs-teams" className="sx-section">
          <SectionHeader id="clubs-teams" kicker="Teams of clubs on this site" meta={plural(view.local.length, 'team')} />
          <LocalTeamList teams={view.local} showDivision={false} />
        </section>
      ) : null}

      {view.pools.length > 0 ? (
        <section aria-labelledby="pools" className="sx-section">
          <SectionHeader id="pools" kicker="Pools" meta={plural(view.pools.length, 'pool')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            As the source ranks them; a shared rank (=2) marks teams level on every figure shown.
          </p>
          {view.pools.map((p) => (
            <div key={p.name} className="mt-4">
              <h3 className="m-0 mb-1 text-body font-semibold text-ink">{p.name}</h3>
              <PastPoolTable name={p.name} division={d.name} rows={p.rows} />
            </div>
          ))}
        </section>
      ) : null}

      {view.otherTeams.length > 0 ? (
        <section aria-labelledby="teams" className="sx-section">
          <SectionHeader
            id="teams"
            kicker={view.pools.length > 0 ? 'Teams in no pool table' : 'Teams'}
            meta={plural(view.otherTeams.length, 'team')}
          />
          <ul className="m-0 list-none p-0">
            {view.otherTeams.map((t) => (
              <li key={t.key} id={t.anchor} className="min-w-0 scroll-mt-24 border-b border-hairline py-2">
                <span className={t.club ? 'text-body font-semibold text-ink' : 'text-body text-ink'}>{t.name}</span>{' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  {t.club ? (
                    <Link href={t.club.href} prefetch={false} className="inline-flex min-h-6 items-center">
                      {t.club.name}
                    </Link>
                  ) : null}{' '}
                  {t.record ? <span>{t.record}</span> : null} {t.finish ? <span className="font-semibold text-ink">{t.finish}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.days.length > 0 || view.undated.length > 0 ? (
        <section aria-labelledby="games" className="sx-section">
          <SectionHeader id="games" kicker="Games" meta={plural(d.games.length, 'game')} />
          {view.days.map((day) => (
            <div key={day.id} className="mt-4">
              <h3 id={day.id} className="m-0 mb-1 text-body font-semibold text-ink">
                {day.heading}
              </h3>
              <PastGameList games={day.games} />
            </div>
          ))}
          {view.undated.length > 0 ? (
            <div className="mt-4">
              {view.days.length > 0 ? <h3 className="m-0 mb-1 text-body font-semibold text-ink">Day not given</h3> : null}
              <PastGameList games={view.undated} />
            </div>
          ) : null}
        </section>
      ) : null}

      {view.rosters.length > 0 ? (
        <section aria-labelledby="rosters" className="sx-section">
          <SectionHeader id="rosters" kicker="Rosters" meta={plural(view.rosters.length, 'team')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            As each team’s page, club or a report published them: the players’ names, with a shirt number where one is printed.
          </p>
          {view.rosters.map((r) => (
            <div key={r.key} id={r.anchor} className="mt-4 scroll-mt-24">
              <h3 className="m-0 text-body font-semibold text-ink">
                <a href={r.teamHref} className="inline-flex min-h-6 items-center">
                  {r.name}
                </a>
              </h3>
              <p className="m-0 text-cell text-ink-2">
                {plural(r.players.length, 'player')}
                {r.club ? (
                  <>
                    {' · '}
                    <Link href={r.club.href} prefetch={false}>
                      {r.club.name}
                    </Link>
                  </>
                ) : null}
                {' · '}
                <ExternalLink href={r.url}>
                  <span>
                    <span className="sr-only">{r.name}: </span>
                    the roster as published
                  </span>
                </ExternalLink>
              </p>
              <ol className="m-0 mt-1 list-none columns-2 gap-x-6 p-0 text-cell text-ink sm:columns-3">
                {r.players.map((p) => (
                  <li key={p.key} className="break-inside-avoid flex gap-2 py-0.5">
                    {r.numbered ? <span className="w-7 shrink-0 text-ink-2 tabular-nums">{p.number ?? ''}</span> : null}
                    {r.numbered ? ' ' : null}
                    <span className="min-w-0">{p.name}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
