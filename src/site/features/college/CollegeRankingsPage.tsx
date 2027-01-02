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
import { howToCount } from '../tournaments/rankings/rankings-notes';
import { US_STATES } from '../tournaments/rankings/us-states';
import CollegeControls from './CollegeControls';
import CollegeRow from './CollegeRow';
import { collegeDescription, collegeTitle, howToRead, metaLine } from './college-notes';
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
  const [title, description] = [collegeTitle(file), collegeDescription(file)];
  return {
    title,
    description,
    alternates: { canonical: COLLEGE_RANKINGS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: COLLEGE_RANKINGS_PATH },
  };
}

export function CollegeRankingsPage() {
  const file = HAS_COLLEGE_RANKINGS ? getCollegeRankings() : null;
  if (!file) notFound();
  const data = pack(file, US_STATES);
  const page = unpack(data);
  const [counted, until, whose] = metaLine(file);
  const inPennsylvania = file.teams.filter((t) => t.state === 'PA' && t.views.overall).length;
  return (
    <RankingsFrame
      page={page}
      kind={COLLEGES}
      title={TITLE}
      meta={
        <>
          {counted} <span className="whitespace-nowrap">{until}</span> {whose}
        </>
      }
      label={LABEL}
      findLabel="Find a college"
      nameHead="Team"
      stateLabel="State"
      row={(i) => <CollegeRow key={file.teams[i]!.slug} team={file.teams[i]!} index={i} page={page} season={file.season} />}
      waitingHeading=""
      notFound="Try a shorter name, the town or the conference."
      controls={<CollegeControls data={data} />}
    >
      <div className="sx-prose">
        {howToRead(file).map((p, i, all) => (
          <p key={p}>
            {p}
            {/* The count beside a state is on the map only where the browser's code draws it. */}
            {i === all.length - 1 ? <span className="sx-js-only"> {howToCount(US_STATES.PA!.name, inPennsylvania, COLLEGES.one)}</span> : null}
          </p>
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
