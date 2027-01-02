import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_CLUB_RANKINGS } from '../../../../catalog/sports/features';
import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { RANKINGS_PATH } from '../../../../domain/club-rating/rankings-path';
import { COLLEGE_RANKINGS_PATH } from '../../../../domain/college-rating/rankings-path';
import type { ClubRankings, RankingView, RankingsClub, WaitingClub } from '../../../../domain/club-rating/rankings-schema';
import { TOURNAMENTS_PATH } from '../../../../domain/tournaments/editions';
import { nationalClubLogo } from '../../../../store/tournaments/club-logos';
import { getClubRankings } from '../../../../store/tournaments/club-rankings';
import { clubPagePath, hasNationalClubPage } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { NAV_LABELS } from '../../../words/nav-labels';
import { nationalClubView } from '../clubs/national-club-view';
import RankingRow from './RankingRow';
import RankingsControls from './RankingsControls';
import RankingsFrame from './RankingsFrame';
import { LABEL } from './map-words';
import { howToCount, howToRead, listedOnce, metaLine, rankingsDescription } from './rankings-notes';
import { CLUBS, WAITING_HEADING, pack, type PageClub, type PageRankings } from './rankings-view';
import { MAP_STATES, US_STATES } from './us-states';

/**
 * /rankings (DESIGN §78): the clubs of the national club rating in order, Canada's among them (§79), overall, at high
 * school ages and at each age group, beside a map that fills in as the list is scrolled. The data is one file, written
 * with the rating (src/store/tournaments/club-rankings.ts).
 *
 * The server writes the whole Overall list, every row with its open part, and the map with every club on it, in the frame
 * every page of rankings has (RankingsFrame.tsx): without JavaScript that is the page. RankingsControls.tsx then moves and
 * rewrites those same rows, and adds the switch, the search and the map's numbers; nothing here is rendered twice by React.
 *
 * Field hockey's alone (HAS_CLUB_RANKINGS): another sport's build renders a 404 and links to none, as the Worker does,
 * where the store gives null. Takes the root OG card.
 */
const TITLE = NAV_LABELS.rankings;
const VIEW: RankingView = 'overall';

export function rankingsMetadata(): Metadata {
  const file = HAS_CLUB_RANKINGS ? getClubRankings() : null;
  if (!file) return { title: 'Page not found' };
  const description = rankingsDescription(file, file.clubs.length);
  return {
    title: TITLE,
    description,
    alternates: { canonical: RANKINGS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: TITLE, description, url: RANKINGS_PATH },
  };
}

const clubHref = (slug: string): string | null => (hasNationalClubPage(slug) ? clubPagePath(slug) : null);

/** The page's clubs: this season's, then those ranked last season alone, which have no place in any view but last season's. */
function pageClubs({ clubs, waiting }: ClubRankings): PageClub[] {
  const joint = new Map(getNationalClubs().clubs.flatMap((c) => (c.joint?.together ? [[c.slug, c.joint.members]] : [])));
  return [
    ...clubs.map((c) => ({ ...c, members: joint.get(c.slug) })),
    ...waiting.map((c) => ({ ...c, members: joint.get(c.slug), was: c.last, kinds: [], absent: {}, views: {} })),
  ];
}

/**
 * What a row says that no other view changes, and that is not in the data file: pages, a squad's clubs, a club's squad where
 * the two are ranked apart (`joint.together` false, §52.2) and the page lists it, a next event.
 */
function linksOf(club: RankingsClub | WaitingClub, listed: ReadonlyMap<string, unknown>) {
  const all = getNationalClubs().clubs;
  const nameOf = (slug: string) => all.find((c) => c.slug === slug)!.name;
  const joint = all.find((c) => c.slug === club.slug)!.joint;
  const squad = all.find((c) => c.joint && !c.joint.together && c.joint.members.includes(club.slug) && listed.has(c.slug));
  return {
    href: clubHref(club.slug),
    logo: nationalClubLogo(club.slug),
    jointOf: joint ? { clubs: joint.members.map((slug) => ({ name: nameOf(slug), href: clubHref(slug) })), apart: !joint.together } : null,
    squad: squad ? { slug: squad.slug, name: squad.name, with: squad.joint!.members.filter((m) => m !== club.slug).map(nameOf) } : null,
    next: ('games' in club && nationalClubView(club.slug)?.next.events[0]) || null,
  };
}

const CaliforniaClubs = () => (
  <Link href="/clubs" prefetch={false}>
    {NAV_LABELS.californiaClubs}
  </Link>
);

export function RankingsPage() {
  const file = HAS_CLUB_RANKINGS ? getClubRankings() : null;
  if (!file) notFound();
  const clubs = pageClubs(file);
  const page: PageRankings = { clubs, counts: file.counts, championships: file.championships, states: MAP_STATES };
  const listed = [...file.clubs, ...file.waiting];
  const bySlug = new Map(listed.map((c) => [c.slug, c]));
  const row = (i: number) => {
    const club = listed[i]!;
    return <RankingRow key={club.slug} club={club} index={i} page={page} file={file} near={club.near ? bySlug.get(club.near.slug)! : null} {...linksOf(club, bySlug)} />;
  };
  const [counted, until, provisional] = metaLine(file);
  const inPennsylvania = clubs.filter((c) => c.state === 'PA' && c.views[VIEW]).length;
  return (
    <RankingsFrame
      page={page}
      kind={CLUBS}
      title={TITLE}
      meta={
        <>
          {counted} <span className="whitespace-nowrap">{until}</span> {provisional}
        </>
      }
      label={LABEL}
      spelledOut={{ hs: 'HS ages: high school ages, U-16 and U-19' }}
      findLabel="Find a club"
      nameHead="Club"
      stateLabel="State or province"
      row={row}
      waitingHeading={WAITING_HEADING}
      notFound={
        <>
          {listedOnce(file)} See <CaliforniaClubs />.
        </>
      }
      controls={<RankingsControls data={pack(page)} />}
    >
      <div className="sx-prose">
        {howToRead(file, file.waiting.length, clubs).map((p, i, all) => (
          <p key={p}>
            {p}
            {/* The count beside a state is on the map only where the browser's code draws it. */}
            {i === all.length - 1 && inPennsylvania > 0 ? <span className="sx-js-only"> {howToCount(US_STATES.PA!.name, inPennsylvania)}</span> : null}
          </p>
        ))}
        <p>
          <Link href="/about#club-rankings" prefetch={false} className="sx-action">
            How the rankings are worked out
          </Link>
        </p>
      </div>
      <ul className="sx-linkrow sx-print-hide">
        <li>
          <Link href="/clubs" prefetch={false} className="sx-action">
            {NAV_LABELS.californiaClubs}
          </Link>
        </li>
        <li>
          <Link href={NATIONAL_CLUBS_PATH} prefetch={false} className="sx-action">
            {NAV_LABELS.nationalClubs}
          </Link>
        </li>
        <li>
          <Link href={TOURNAMENTS_PATH} prefetch={false} className="sx-action">
            {NAV_LABELS.tournaments}
          </Link>
        </li>
        <li>
          <Link href={COLLEGE_RANKINGS_PATH} prefetch={false} className="sx-action">
            {NAV_LABELS.collegeRankings}
          </Link>
        </li>
      </ul>
    </RankingsFrame>
  );
}

export default RankingsPage;
