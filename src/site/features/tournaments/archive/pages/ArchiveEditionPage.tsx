import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';

import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { dateWithYear } from '../../../../../core/dates';
import { plural } from '../../../../../core/words';
import { HAS_CLUB_RESULTS } from '../../../../../catalog/sports/features';
import type { ArchiveEdition } from '../../../../../domain/tournaments/archive-editions';
import LocalTeamList from '../LocalTeamList';
import ResultLines, { ResultSentence } from '../ResultLines';
import TeamName from '../TeamName';
import ArchiveChrome, { archiveTabs, editionAges } from './ArchiveChrome';
import DivisionBody from './DivisionBody';
import { buildDivisionView, type FirstsView } from '../division-view';
import { divisionWords, noteWords } from '../division-words';
import { buildEditionView, type EditionDivisionRow } from '../edition-view';
import { underWay } from '../under-way';
import { editionHeading } from '../../../../../store/tournaments/tournaments';

/**
 * An archived edition's page, /tournaments/<series>/<edition> (DESIGN §44, §58, §74.2): who won each division, the
 * California teams and how they finished, then where the results come from. An edition of one division is that
 * division's page (DivisionBody.tsx), with the year's other age groups as its tabs. Rendered by
 * app/tournaments/[series]/[edition]/page.tsx for an archive edition, of data/field-hockey/past-results or
 * ranking-results.
 *
 * Heading outline: h1 → h2 Results → h2 California teams (when any) → h2 About these results; with one division,
 * DivisionBody's → h2 About these results. Field hockey's alone. Takes the root OG card.
 */

/** Words with a period at the end, where an abbreviation has not put one there ('in Virginia Beach, Va.'). */
const sentence = (words: string) => (words.endsWith('.') ? words : `${words}.`);

/** Whether any division names a champion or another place, for the description. */
const placesNamed = (e: ArchiveEdition) => e.file.divisions.some((d) => d.placements.length > 0);

/** Whether any division prints a pool table: a league's page may print none (Junior Premier Hockey's, DESIGN §68.3). */
const hasPools = (e: ArchiveEdition['file']) => e.divisions.some((d) => d.pools.length > 0);

