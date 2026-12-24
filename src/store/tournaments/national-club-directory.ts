/**
 * Which team of which tournament belongs to which club of the national club registry, for the national club pages
 * (/national-clubs, DESIGN §59). The registry is data/field-hockey/national-clubs.json (§56); the editions are the live
 * family's (src/store/tournaments/tournaments.ts) and the archive's (src/store/tournaments/national-club-archive.ts).
 *
 * The rule that keeps the pages honest (§59.3):
 *
 * - **A live edition**: the event's own resolution (src/store/tournaments/live-event-files.ts), curated clubs only. A team no curated
 *   club claims takes an automatic club there, and belongs to no national club.
 * - **An archived edition**: the registry's one rule with no event (`tieTeam`), only in a division the national club
 *   rating reads (src/domain/club-rating/rated-events.ts `isRatedArchiveDivision`): there every team name has been tied or
 *   listed by hand (§52.1). Every other archived team stays untied.
 *
 * A team is tied to the club its name names: a club, a program of one (`programOf`) or a joint squad (`joint`). A page
 * is a ROOT club's: a program's teams show on its parent's page, under the program's name; a joint squad has its own
 * page, and each of its member clubs' pages lists the squad's teams too. Nothing here folds a member's own teams into
 * its squad (the rating does, for its own purposes; the pages do not).
 *
 * The pure half (`archivedTies`, `liveTies`, `nationalClubPages`) takes everything it reads as parameters, for the
 * tests; the rest reads this build's files and is server-only: call it inside a render, `generateStaticParams`,
 * `generateMetadata` or the sitemap. Field hockey's alone (HAS_NATIONAL_CLUBS): another build has no team and no page.
 */

import { isRatedArchiveDivision, seasonOf } from '../../domain/club-rating/rated-events';
import { festivalClubs, festivalClubOfTeam, getFestival, type FestivalClub, type FestivalKey } from './live-event-files';
import type { PastDivision, PastEdition } from '../../domain/tournaments/past-results-schema';
import { HAS_NATIONAL_CLUBS } from '../../catalog/sports/current';
import { liveEditions, type LiveEdition } from './tournaments';
import { nationalArchive } from './national-club-archive';
import { getNationalClubs } from './national-clubs';
import { rootClub, tieTeam } from '../../domain/tournaments/national-club-registry';
import type { NationalClub, NationalClubsFile } from '../../domain/tournaments/national-clubs-schema';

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

/** The archived teams tied to a registry club: every team of a rated division the registry's rule ties. */
export function archivedTies(file: NationalClubsFile, editions: readonly PastEdition[]): NationalTeam[] {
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
 * A live edition's teams tied to a registry club: each team whose event resolution names a curated club. The team
 * ids come in the file's order; `clubOfTeam` is the event's (src/store/tournaments/live-event-files.ts festivalClubOfTeam).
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

/** The start day of a team's edition: the live file's first day, or the archived edition's. */
export function teamEditionStart(t: NationalTeam['team']): string {
  return t.kind === 'live' ? getFestival(t.edition.festivalKey).tournament.startDate : t.edition.start;
}

/** The season a team's edition falls in, as the rating's seasons run (August to July): '2026-27'. */
export function teamSeason(t: NationalTeam['team']): string {
  return seasonOf(teamEditionStart(t));
}

/** A team's edition, as one key across both kinds: the live edition's address, or the archived edition's id. */
export function teamEditionKey(t: NationalTeam['team']): string {
  return t.kind === 'live' ? t.edition.path : t.edition.id;
}

// ---------------------------------------------------------------- this build's

let built: { teams: NationalTeam[]; pages: NationalClubPage[] } | null = null;

/**
 * This build's teams and pages, from the live editions' files and the archive given: the gates pass the archive read
 * from the repository (scripts/checks/lib/prerender/expected-families.ts), the pages this build's (`nationalArchive`).
 */
export function nationalTeamsAndPages(archive: readonly PastEdition[]): { teams: NationalTeam[]; pages: NationalClubPage[] } {
  if (!HAS_NATIONAL_CLUBS) return { teams: [], pages: [] };
  const file = getNationalClubs();
  const live = liveEditions().flatMap((e) => {
    const key: FestivalKey = e.festivalKey;
    return liveTies(
      e,
      getFestival(key).teams.map((t) => t.id),
      festivalClubOfTeam(key),
      festivalClubs(key),
    );
  });
  const teams = [...live, ...archivedTies(file, archive)];
  return { teams, pages: nationalClubPages(file, teams) };
}

function build(): { teams: NationalTeam[]; pages: NationalClubPage[] } {
  built ??= nationalTeamsAndPages(nationalArchive());
  return built;
}

/** Every national club page of this build, in the registry's order. */
export function getNationalClubPages(): readonly NationalClubPage[] {
  return build().pages;
}

/** One national club's page, or undefined (no page, or another build). */
export function getNationalClubPage(slug: string): NationalClubPage | undefined {
  return build().pages.find((p) => p.club.slug === slug);
}

/** Whether a registry club has a page here. */
export function hasNationalClubPage(slug: string): boolean {
  return getNationalClubPage(slug) !== undefined;
}

/** The registry clubs with a page whose `siteClub` is this /clubs club (HTC's two), California first. */
export function nationalPagesOfSiteClub(siteClub: string): NationalClub[] {
  return getNationalClubPages()
    .map((p) => p.club)
    .filter((c) => c.siteClub === siteClub)
    .sort((a, b) => Number(b.california ?? false) - Number(a.california ?? false));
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

/** This build's joint squads with a page that are a squad of this /clubs club. */
export function nationalSquadsOfSiteClub(siteClub: string): NationalClub[] {
  const { teams, pages } = build();
  const file = getNationalClubs();
  return pages.map((p) => p.club).filter((c) => c.joint && squadSiteClubs(file, teams, c.slug).includes(siteClub));
}

/** The /clubs clubs of a registry joint squad in this build (squadSiteClubs). */
export function siteClubsOfSquad(squad: string): string[] {
  return HAS_NATIONAL_CLUBS ? squadSiteClubs(getNationalClubs(), build().teams, squad) : [];
}
