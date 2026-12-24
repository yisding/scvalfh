import type { Metadata } from 'next';
import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { LeagueHead } from '../league/LeagueParts';
import { LeagueBracket } from '../league/LeagueBracket';
import { MatchList } from '../league/MatchList';
import { PoolTable } from '../league/LeagueTables';
import { buildRoundView } from '../league/round-view';

/**
 * /club-season/<season>/<key>/<age group>/<round> — one round of an age group of an NCVA league (DESIGN §41): its
 * groups in the source's order, each with its pools (a table counted from the matches, then the matches) and its
 * brackets (drawn in columns from the tracking labels). A round whose results are not public has no page; the age
 * group's page lists it with a note.
 *
 * Heading outline: h1 (the age group and the round) → h2 per group → h3 per pool or bracket strip. Takes the root OG
 * card. Volleyball's alone (HAS_CLUB_LEAGUE).
 */
export function roundMetadata(season: string, key: string, ageGroup: string, round: string): Metadata {
  const view = buildRoundView(season, key, ageGroup, round);
  if (!view) return { title: 'Page not found' };
  const title = `${view.ageGroup} ${view.round}, ${view.event}`;
  const pools = view.groups.reduce((n, g) => n + g.pools.filter((p) => p.kind === 'pool').length, 0);
  const brackets = view.groups.reduce((n, g) => n + g.pools.filter((p) => p.kind === 'bracket').length, 0);
  const description = `${view.ageGroup}, ${view.round}, in the ${view.event}: ${[pools ? plural(pools, 'pool') : null, brackets ? plural(brackets, 'bracket') : null].filter(Boolean).join(' and ')} with every match, its sets and its court. Unofficial.`;
  const url = `/club-season/${season}/${key}/${ageGroup}/${round}`;
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

export function RoundPage({ season, keyParam, ageGroup, round }: { season: string; keyParam: string; ageGroup: string; round: string }) {
  const view = buildRoundView(season, keyParam, ageGroup, round);
  if (!view) notFound();
  return (
    <div className="pb-section-lg">
      <LeagueHead
        title={`${view.ageGroup}, ${view.round}`}
        meta={
          view.days.length > 0 ? (
            <>
              {view.event} ·{' '}
              {view.days.map((d, i) => (
                <Fragment key={d.href}>
                  {i > 0 ? ' and ' : null}
                  <Link href={d.href} prefetch={false} className="sx-link">
                    {d.heading}
                  </Link>
                </Fragment>
              ))}
            </>
          ) : (
            view.event
          )
        }
        crumbs={[
          { label: 'Club season', href: '/club-season' },
          { label: `${view.ageGroup} standings and rounds`, href: view.ageGroupHref },
        ]}
        stamp={view.stamp}
      />
      {view.groups.length > 1 ? (
        <nav aria-label="Groups" className="sx-print-hide mt-3">
          <ul className="sx-linkrow">
            {view.groups.map((g) => (
              <li key={g.key}>
                <a href={`#${g.anchor}`} className="sx-action whitespace-normal">
                  {g.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <p className="sx-note max-w-prose">
        Times Pacific. A pool’s wins, losses and sets are counted from its matches; its order of finish shows only where
        the NCVA’s later seats state it. Brackets are drawn from the NCVA’s match labels.
      </p>

      {view.groups.map((g) => (
        <section key={g.key} aria-labelledby={g.anchor} className="sx-section">
          <SectionHeader id={g.anchor} kicker={g.name} meta={g.meta} />
          {g.pools.length === 0 ? <p className="sx-empty max-w-prose">No pool or bracket is posted for this group.</p> : null}
          {g.pools.map((p) => (
            <div key={p.key} className="mt-4">
              <SectionHeader strip id={p.anchor} kicker={p.name} meta={p.kind === 'pool' ? plural(p.matches.length, 'match', 'matches') : (p.note ?? undefined)} />
              {p.kind === 'pool' ? (
                <>
                  <PoolTable pool={p} caption={`${view.ageGroup} ${view.round}, ${g.name}, ${p.name}: ${p.note}`} />
                  <MatchList matches={p.matches} />
                </>
              ) : (
                <LeagueBracket bracket={p} label={`${g.name}, ${p.name}`} />
              )}
            </div>
          ))}
        </section>
      ))}

      {view.prev || view.next ? (
        <nav aria-label="Other rounds" className="sx-print-hide sx-section">
          <ul className="sx-linkrow">
            {view.prev ? (
              <li>
                <Link href={view.prev.href} prefetch={false} className="sx-action whitespace-normal">
                  Earlier round: {view.prev.name}
                </Link>
              </li>
            ) : null}
            {view.next ? (
              <li>
                <Link href={view.next.href} prefetch={false} className="sx-action whitespace-normal">
                  Next round: {view.next.name}
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

export default RoundPage;
