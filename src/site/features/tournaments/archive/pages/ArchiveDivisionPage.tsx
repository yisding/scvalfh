import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import { plural } from '../../../../../core/words';
import { HAS_CLUB_RESULTS } from '../../../../../catalog/sports/features';
import type { ArchiveEdition } from '../../../../../domain/tournaments/archive-editions';
import ArchiveChrome, { archiveTabs } from './ArchiveChrome';
import DivisionBody from './DivisionBody';
import { buildDivisionView } from '../division-view';
import { divisionHref } from '../archive-links';
import { divisionWords } from '../division-words';
import { editionHeading } from '../../../../../store/tournaments/tournaments';
import { teamCount } from '../team-results';

/**
 * One division of an archived edition, /tournaments/<series>/<edition>/<division> (DESIGN §44, §58, §74.2), under the
 * edition's tabs: DivisionBody.tsx has what it says and its heading outline. Rendered by
 * app/tournaments/[series]/[edition]/[division]/page.tsx for an archive edition of two divisions or more. Field
 * hockey's alone. Takes the root OG card.
 */

export function archiveDivisionMetadata(edition: ArchiveEdition, slug: string): Metadata {
  const e = edition.file;
  const d = e.divisions.find((x) => x.slug === slug);
  if (!d) return { title: 'Division not found' };
  const name = divisionWords(d.name);
  const heading = editionHeading(edition);
  const title = `${name} · ${heading}`;
  const parts = [plural(teamCount(d), 'team')];
  if (d.pools.length > 0) parts.push(plural(d.pools.length, 'pool'));
  if (d.games.length > 0) parts.push(plural(d.games.length, 'game'));
  const description = `${name} results of the ${heading}: ${parts.join(', ')}, as ${e.organizer} published them. Unofficial.`;
  const url = divisionHref(e, d);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url },
  };
}

export function ArchiveDivisionPage({ edition, division }: { edition: ArchiveEdition; division: string }) {
  if (!HAS_CLUB_RESULTS) notFound();
  const found = edition.file.divisions.find((x) => x.slug === division);
  if (!found) notFound();
  const view = buildDivisionView(edition.file, found);
  const { division: d } = view;

  return (
    <div className="pb-section-lg">
      <ArchiveChrome
        edition={edition}
        title={divisionWords(d.name)}
        tabs={archiveTabs(edition, [])}
        current={d.slug}
        meta={
          <>
            <span>{editionHeading(edition)}</span>
            <span>{view.when}</span>
            {d.format ? <span>{d.format}</span> : null}
          </>
        }
      />
      <DivisionBody view={view} />
    </div>
  );
}

export default ArchiveDivisionPage;
