/** The clubs on this site an archived team belongs to, and the list of an edition's teams that have one. */
import { CLUB_REGION_SITE_REGION, clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import type { PastEdition, PastTeam } from '../../../../domain/tournaments/past-results-schema';
import { teamClubSlugs } from '../../../../domain/tournaments/past-results-schema';
import type { RegionId } from '../../../../model/ids';
import { getClub } from '../../../../store/clubs/clubs';
import { teamHref } from './archive-links';
import { finishWords, recordWords, teamRecord } from './team-results';

export interface ClubLink {
  slug: string;
  name: string;
  href: string;
  siteRegion: RegionId | null;
}

export function clubLink(slug: string): ClubLink {
  const club = getClub(slug);
  return {
    slug,
    name: club ? clubDisplayName(club) : slug,
    href: `/clubs/${slug}`,
    siteRegion: club ? CLUB_REGION_SITE_REGION[club.region] : null,
  };
}

/**
 * The clubs on this site a team is tied to (DESIGN §44.1): one, its club's; or, for a joint squad (`joint`, §51.3),
 * each of its clubs, and the team is listed as the joint squad of them. Null for a team tied to no club here.
 */
export interface TeamTie {
  clubs: ClubLink[];
  joint: boolean;
}

export function teamTie(t: Pick<PastTeam, 'club' | 'joint'>): TeamTie | null {
  const slugs = teamClubSlugs(t);
  return slugs.length > 0 ? { clubs: slugs.map(clubLink), joint: t.club === null } : null;
}

/**
 * "Northern California clubs’ teams" only when every club is one; "California clubs’ teams" when each is in the state.
 */
export function localTeamsHeading(clubs: ReadonlyArray<Pick<ClubLink, 'siteRegion'>>): string {
  if (clubs.every((c) => c.siteRegion === 'norcal')) return 'Northern California clubs’ teams';
  if (clubs.every((c) => c.siteRegion !== null)) return 'California clubs’ teams';
  return 'Teams of clubs on this site';
}

export interface LocalTeamRow {
  key: string;
  name: string;
  href: string;
  tie: TeamTie;
  division: string;
  record: string | null;
  finish: string | null;
}

export function localTeams(e: PastEdition): LocalTeamRow[] {
  return e.divisions.flatMap((d) =>
    d.teams
      .flatMap((t) => {
        const tie = teamTie(t);
        return tie ? [{ t, tie }] : [];
      })
      .map(({ t, tie }) => {
        const r = teamRecord(d, t.key);
        return {
          key: `${d.slug}/${t.key}`,
          name: t.name,
          href: teamHref(e, d, t),
          tie,
          division: d.name,
          record: r.games > 0 ? recordWords(r) : null,
          finish: finishWords(d, t.key),
        };
      }),
  );
}
