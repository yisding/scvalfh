import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FestivalChrome from '../FestivalChrome';
import ClubSort from '../ClubSort';
import { buildClubIndexView } from '../club-index-view';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import TeamTieLinks from '../../archive/TeamTieLinks';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { festivalInfo, getFestival } from '../../../../../store/tournaments/live-event-files';
import { type FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { NATIONAL_CLUBS_PATH } from '../../../../../domain/club-rating/national-club-teams';
import { HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../../../catalog/sports/features';
import { festivalModel } from '../event-model';

/**
 * Shared by every event (DESIGN §37): app/festival/clubs/page.tsx and its /shootingstar twin render this with their
 * event; what follows describes the festival's, and Shooting Star's differs only where its data does (no finals,
 * two sites, no California teams) or its rules do (its club packet's tiebreak order and 8-goal difference cap).
 *
 * /festival/clubs — every club with a team at the National Hockey Festival (DESIGN §35): California's first
 * (Northern, then Southern, by this site's club region), then every other club A–Z. Each row: the club (its
 * festival page), its region where known, its teams by division, their pool records added up, and the other
 * festival clubs that are the same club on this site (HTC's East Coast team and HTC CA link each other). A club is
 * USA Field Hockey's participating-clubs name, matched to TourneyMachine's team names by hand
 * (the festival's clubs in data/field-hockey/national-clubs.json); a team no curated club matches gets a club named from the team.
 *
 * Heading outline: h1 → h2 per group. Field hockey's alone; takes the root OG card.
 */
export function clubsMetadata(event: FestivalKey): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const info = festivalInfo(event);
  const PAGE_TITLE = `${info.title} clubs`;
  const view = buildClubIndexView(festivalModel(event));
  const first = view.groups.some((g) => g.id !== 'all') ? ', California clubs first,' : ',';
  const description = `The ${plural(view.clubs, 'club')} with teams at the ${getFestival(event).tournament.name} (${plural(view.teams, 'team')} in all)${first} each with its teams’ records and a page of every result. Unofficial.`;
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: `${info.base}/clubs` },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: `${info.base}/clubs` },
  };
}

export function ClubsPage({ event }: { event: FestivalKey }) {
  if (!HAS_FESTIVAL) notFound();
  const view = buildClubIndexView(festivalModel(event));
  return (
    <div className="pb-section-lg">
      <FestivalChrome
        event={event}
        title="Clubs"
        current="clubs"
        meta={
          <>
            <span>{plural(view.clubs, 'club')}</span>
            <span>{plural(view.teams, 'team')}</span>
          </>
        }
      />
      <ClubSort />
      {HAS_NATIONAL_CLUBS ? (
        <p className="sx-note">
          Each club’s tournaments across this site are on{' '}
          <Link href={NATIONAL_CLUBS_PATH} prefetch={false} className="sx-link">
            National clubs
          </Link>
          .
        </p>
      ) : null}
      {view.groups.map((group) => (
        <section key={group.id} aria-labelledby={`clubs-${group.id}`} className="sx-section">
          <SectionHeader id={`clubs-${group.id}`} kicker={group.heading} meta={plural(group.clubs.length, 'club')} />
          <ul className="m-0 list-none p-0" data-fest-club-list="">
            {group.clubs.map((club, az) => (
              <li
                key={club.slug}
                className="min-w-0 border-t border-hairline py-2 first:border-t-0"
                data-fest-club={club.slug}
                data-az={az}
                data-win-rank={club.winRank}
                data-teams-rank={club.teamsRank}
              >
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <Link href={club.href} prefetch={false} className="sx-action font-semibold whitespace-normal">
                    {club.name}
                  </Link>{' '}
                  <span className="text-cell text-ink-2">
                    {[club.region, club.teamsWord, club.record ? `${club.record} in pool games` : null, club.winRateWords]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 text-cell">
                  {club.teams.map((team) => (
                    <li key={team.id}>
                      <span data-fest-team={team.slug}>
                        <Link href={team.href} prefetch={false} className="sx-action text-cell">
                          {team.name}
                        </Link>
                        <span className="sx-pin-note" hidden>
                          {' Following '}
                        </span>
                      </span>
                      <span className="text-ink-2"> {team.divisionShort}</span>
                    </li>
                  ))}
                </ul>
                {club.squad ? (
                  <p className="m-0 text-cell text-ink-2">
                    <TeamTieLinks tie={club.squad} className="sx-action text-cell" />
                  </p>
                ) : null}
                {club.site && club.siblings.length > 0 ? (
                  <p className="m-0 text-cell text-ink-2">
                    Also from {club.site.name}:{' '}
                    {club.siblings.map((s, i) => (
                      <span key={s.slug}>
                        {i > 0 ? ', ' : null}
                        <Link href={s.href} prefetch={false} className="sx-action text-cell">
                          {s.name}
                        </Link>{' '}
                        ({s.divisions})
                      </span>
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
