/**
 * Which team of which tournament belongs to which club of the national club registry, for the national club pages
 * (/national-clubs, DESIGN §59). The rule that keeps the pages honest (§59.3):
 *
 * - **A live edition**: the event's own resolution (src/domain/tournaments/event-clubs.ts), curated clubs only. A team
 *   no curated club claims takes an automatic club there, and belongs to no national club.
 * - **An archived edition**: the club the team's own file ties it to by hand, one of this site's clubs (`club`, or
 *   `joint`, §44.1, §51.3), in any division; else the registry's one rule with no event (`tieTeam`), only in a division
 *   the national club rating reads (src/domain/club-rating/rated-events.ts `isRatedArchiveDivision`): there every team
 *   name has been tied or listed by hand (§52.1). Every other archived team stays untied.
 *
 * A team is tied to the club its name names: a club, a program of one (`programOf`) or a joint squad (`joint`). A page
 * is a ROOT club's: a program's teams show on its parent's page, under the program's name; a joint squad has its own
 * page, and each of its member clubs' pages lists the squad's teams too. Nothing here folds a member's own teams into
 * its squad (the rating does, for its own purposes; the pages do not).
 */

import type { FestivalClub } from '../tournaments/event-clubs';
import type { LiveEdition } from '../tournaments/event-keys';
import { rootClub, tieTeam } from '../tournaments/national-club-registry';
import type { NationalClub, NationalClubsFile } from '../tournaments/national-clubs-schema';
import type { PastDivision, PastEdition } from '../tournaments/past-results-schema';
import { isRatedArchiveDivision } from './rated-events';

/** The national club pages' index. */
export const NATIONAL_CLUBS_PATH = '/national-clubs';

/** A national club's page. */
export const nationalClubPath = (slug: string): string => `${NATIONAL_CLUBS_PATH}/${slug}`;

/** A live edition's team, by its file's key and the team's id there. */
export interface LiveTeamRef {
  kind: 'live';
  edition: LiveEdition;
  teamId: string;
}

/** An archived edition's team, by its division and key. */
export interface ArchivedTeamRef {
  kind: 'archive';
  edition: PastEdition;
  division: PastDivision;
  teamKey: string;
}

export interface NationalTeam {
  /** The registry club the team's name ties it to: a club, a program of one, or a joint squad. */
  club: string;
  team: LiveTeamRef | ArchivedTeamRef;
}

/** The archived teams the registry's rule ties to a club: those of the divisions the rating reads. */
function ruledTies(file: NationalClubsFile, editions: readonly PastEdition[]): NationalTeam[] {
  const out: NationalTeam[] = [];
  for (const edition of editions) {
    for (const division of edition.divisions) {
      if (!isRatedArchiveDivision(edition.id, division.name)) continue;
      for (const t of division.teams) {
        const club = tieTeam(file, t.name).club;
        if (club !== null) out.push({ club, team: { kind: 'archive', edition, division, teamKey: t.key } });
      }
    }
  }
  return out;
}

/**
 * The archived teams tied to a registry club, by hand or by the registry's rule. A program's name keeps the program
 * ('NorCal Wolves', tied by hand to NorCal Impact); siteClubOfClubs fails the build where the two name different clubs.
 */
export function archivedTies(file: NationalClubsFile, editions: readonly PastEdition[]): NationalTeam[] {
  const ruled = ruledTies(file, editions);
  const ruledClub = new Map(ruled.map(({ club, team }) => [team.kind === 'archive' ? `${team.edition.id}/${team.division.slug}/${team.teamKey}` : '', club]));
  const sites = siteClubOfClubs(file, ruled);
  const clubOfSite = new Map([...sites].map(([club, site]) => [site, club]));
  const squadOf = (joint: readonly string[]) => {
    const members = joint.map((s) => clubOfSite.get(s));
    return file.clubs.find((c) => c.joint && c.joint.members.length === members.length && members.every((m) => m !== undefined && c.joint!.members.includes(m)))?.slug;
  };
  return editions.flatMap((edition) =>
    edition.divisions.flatMap((division) =>
      division.teams.flatMap((t) => {
        const club = ruledClub.get(`${edition.id}/${division.slug}/${t.key}`) ?? (t.club !== null ? clubOfSite.get(t.club) : t.joint ? squadOf(t.joint) : undefined);
        return club === undefined ? [] : [{ club, team: { kind: 'archive' as const, edition, division, teamKey: t.key } }];
      }),
    ),
  );
}

/**
 * A live edition's teams tied to a registry club: each team whose event resolution names a curated club. The team
 * ids come in the file's order; `clubOfTeam` is the event's (src/domain/tournaments/event-clubs.ts
 * ResolvedFestivalClubs).
 */
export function liveTies(
  edition: LiveEdition,
  teamIds: readonly string[],
  clubOfTeam: ReadonlyMap<string, string>,
  clubs: readonly Pick<FestivalClub, 'slug' | 'curated'>[],
): NationalTeam[] {
  const curated = new Set(clubs.filter((c) => c.curated).map((c) => c.slug));
  return teamIds.flatMap((teamId) => {
    const club = clubOfTeam.get(teamId);
    return club !== undefined && curated.has(club) ? [{ club, team: { kind: 'live' as const, edition, teamId } }] : [];
  });
}

