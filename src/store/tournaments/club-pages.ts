/**
 * Where a team's name leads on an archived page (DESIGN §74.1, §75.1): the one page of the club it plays for, opened at
 * the event. A program's page is its parent's; a joint squad has its own.
 *
 * Server-only, as src/store/tournaments/national-club-directory.ts is, whose ties these are.
 * tests/store/tournaments/club-pages.test.ts holds the rule.
 */

import { teamEditionKey } from '../../domain/club-rating/national-club-teams';
import { archiveAddress, editionAnchor } from '../../domain/tournaments/editions';
import { isCaliforniaClub } from '../../domain/tournaments/national-club-registry';
import type { NationalClub } from '../../domain/tournaments/national-clubs-schema';
import type { PastEdition } from '../../domain/tournaments/past-results-schema';
import { clubPagePath, getNationalClubPage, nationalClubOfArchivedTeam, nationalPageOfSiteClub } from './national-club-directory';

export interface ClubPageLink {
  /** The club's name, as its page is headed. */
  name: string;
  href: string;
  /** A California club (isCaliforniaClub). */
  california: boolean;
}

type Edition = Pick<PastEdition, 'id' | 'series'>;

const pageAt = (e: Edition, club: Pick<NationalClub, 'slug' | 'name' | 'state' | 'california' | 'siteClub'>): ClubPageLink => ({
  name: club.name,
  california: isCaliforniaClub(club),
  href: `${clubPagePath(club.slug)}#${editionAnchor(archiveAddress(e).path)}`,
});

/** The page of the club an archived team plays for, at the edition; null for a team tied to no club. */
export function archivedTeamClubPage(e: Edition, division: string, team: string): ClubPageLink | null {
  const page = getNationalClubPage(nationalClubOfArchivedTeam(e.id, division, team) ?? '');
  return page ? pageAt(e, page.club) : null;
}

/**
 * The tournament page of a /clubs club, at the edition; null for a club with none. Its top where the page does not have the
 * edition: RUSH's lists no team at an event RUSH Devils, its joint squad and a club of its own, played (DESIGN §52.2).
 */
export function siteClubTournamentPage(e: Edition, siteClub: string): ClubPageLink | null {
  const club = nationalPageOfSiteClub(siteClub);
  if (!club) return null;
  const { own, squads } = getNationalClubPage(club.slug)!;
  const listed = [...own, ...squads.flatMap((s) => s.teams)].some(({ team }) => [e.id, archiveAddress(e).path].includes(teamEditionKey(team)));
  return listed ? pageAt(e, club) : { ...pageAt(e, club), href: clubPagePath(club.slug) };
}
