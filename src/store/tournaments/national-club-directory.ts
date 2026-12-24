/**
 * This build's national club pages (/national-clubs, DESIGN §59): the registry (data/field-hockey/national-clubs.json, §56)
 * and the teams of the live editions (src/store/tournaments/tournaments.ts) and the archive's
 * (src/store/tournaments/national-club-archive.ts), put together by the rule of src/domain/club-rating/national-club-teams.ts.
 *
 * Server-only: call it inside a render, `generateStaticParams`, `generateMetadata` or the sitemap. Field hockey's alone
 * (HAS_NATIONAL_CLUBS): another build has no team and no page.
 */

import { HAS_NATIONAL_CLUBS } from '../../catalog/sports/features';
import { seasonOf } from '../../domain/club-rating/rated-events';
import type { FestivalKey } from '../../domain/tournaments/event-keys';
import type { NationalClubPage, NationalTeam } from '../../domain/club-rating/national-club-teams';
import {
  archivedTies,
  liveTies,
  nationalClubPages,
  siteClubOfClubs,
} from '../../domain/club-rating/national-club-teams';
import type { NationalClub } from '../../domain/tournaments/national-clubs-schema';
import type { PastEdition } from '../../domain/tournaments/past-results-schema';
import { festivalClubOfTeam, festivalClubs, getFestival } from './live-event-files';
import { nationalArchive } from './national-club-archive';
import { rootClub } from '../../domain/tournaments/national-club-registry';
import { getNationalClubs } from './national-clubs';
import { liveEditions } from './tournaments';

/** The start day of a team's edition: the live file's first day, or the archived edition's. */
export function teamEditionStart(t: NationalTeam['team']): string {
  return t.kind === 'live' ? getFestival(t.edition.festivalKey).tournament.startDate : t.edition.start;
}

/** Its last day: the one its title is won on. A league that begins in December ends in the year it is called by. */
export function teamEditionEnd(t: NationalTeam['team']): string {
  return t.kind === 'live' ? getFestival(t.edition.festivalKey).tournament.endDate : t.edition.end ?? t.edition.start;
}

/** The season a team's edition falls in, as the rating's seasons run (August to July): '2026-27'. */
export function teamSeason(t: NationalTeam['team']): string {
  return seasonOf(teamEditionStart(t));
}

let built: { teams: NationalTeam[]; pages: NationalClubPage[] } | null = null;
let sites: ReadonlyMap<string, string> | null = null;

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

/** The registry club this /clubs club is, when it has a page: its tournament page, the other half of its own. */
export function nationalPageOfSiteClub(siteClub: string): NationalClub | undefined {
  const [slug] = [...siteClubsOfNational()].find(([national, site]) => site === siteClub && hasNationalClubPage(national)) ?? [];
  return slug === undefined ? undefined : getNationalClubPage(slug)!.club;
}

/** The /clubs club a registry club is (siteClubOfClubs), by registry slug. */
export function siteClubsOfNational(): ReadonlyMap<string, string> {
  if (!HAS_NATIONAL_CLUBS) return new Map();
  sites ??= siteClubOfClubs(getNationalClubs(), build().teams);
  return sites;
}

let archived: ReadonlyMap<string, string> | null = null;

/** The registry club an archived team is tied to, a program's team its parent's; null for a team tied to none. */
export function nationalClubOfArchivedTeam(edition: string, division: string, team: string): string | null {
  archived ??= new Map(
    build().teams.flatMap((t) =>
      t.team.kind === 'archive' ? [[`${t.team.edition.id}/${t.team.division.slug}/${t.team.teamKey}`, rootClub(getNationalClubs(), t.club)] as const] : [],
    ),
  );
  return archived.get(`${edition}/${division}/${team}`) ?? null;
}
