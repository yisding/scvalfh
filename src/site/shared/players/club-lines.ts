/**
 * A roster row's club line: the clubs a public page ties the player to, grouped by whether the tie is current.
 */

import { partialDateKind } from '../../../core/dates';
import type { ClubTeamRef } from '../../../domain/clubs/club-team-summary';
import type { AffiliationStatus, Club, ClubAffiliation } from '../../../domain/clubs/clubs-schema';
import type { TeamSlug } from '../../../model/ids';
import { getClub, getJvClubAffiliations, getPlayerClubs } from '../../../store/clubs/clubs';
import { clubDisplayName } from '../../../domain/clubs/clubs-schema';
import { clubTeamRefs } from './school-club-teams';
import { SPORT_ID } from '../../../catalog/sports/current';
import { getClubs } from '../../../store/clubs/clubs';
import { soccerClubTeamWords } from '../../words/club-team-words';

/** The last year an `asOf` covers (a range's or a season's end), for "latest first"; null last. */
function endYear(asOf: string | null): number {
  if (asOf === null) return Number.NEGATIVE_INFINITY;
  const kind = partialDateKind(asOf);
  if (kind === 'range') return Number(asOf.slice(5, 9));
  if (kind === 'season') return Number(asOf.slice(0, 4)) + 1;
  return Number(asOf.slice(0, 4));
}

export interface ClubLink {
  slug: string;
  /** The display name: "SF Hawks". */
  name: string;
  /** `/clubs/<slug>` */
  href: string;
}

function clubLink(club: Club): ClubLink {
  return { slug: club.slug, name: clubDisplayName(club), href: `/clubs/${club.slug}` };
}

/** One status's clubs on a roster row: "Club: SF Hawks", "Earlier clubs: Fly FHC, Lightning". */
export interface RosterClubGroup {
  status: AffiliationStatus;
  label: 'Club' | 'Clubs' | 'Listed club' | 'Listed clubs' | 'Earlier club' | 'Earlier clubs';
  /** The same words for the link's accessible name ("Jane Doe’s club: SF Hawks"). */
  srLabel: 'club' | 'clubs' | 'listed club' | 'listed clubs' | 'earlier club' | 'earlier clubs';
  /** Latest `asOf` first (a range's or season's end year; undated last), then display name. */
  clubs: RosterClubLink[];
}

/** A club on a roster row, with the player's team at the club when a source names it. */
export interface RosterClubLink extends ClubLink {
  /**
   * The club team, worded as the club page words it (`clubTeamWords`): "ECNL G2008/09"; null when no source names one.
   */
  team: string | null;
  /**
   * The NCVA league teams the tie's league rosters cite that have a page (volleyball's build, `clubTeamGroups`), newest
   * season first; absent, not empty, when it cites none, so every other build's rows are what they were
   * (src/site/shared/players/school-club-teams.ts; DESIGN §17.4).
   */
  teamLinks?: ClubTeamRef[];
}

const GROUP_WORDS = {
  current: { one: 'Club', many: 'Clubs', srOne: 'club', srMany: 'clubs' },
  unknown: { one: 'Listed club', many: 'Listed clubs', srOne: 'listed club', srMany: 'listed clubs' },
  past: { one: 'Earlier club', many: 'Earlier clubs', srOne: 'earlier club', srMany: 'earlier clubs' },
} as const;

/** What is true now, then what a source only lists, then what was. */
const GROUP_ORDER: readonly AffiliationStatus[] = ['current', 'unknown', 'past'];

/**
 * A roster row's club line, as groups in the order current, listed (unknown), earlier (past), by the row's
 * person. [] for a player no source ties to a club: most rows.
 */
export function playerClubGroups(teamSlug: TeamSlug, playerId: string): RosterClubGroup[] {
  return clubGroups(getPlayerClubs(teamSlug, playerId));
}

/**
 * A JV roster row's club line (src/site/features/levels/level-roster-view.ts), in playerClubGroups' groups and words,
 * by the row's person. [] for a JV player no source ties to a club.
 */
export function jvPlayerClubGroups(teamSlug: TeamSlug, playerId: string): RosterClubGroup[] {
  return clubGroups(getJvClubAffiliations().filter((a) => a.teamSlug === teamSlug && a.playerId === playerId));
}

function clubGroups(ties: readonly ClubAffiliation[]): RosterClubGroup[] {
  return GROUP_ORDER.flatMap((status): RosterClubGroup[] => {
    const clubs = ties
      .filter((a) => a.status === status)
      .map((a) => ({ a, club: getClub(a.club)! }))
      .sort(
        (x, y) =>
          endYear(y.a.asOf) - endYear(x.a.asOf) ||
          clubDisplayName(x.club).localeCompare(clubDisplayName(y.club)),
      )
      .map(({ a, club }): RosterClubLink => {
        const teamLinks = clubTeamRefs(a);
        return { ...clubLink(club), team: clubTeamWords(a), ...(teamLinks.length > 0 ? { teamLinks } : {}) };
      });
    if (clubs.length === 0) return [];
    const w = GROUP_WORDS[status];
    const many = clubs.length > 1;
    return [{ status, label: many ? w.many : w.one, srLabel: many ? w.srMany : w.srOne, clubs }];
  });
}

/**
 * The club team a row prints, if any. In soccer, one shape for every club ("Juventus ECNL G2010", "ECNL RL G2008/09",
 * "Quicksilver Green GA"; src/site/words/club-team-words.ts), whatever the source wrote; in the other
 * sports, the source's own words.
 */
export function clubTeamWords(a: Pick<ClubAffiliation, 'clubTeam'>): string | null {
  if (a.clubTeam === null) return null;
  if (SPORT_ID !== 'soccer' && SPORT_ID !== 'val-soccer') return a.clubTeam;
  const names = getClubs().flatMap((c) => [c.name, ...(c.shortName !== null ? [c.shortName] : []), ...c.aliases]);
  return soccerClubTeamWords(a.clubTeam, names);
}