export function archiveEditionMetadata(edition: ArchiveEdition): Metadata {
  const e = edition.file;
  const view = buildEditionView(e);
  const heading = editionHeading(edition);
  // A region's tournaments of one year, one per age group, share a heading; a browser tab and a search result need the age.
  const age = editionAges(edition);
  const title = `${heading}${age ? `, ${age}` : ''} results`;
  const tables = hasPools(e);
  const what = placesNamed(edition) ? (tables ? 'pool tables, scores and champions' : 'scores and champions') : tables ? 'pool tables and scores' : 'scores';
  const description = `Results of the ${heading}, ${view.when}${e.place ? `, ${e.place}` : ''}: ${plural(e.divisions.length, 'division')}, with ${what} as ${e.organizer} published them. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: edition.path },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: edition.path },
  };
}

/** `others`: the series' other editions, newest first; `year`: the editions of this one's year, itself among them. */
export function ArchiveEditionPage({
  edition,
  others,
  year = [],
}: {
  edition: ArchiveEdition;
  others: ReadonlyArray<{ path: string; label: string }>;
  year?: readonly ArchiveEdition[];
}) {
  if (!HAS_CLUB_RESULTS) notFound();
  const e = edition.file;
  const view = buildEditionView(e);
  const tabs = archiveTabs(edition, year);
  const only = e.divisions.length === 1 ? e.divisions[0]! : null;
  const elsewhere = others.filter((o) => o.path !== view.next?.href && !tabs.some((t) => t.href === o.path));

  return (
    <div className="pb-section-lg">
      <ArchiveChrome
        edition={edition}
        title={editionHeading(edition)}
        tabs={tabs}
        current={only ? edition.path : 'overview'}
        meta={
          <>
            {e.place ? <span>{e.place}</span> : null}
            <span>{view.when}</span>
            {only ? <span>{divisionWords(only.name)}</span> : null}
          </>
        }
      />
      {/* The other years by their labels ('2025', '2025 (U14)'). */}
      {view.next || elsewhere.length > 0 ? (
        <ul className="sx-linkrow">
          {view.next ? (
            <li>
              <Link href={view.next.href} prefetch={false} className="sx-action whitespace-normal">
                {view.next.label}
              </Link>
            </li>
          ) : null}
          {elsewhere.map((o) => (
            <li key={o.path}>
              <Link href={o.path} prefetch={false} className="sx-action whitespace-normal">
                {o.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {only ? (
        <DivisionBody view={buildDivisionView(e, only)} />
      ) : (
        <>
          <section aria-labelledby="divisions" className="sx-section">
            <SectionHeader id="divisions" kicker="Results" meta={plural(view.divisions.length, 'division')} />
            <ul className="m-0 list-none p-0">
              {view.divisions.map((d) => (
                <li key={d.slug} className="min-w-0 border-b border-hairline py-2">
                  <Link href={d.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center text-body font-semibold">
                    {d.name}
                  </Link>{' '}
                  {d.outcome ? (
                    <span className="block text-body text-ink">
                      <Outcome outcome={d.outcome} />
                    </span>
                  ) : null}{' '}
                  {d.counts || d.unnamed ? <span className="block text-cell text-ink-2">{[d.counts, d.unnamed].filter(Boolean).join(' · ')}</span> : null}
                  {d.firsts ? <Firsts firsts={d.firsts} /> : null}
                </li>
              ))}
            </ul>
          </section>
          {view.california.length > 0 ? (
            <section aria-labelledby="california" className="sx-section">
              <SectionHeader id="california" kicker="California teams" meta={plural(view.california.length, 'team')} />
              <LocalTeamList teams={view.california} />
            </section>
          ) : null}
        </>
      )}

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" meta={`Read ${dateWithYear(e.capturedOn)}`} />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          <p className="m-0">
            {sentence(`The organizer, ${e.organizer}, calls it the ${e.name}`)}{' '}
            {e.venue || e.place ? sentence(`It ${underWay(e) ? 'is' : 'was'} played${e.venue ? ` at ${e.venue}` : ''}${e.place ? ` in ${e.place}` : ''}`) : null}
          </p>
          {e.notes.map((n) => (
            <p key={n} className="m-0">
              {noteWords(n)}
            </p>
          ))}
          {e.clubNote ? <p className="m-0">{noteWords(e.clubNote)}</p> : null}
          <p className="m-0">The results and the event’s facts are from {e.sources.length === 1 ? 'this page' : 'these pages'}:</p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {e.sources.map((s) => (
              <li key={`${s.url} ${s.quote}`}>
                <ExternalLink href={s.url}>{s.what}</ExternalLink>
                <blockquote className="m-0 mt-1 border-l-2 border-hairline pl-3 text-cell">“{s.quote}”</blockquote>
              </li>
            ))}
          </ul>
          <p className="mb-0">
            Spot a mistake? <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}

/** 'WC Eagles won, 7–0 v Texas Pride in the final'; without a stated champion, 'Pinnacle 2–1 WC Eagles in the final'. */
function Outcome({ outcome: { champion, final } }: { outcome: NonNullable<EditionDivisionRow['outcome']> }) {
  if (!champion) return final ? <>Final: <ResultSentence game={final} /></> : null;
  return (
    <>
      <TeamName team={champion.team} strong /> won
      {final?.decided ? (
        <>
          , {final.score ?? 'by forfeit'} v <TeamName team={final.sides[1]} />
        </>
      ) : null}
    </>
  );
}

/** A division of an indoor festival has up to twenty pools: more winners than these are folded. */
const POOLS_OPEN_AT_MOST = 6;

/** An event with no champion says who its pool winners beat, and who else won a pool, as a live one's page does. */
function Firsts({ firsts }: { firsts: FirstsView }) {
  return (
    <>
      {firsts.games.map((g) => (
        <div key={g.key} className="mt-1">
          <h3 className="m-0 text-cell font-semibold text-ink">{g.heading}</h3>
          <ResultLines games={g.games} />
        </div>
      ))}
      {firsts.pools.length > 0 ? (
        <details className="sx-disclosure" open={firsts.pools.length <= POOLS_OPEN_AT_MOST}>
          <summary>{plural(firsts.pools.length, firsts.games.length > 0 ? 'other pool winner' : 'pool winner')}</summary>
          <ul className="m-0 grid list-none grid-cols-1 gap-x-4 p-0 sm:grid-cols-2">
            {firsts.pools.map((p) => (
              <li key={p.pool} className="min-w-0 border-t border-hairline py-1.5 text-body">
                <span className="text-ink-2">{p.pool}:</span>{' '}
                {p.teams.map((t, i) => (
                  <Fragment key={i}>
                    {i > 0 ? ' and ' : null}
                    <TeamName team={t} />
                  </Fragment>
                ))}
                {p.teams.length > 1 ? <span className="text-ink-2"> (level)</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

export default ArchiveEditionPage;