/** One national club's page: its own teams (its programs' among them), and its joint squads' teams. */
export interface NationalClubPage {
  club: NationalClub;
  /** The club's own teams and its programs' (`team.club` is the program's slug for those). */
  own: NationalTeam[];
  /** For a member club: each joint squad it is in that has teams, with the squad's teams. */
  squads: Array<{ squad: NationalClub; teams: NationalTeam[] }>;
}

/**
 * Every page: one per root club (no program) with at least one team of its own, a joint squad's included, in the
 * registry's order. A member club's page lists its squads' teams beside its own; a club whose only teams are its
 * squad's has no page of its own (its squad's page lists it, unlinked).
 */
export function nationalClubPages(file: NationalClubsFile, teams: readonly NationalTeam[]): NationalClubPage[] {
  const bySlug = new Map(file.clubs.map((c) => [c.slug, c]));
  const ownOf = new Map<string, NationalTeam[]>();
  for (const t of teams) {
    const root = rootClub(file, t.club);
    ownOf.set(root, [...(ownOf.get(root) ?? []), t]);
  }
  const squadsOf = new Map<string, NationalClub[]>();
  for (const c of file.clubs) for (const m of c.joint?.members ?? []) squadsOf.set(m, [...(squadsOf.get(m) ?? []), c]);
  return file.clubs
    .filter((c) => c.programOf === undefined && (ownOf.get(c.slug)?.length ?? 0) > 0)
    .map((club) => ({
      club,
      own: ownOf.get(club.slug)!,
      squads: (squadsOf.get(club.slug) ?? []).flatMap((squad) => {
        const list = ownOf.get(squad.slug) ?? [];
        return list.length > 0 ? [{ squad: bySlug.get(squad.slug)!, teams: list }] : [];
      }),
    }));
}

/** A team's edition, as one key across both kinds: the live edition's address, or the archived edition's id. */
export function teamEditionKey(t: NationalTeam['team']): string {
  return t.kind === 'live' ? t.edition.path : t.edition.id;
}

/**
 * The /clubs clubs (data/field-hockey/clubs.json) a joint squad is the squad of, in the squad's order: the clubs the
 * archive's own hand-checked ties name for the squad's tied teams (`joint`, DESIGN §51.3), else its members' `siteClub`
 * when every member has one; [] when neither says. Where both say, they must agree, and every archived team of the
 * squad must name the same clubs: a build that finds otherwise fails here (DESIGN §59.4).
 */
export function squadSiteClubs(file: NationalClubsFile, teams: readonly NationalTeam[], squad: string): string[] {
  const club = file.clubs.find((c) => c.slug === squad);
  if (!club?.joint) return [];
  const named = teams.flatMap((t) => {
    if (t.club !== squad || t.team.kind !== 'archive') return [];
    const row = t.team.division.teams.find((x) => x.key === (t.team as ArchivedTeamRef).teamKey)!;
    return row.joint ? [row.joint] : [];
  });
  const members = club.joint.members.map((m) => file.clubs.find((c) => c.slug === m)?.siteClub);
  const fromMembers = members.every((s) => s !== undefined) ? (members as string[]) : null;
  const key = (list: readonly string[]) => [...list].sort().join('+');
  for (const list of named) {
    if (key(list) !== key(named[0]!)) throw new Error(`national-clubs: ${squad}'s archived teams name different clubs (${key(list)}, ${key(named[0]!)})`);
  }
  for (const s of members) {
    if (s !== undefined && named.length > 0 && !named[0]!.includes(s)) throw new Error(`national-clubs: ${squad}'s member names siteClub ${s}, which its archived teams do not`);
  }
  return named[0] ? [...named[0]] : (fromMembers ?? []);
}

/**
 * The /clubs club each registry club is, by registry slug (DESIGN §74.1): its `siteClub`, else the one club the
 * archive's hand-checked ties (`club`, DESIGN §44.1) name for the teams the registry ties to it. Two registry clubs of
 * one /clubs club, or two /clubs clubs named for one registry club, stop the build: a club has one page. A program takes
 * no part: its page is its parent's.
 */
export function siteClubOfClubs(file: NationalClubsFile, teams: readonly NationalTeam[]): Map<string, string> {
  const out = new Map<string, string>();
  const claim = (club: string, site: string) => {
    const other = [...out].find(([c, s]) => (c === club) !== (s === site));
    if (other) throw new Error(`national-clubs: ${club} is ${site} and ${other[0]} is ${other[1]}: a club has one page`);
    out.set(club, site);
  };
  for (const c of file.clubs) if (c.siteClub !== undefined && c.programOf === undefined) claim(c.slug, c.siteClub);
  for (const t of teams) {
    if (t.team.kind !== 'archive') continue;
    const { division, teamKey } = t.team;
    const tie = division.teams.find((x) => x.key === teamKey)!.club;
    const club = file.clubs.find((c) => c.slug === t.club)!;
    if (tie !== null && club.programOf === undefined && !club.joint) claim(t.club, tie);
  }
  return out;
}
