import Link from 'next/link';

import { monthDay } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import type { ClubRankings, RankingView, RankingsClub, WaitingClub } from '../../../../domain/club-rating/rankings-schema';
import ClubLogo from '../../../ui/ClubLogo';
import { RowFrame, StandingsTable } from './RowFrame';
import { LABEL } from './map-words';
import { notes, waitingStand } from './rankings-notes';
import { CLUBS, VIEWS, standing, type PageClub, type PageRankings } from './rankings-view';

/**
 * One club of /rankings (DESIGN §78), as the server writes it: its Overall row, which opens on where it stands at every age
 * group, with the club's logo in the column under its rank: in the closed rows it would take a fifth of the name's width
 * (§80). The browser rewrites the row for the other views (RowFrame.tsx); the open part's table is the same in every view. A
 * waiting club (`data-wait`), ranked last season and not yet in this one, has last season's place in words where the others
 * have their figures.
 */
const VIEW: RankingView = 'overall';

/** Where a club stands in every view. A waiting club's has last season's column alone, and none where its first line says it all. */
function Standings({ club, views }: { club: RankingsClub | WaitingClub; views: PageClub['views'] }) {
  if (!('games' in club)) return <StandingsTable head="Ages" views={VIEWS} label={LABEL} standings={views} last={club.last} />;
  const had = VIEWS.filter((view) => club.last[view]);
  if (had.length === 1) return null;
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Ages</th>
          <th scope="col">Last season</th>
        </tr>
      </thead>
      <tbody>
        {had.map((view) => (
          <tr key={view} data-v={view} data-on={view === VIEW ? '' : undefined}>
            <th scope="row">{LABEL[view]}</th>
            <td>{club.last[view]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface RankingRowProps {
  club: RankingsClub | WaitingClub;
  /** Its place in the page's clubs, by which the browser's code knows it. */
  index: number;
  page: PageRankings;
  file: Pick<ClubRankings, 'lastCounts' | 'minGames'>;
  /** Its page's address, or null for a club without one. */
  href: string | null;
  /** Its logo (src/store/tournaments/club-logos.ts), or null. */
  logo: string | null;
  /** The club of the list nearest to it. */
  near: RankingsClub | WaitingClub | null;
  /** The clubs a joint squad is made of, and their pages; `apart` where they are ranked on their own games, and it on its own. */
  jointOf: { clubs: ReadonlyArray<{ name: string; href: string | null }>; apart: boolean } | null;
  /** The joint squad a club plays in with others, where the list has it apart from the club. */
  squad: { slug: string; name: string; with: readonly string[] } | null;
  /** The next tournament of a waiting club, where one is known. */
  next: { name: string; href: string; start: string } | null;
}

export function RankingRow({ club, index, page, file, href, logo, near, jointOf, squad, next }: RankingRowProps) {
  const card = page.clubs[index]!;
  const waits = 'games' in club;
  const [stand, more] = waits ? waitingStand(club, file) : standing(card, VIEW, page);
  const know = waits ? [] : notes(club, page);
  return (
    <RowFrame index={index} page={page} kind={CLUBS}>
      {logo ? <ClubLogo logo={logo} name={club.name} /> : null}
      <p className="sx-rk-st">
        <b>{stand}</b> <span>{more}</span>
      </p>
      <Standings club={club} views={card.views} />
      {know.length > 0 ? <p>{know.join(' ')}</p> : null}
      {next ? (
        <p>
          Next:{' '}
          <Link href={next.href} prefetch={false}>
            {next.name}
          </Link>
          {`, ${monthDay(next.start)}`}
        </p>
      ) : null}
      {jointOf ? (
        <p>
          {club.name} is the joint squad of{' '}
          {jointOf.clubs.map((c, i) => (
            <span key={c.name}>
              {i > 0 ? ' and ' : null}
              {c.href ? (
                <Link href={c.href} prefetch={false}>
                  {c.name}
                </Link>
              ) : (
                c.name
              )}
            </span>
          ))}
          {jointOf.apart ? ', whose own games do not count here.' : '.'}
        </p>
      ) : null}
      {squad ? (
        <p>
          Its teams with {squad.with.join(' and ')} play as{' '}
          <a href={`#c-${squad.slug}`} data-near={squad.slug}>
            {squad.name}
          </a>
          , ranked apart.
        </p>
      ) : null}
      {href || near ? (
        <p className="sx-rk-go">
          {href ? (
            <Link href={href} prefetch={false}>
              Club page
            </Link>
          ) : null}{' '}
          {club.near && near ? (
            <a href={`#c-${club.near.slug}`} data-near={club.near.slug}>
              Nearest in the list: {near.short}, {club.near.miles > 0 ? `about ${plural(club.near.miles, 'mile')}` : club.precision === 'town' && near.precision === 'town' ? 'in the same town' : 'in the same area'}
            </a>
          ) : null}
        </p>
      ) : null}
    </RowFrame>
  );
}

export default RankingRow;
