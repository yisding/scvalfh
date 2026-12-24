/**
 * Where a team's name leads on an archived page (DESIGN §71.1): the one tournament page of the club it plays for,
 * /national-clubs/<club>, opened at the event. A program's page is its parent's; a joint squad has its own.
 *
 * Server-only, as src/store/tournaments/national-club-directory.ts is, whose ties these are.
 * tests/store/tournaments/club-pages.test.ts holds the rule.
 */

import { nationalClubPath } from '../../domain/club-rating/national-club-teams';
import { archiveAddress, editionAnchor } from '../../domain/tournaments/editions';
import type { PastEdition } from '../../domain/tournaments/past-results-schema';
import { getNationalClubPage, nationalClubOfArchivedTeam } from './national-club-directory';

export interface ClubPageLink {
  /** The club's name, as its page is headed. */
  name: string;
  href: string;
}

/** The page of the club an archived team plays for, at the edition; null for a team tied to no club. */
export function archivedTeamClubPage(e: Pick<PastEdition, 'id' | 'series'>, division: string, team: string): ClubPageLink | null {
  const page = getNationalClubPage(nationalClubOfArchivedTeam(e.id, division, team) ?? '');
  return page ? { name: page.club.name, href: `${nationalClubPath(page.club.slug)}#${editionAnchor(archiveAddress(e).path)}` } : null;
}
