import Link from 'next/link';

import { compareNames } from '../../../../../core/name-order';
import PageHeader from '../../../../layout/PageHeader';
import type { ArchiveEdition } from '../../../../../domain/tournaments/archive-editions';
import { divisionHref } from '../archive-links';
import { divisionWords } from '../division-words';
import { editionHeading } from '../../../../../store/tournaments/tournaments';

/** One tab of an archived edition: 'Overview', a division, or, for a one-division edition, the same year's other age groups. */
export interface ArchiveTab {
  id: string;
  label: string;
  href: string;
}

/** 'U14' of an edition labelled '2026 (U14)', one of its series' several of a year; null where the label names none. */
export const editionAges = (e: ArchiveEdition): string | null => /\(([^)]+)\)$/.exec(e.label)?.[1] ?? null;
const ages = (e: ArchiveEdition) => editionAges(e) ?? e.label;

/**
 * An edition's tabs. A region that ran its championship as one tournament per age group has an edition of one division
 * for each (DESIGN §74.2): their tabs are the year's age groups, as a one-tournament region's are. `year` is that
 * year's editions of the series, this one among them.
 */
export function archiveTabs(edition: ArchiveEdition, year: readonly ArchiveEdition[]): ArchiveTab[] {
  const { divisions } = edition.file;
  if (divisions.length > 1) {
    return [{ id: 'overview', label: 'Overview', href: edition.path }, ...divisions.map((d) => ({ id: d.slug, label: divisionWords(d.name), href: divisionHref(edition.file, d) }))];
  }
  if (year.length < 2) return [];
  return [...year].sort((a, b) => compareNames(ages(a), ages(b))).map((e) => ({ id: e.path, label: ages(e), href: e.path }));
}

/**
 * The head of an archived edition's pages (DESIGN §58.2): the page's title and one meta line, then the edition's tab
 * row (`archiveTabs`), as a live edition's EventChrome draws it (`.sx-tabs`, scrolling sideways on a phone). The
 * breadcrumb above it is the edition layout's (src/site/features/tournaments/event/pages/EventLayout.tsx
 * EditionLayout). No freshness line, follow mark or live word: a finished edition's results do not change.
 *
 * `current` lights a tab with `aria-current="page"`, by its id.
 */
export function ArchiveChrome({ edition, title, meta, tabs, current }: { edition: ArchiveEdition; title: string; meta?: React.ReactNode; tabs: readonly ArchiveTab[]; current: string }) {
  return (
    <PageHeader title={title} meta={meta}>
      {tabs.length > 0 ? (
        <nav aria-label={editionHeading(edition)} className="sx-print-hide">
          <ul className="sx-tabs">
            {tabs.map((tab) => (
              <li key={tab.id}>
                <Link href={tab.href} prefetch={false} className="sx-tab" aria-current={tab.id === current ? 'page' : undefined}>
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </PageHeader>
  );
}

export default ArchiveChrome;
