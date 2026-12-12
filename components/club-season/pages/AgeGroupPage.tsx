import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { OG_BASE, ROOT_OG_IMAGE } from '../../layout/site';
import SectionHeader from '../../ui/SectionHeader';
import { plural } from '../../words/plural';
import { LeagueHead, StandingsTable } from '../league/LeagueParts';
import { buildAgeGroupView } from '../league-view';

/**
 * /club-season/<season>/<key>/<age group> — one age group of an NCVA league (DESIGN §41): the NCVA's season standings,
 * then the age group's rounds, each linking its own page (/club-season/<season>/<key>/<age group>/<round>), where its
 * groups, pools and brackets are. The rounds are pages of their own because one page holding all of an age group's
 * matches (the 14s: 1,695) is several times the size of the largest page the site builds (DESIGN §41.2).
 *
 * Heading outline: h1 (the age group) → h2 Standings → h2 Rounds. Takes the root OG card. Volleyball's alone
 * (HAS_CLUB_LEAGUE): every other build has no params and 404s.
 */
export function ageGroupMetadata(season: string, key: string, ageGroup: string): Metadata {
  const view = buildAgeGroupView(season, key, ageGroup);
  // No notFound() here: the page itself 404s (the club page's pattern).
  if (!view) return { title: 'Page not found' };
  const title = `${view.title}, ${view.event}`;
  // What the page has: standings and results where the NCVA has published them, and only then (DESIGN §41.3).
  // The count is of the matches with a result (`resultCount`), not every match of the public rounds (`matchCount`).
  const description =
    view.standings.length > 0 && view.resultCount > 0
      ? `${view.title} in the ${view.event}: the NCVA’s season standings for ${plural(view.teamCount, 'team')} and ${plural(view.rounds.length, 'round')} of pools and brackets, ${plural(view.resultCount, 'match', 'matches')} with results. Unofficial.`
      : `${view.title} in the ${view.event}: ${plural(view.teamCount, 'team')} and ${plural(view.rounds.length, 'round')}${view.resultCount > 0 ? `, ${plural(view.resultCount, 'match', 'matches')} with results` : ''}; ${view.standings.length > 0 ? 'the NCVA’s season standings' : 'no standings'}. Unofficial.`;
  const url = `/club-season/${season}/${key}/${ageGroup}`;
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

export function AgeGroupPage({ season, keyParam, ageGroup }: { season: string; keyParam: string; ageGroup: string }) {
  const view = buildAgeGroupView(season, keyParam, ageGroup);
  if (!view) notFound();
  return (
    <div className="pb-section-lg">
      <LeagueHead
        title={view.title}
        meta={view.dates ? `${view.event} · ${view.dates}` : view.event}
        crumbs={[{ label: 'Club season', href: '/club-season' }]}
        stamp={view.stamp}
      />

      <section aria-labelledby="standings" className="sx-section">
        <SectionHeader id="standings" kicker="Standings" meta={view.standings.length > 0 ? plural(view.standings.length, 'team') : undefined} />
        {view.noStandings ? (
          <p className="sx-empty max-w-prose">{view.noStandings}</p>
        ) : (
          <>
            <p className="sx-note mt-0 mb-2 max-w-prose">
              The NCVA’s order, with each place, finish and league score as the NCVA gives it. Under each round, the
              team’s finish{view.hasScore ? ' and the league points it earned there' : ''}.
            </p>
            <StandingsTable caption={`${view.title} standings, in the NCVA’s order`} columns={view.columns} rows={view.standings} hasScore={view.hasScore} />
          </>
        )}
      </section>

      <section aria-labelledby="rounds" className="sx-section">
        <SectionHeader id="rounds" kicker="Rounds" meta={plural(view.rounds.length, 'round')} />
        <ol className="m-0 list-none p-0">
          {view.rounds.map((r) => (
            <li key={r.key} className="border-b border-hairline py-2">
              {r.href ? (
                <Link href={r.href} prefetch={false} className="sx-link text-body font-semibold">
                  {r.name}
                </Link>
              ) : (
                <span className="text-body font-semibold text-ink">{r.name}</span>
              )}{' '}
              <span className="block text-cell text-ink-2">
                {r.standingsRound ? 'League round · ' : null}
                {r.summary}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default AgeGroupPage;
