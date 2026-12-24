import Link from 'next/link';

import PageHeader from '../../../../layout/PageHeader';
import type { ArchiveEdition } from '../../../../../domain/tournaments/archive-editions';
import { divisionHref } from '../past-results-view';

/**
 * The head of an archived edition's pages (DESIGN §58.2): the page's title and one meta line, then the edition's tab
 * row, Overview and one tab per division, as a live edition's FestivalChrome draws it (`.sx-tabs`, scrolling sideways on
 * a phone). The breadcrumb above it is the edition layout's (src/site/features/tournaments/event/pages/EventLayout.tsx EditionLayout).
 * No freshness line, follow mark or live word: a finished edition's results do not change.
 *
 * `current` lights a tab with `aria-current="page"`: 'overview', or a division's slug.
 */
export function ArchiveChrome({ edition, title, meta, current }: { edition: ArchiveEdition; title: string; meta?: React.ReactNode; current: string }) {
  const tabs = [
    { id: 'overview', label: 'Overview', href: edition.path },
    ...edition.file.divisions.map((d) => ({ id: d.slug, label: d.name, href: divisionHref(edition.file, d) })),
  ];
  return (
    <PageHeader title={title} meta={meta}>
      <nav aria-label={edition.file.name} className="sx-print-hide">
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
    </PageHeader>
  );
}

export default ArchiveChrome;
