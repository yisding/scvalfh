/** The clubs on this site an archived team belongs to, and the list of an edition's teams that have one. */
import { CLUB_REGION_SITE_REGION, clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import type { PastEdition, PastTeam } from '../../../../domain/tournaments/past-results-schema';
import { teamClubSlugs } from '../../../../domain/tournaments/past-results-schema';
import type { RegionId } from '../../../../model/ids';
import { getClub } from '../../../../store/clubs/clubs';
import { siteClubTournamentPage } from '../../../../store/tournaments/club-pages';
import { teamHref } from './archive-links';
import { divisionWords } from './division-words';
import { finishWords, recordWords, teamRecord } from './team-results';

export interface ClubLink {
  slug: string;
  name: string;
  href: string;
  siteRegion: RegionId | null;
}

/** Its one tournament page, opened at the edition (DESIGN §74.1); its /clubs page where it has none. */
export function clubLink(slug: string, e: Pick<PastEdition, 'id' | 'series'>): ClubLink {
  const club = getClub(slug);
  const page = siteClubTournamentPage(e, slug);
  return {
    slug,
    name: page?.name ?? (club ? clubDisplayName(club) : slug),
    href: page?.href ?? `/clubs/${slug}`,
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

export function teamTie(e: Pick<PastEdition, 'id' | 'series'>, t: Pick<PastTeam, 'club' | 'joint'>): TeamTie | null {
  const slugs = teamClubSlugs(t);
  return slugs.length > 0 ? { clubs: slugs.map((slug) => clubLink(slug, e)), joint: t.club === null } : null;
}

export interface LocalTeamRow {
  key: string;
  name: string;
  href: string;
  /** The clubs to name beside it: a joint squad's, or the one the team's own name does not say. */
  tie: TeamTie | null;
  division: string;
  record: string | null;
  finish: string | null;
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');

/** Whether a team's name already says its club's: 'HTC CA U19' for 'HTC'. */
const says = (team: string, club: string) => plain(team).includes(plain(club).trim());

/** The California clubs' teams of an edition, by division: every club with a page here is in the state (tests check). */
export function localTeams(e: PastEdition): LocalTeamRow[] {
  return e.divisions.flatMap((d) =>
    d.teams
      .flatMap((t) => {
        const tie = teamTie(e, t);
        return tie ? [{ t, tie }] : [];
      })
      .map(({ t, tie }) => {
        const r = teamRecord(d, t.key);
        return {
          key: `${d.slug}/${t.key}`,
          name: t.name,
          href: teamHref(e, d, t),
          tie: tie.joint || !says(t.name, tie.clubs[0]!.name) ? tie : null,
          division: divisionWords(d.name),
          record: r.games > 0 ? recordWords(r) : null,
          finish: finishWords(e, d, t.key),
        };
      }),
  );
}
