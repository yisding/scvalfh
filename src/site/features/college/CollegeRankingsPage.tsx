import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_COLLEGE_RANKINGS } from '../../../catalog/sports/features';
import { RANKINGS_PATH } from '../../../domain/club-rating/rankings-path';
import { COLLEGE_RANKINGS_PATH } from '../../../domain/college-rating/rankings-path';
import { getCollegeRankings } from '../../../store/college/rankings';
import { OG_BASE, ROOT_OG_IMAGE } from '../../metadata/site';
import { NAV_LABELS } from '../../words/nav-labels';
import RankingsFrame from '../tournaments/rankings/RankingsFrame';
import { US_STATES } from '../tournaments/rankings/us-states';
import CollegeControls from './CollegeControls';
import CollegeRow from './CollegeRow';
import { collegeDescription, howToRead, metaLine } from './college-notes';
import { COLLEGES, LABEL, pack, unpack } from './college-view';

/**
 * /college-rankings (DESIGN §83): every NCAA field hockey team in order, the three divisions on one
 * list and each on its own, beside the map of /rankings and on that page's frame (RankingsFrame.tsx, which says what the
 * server writes and what the browser does). The data is one file, written with the rating (src/store/college/rankings.ts).
 *
 * Field hockey's alone (HAS_COLLEGE_RANKINGS): another sport's build renders a 404 and links to none, as the Worker does,
 * where the store gives null. Takes the root OG card.
 */
const TITLE = NAV_LABELS.collegeRankings;

export function collegeRankingsMetadata(): Metadata {
  const file = HAS_COLLEGE_RANKINGS ? getCollegeRankings() : null;
  if (!file) return { title: 'Page not found' };
  const description = collegeDescription(file);
  return {
    title: TITLE,
    description,
    alternates: { canonical: COLLEGE_RANKINGS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: TITLE, description, url: COLLEGE_RANKINGS_PATH },
  };
}

export function CollegeRankingsPage() {
  const file = HAS_COLLEGE_RANKINGS ? getCollegeRankings() : null;
  if (!file) notFound();
  const data = pack(file, US_STATES);
  const page = unpack(data);
  const [counted, until, provisional] = metaLine(file);
  return (
    <RankingsFrame
      page={page}
      kind={COLLEGES}
      title={TITLE}
      meta={
        <>
          {counted} <span className="whitespace-nowrap">{until}</span> {provisional}
        </>
      }
      label={LABEL}
      nameHead="Team"
      stateLabel="State"
      row={(i) => <CollegeRow key={file.teams[i]!.slug} team={file.teams[i]!} index={i} page={page} />}
      waitingHeading=""
      notFound="The list has every NCAA varsity team of the season."
      controls={<CollegeControls data={data} />}
    >
      <div className="sx-prose">
        {howToRead(file).map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <Link href="/about#college-rankings" prefetch={false} className="sx-action">
            How the rankings are worked out
          </Link>
        </p>
      </div>
      <ul className="sx-linkrow sx-print-hide">
        <li>
          <Link href={RANKINGS_PATH} prefetch={false} className="sx-action">
            {NAV_LABELS.rankings}
          </Link>
        </li>
      </ul>
    </RankingsFrame>
  );
}

export default CollegeRankingsPage;
