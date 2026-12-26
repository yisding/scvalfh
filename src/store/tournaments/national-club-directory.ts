/**
 * This build's clubs at the tournaments (DESIGN §59), and which of two addresses each has its page at (§75.1): the
 * registry (data/field-hockey/national-clubs.json, §56), the teams of the live editions (./tournaments.ts) and the
 * archive's (./national-club-archive.ts), put together by the rule of src/domain/club-rating/national-club-teams.ts.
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
  nationalClubPath,
  siteClubOfClubs,
  teamEditionKey,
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

/** Every registry club with a team at a tournament here, wherever its page is, in the registry's order. */
export function getNationalClubPages(): readonly NationalClubPage[] {
  return build().pages;
}

/** One of them, or undefined (no team at any, or another build). */
export function getNationalClubPage(slug: string): NationalClubPage | undefined {
  return build().pages.find((p) => p.club.slug === slug);
}

/** How many tournaments its page lists: those a registry club has a team at, or a joint squad it is one with; 0 for one with none. */
export function tournamentsPlayed(slug: string): number {
  const page = getNationalClubPage(slug);
  return page ? new Set([...page.own, ...page.squads.flatMap((s) => s.teams)].map((t) => teamEditionKey(t.team))).size : 0;
}

/** Whether a registry club has a page of its tournaments, at either address. */
export function hasNationalClubPage(slug: string): boolean {
  return getNationalClubPage(slug) !== undefined;
}

/** The registry club this /clubs club is, when it has a team at a tournament here: what its page says of its tournaments. */
export function nationalPageOfSiteClub(siteClub: string): NationalClub | undefined {
  const [slug] = [...siteClubsOfNational()].find(([national, site]) => site === siteClub && hasNationalClubPage(national)) ?? [];
  return slug === undefined ? undefined : getNationalClubPage(slug)!.club;
}

/**
 * The one page of a registry club (DESIGN §75.1): at /clubs, with its players and programs, for one of this site's clubs;
 * at /national-clubs for every other. Every link to a club goes through here.
 */
export function clubPagePath(slug: string): string {
  const site = siteClubsOfNational().get(slug);
  return site === undefined ? nationalClubPath(slug) : `/clubs/${site}`;
}

/** The pages that are at /national-clubs, in the registry's order. */
export function pagesAtNational(pages: readonly NationalClubPage[], siteClubs: ReadonlyMap<string, string>): NationalClubPage[] {
  return pages.filter((p) => !siteClubs.has(p.club.slug));
}

/** This build's pages at /national-clubs (pagesAtNational). */
export function getNationalOnlyPages(): NationalClubPage[] {
  return pagesAtNational(getNationalClubPages(), siteClubsOfNational());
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
