/**
 * The clubs at one tournament, from its teams' names: which club each team plays for, and what the pages say of the
 * club (DESIGN §35, §56). src/store/tournaments/live-event-files.ts resolves every event of the build once.
 */

import { compareNames } from '../../core/name-order';
import type { FestivalFile } from './event-file-schema';
import { automaticClubName, displayTeamName, slugify, uniqueSlug } from './event-names';
import type { EventClub, EventClubs } from './national-club-registry';
import { eventMatcher } from './national-club-registry';

/** An event's clubs in the national club registry (src/domain/tournaments/national-club-registry.ts eventClubs). */
export type FestivalClubsFile = EventClubs;

export type FestivalCuratedClub = EventClub;

/**
 * A club at the festival: a curated one (the event's clubs in national-clubs.json) or one made from a team name no
 * curated club matches.
 */
export interface FestivalClub {
  slug: string;
  /** The registry club whose tournament page its teams are on (/national-clubs/<page>); null for a club made from a team name. */
  page: string | null;
  name: string;
  /**
   * Where it is from: a town ('Fremont, Calif.'), several ('Denver and Boulder, Colo.'), a region ('South Jersey') or a
   * state.
   */
  region: string | null;
  /** Its own website. */
  website: string | null;
  /** One sentence on the club. */
  description: string | null;
  california: boolean;
  norCal: boolean;
  /** Its slug in data/field-hockey/clubs.json (/clubs/<slug>), when this site has a page for it. */
  siteClub: string | null;
  /** Its teams, in the file's order: division display order, then name. */
  teamIds: string[];
  curated: boolean;
  /** Notes on its teams, by team id (the file keys them by TourneyMachine name). */
  teamNotes: Record<string, string>;
}

export interface ResolvedFestivalClubs {
  /** Every club with at least one team, A–Z by name. */
  clubs: FestivalClub[];
  /** team id → club slug, for every team. */
  clubOfTeam: Map<string, string>;
  /** Curated clubs no team matched (a club that withdrew, or a prefix that no longer fits): empty today. */
  unmatched: string[];
}

/**
 * Which club each team plays for (src/domain/tournaments/national-club-match.ts, DESIGN §56): the event's own tie of
 * the team's name if it has one (a club, or none), else the curated club with the longest `match` prefix its name
 * starts with (clubMatchText: lower case, leading age token removed), at a word boundary. A team neither ties gets an
 * automatic club named by automaticClubName ('AGH U16 2' → 'AGH'), shared by every such team of that name, whose slug
 * takes '-2' if a curated club already has it. Pure and deterministic.
 */
export function resolveFestivalClubs(festival: FestivalFile, clubs: FestivalClubsFile): ResolvedFestivalClubs {
  const tie = eventMatcher(clubs);
  const taken = new Set(clubs.clubs.map((c) => c.slug));
  const out = new Map<string, FestivalClub>(
    clubs.clubs.map((c) => [
      c.slug,
      {
        slug: c.slug,
        page: c.page,
        name: c.name,
        region: c.region,
        website: c.website ?? null,
        description: c.description ?? null,
        california: c.california,
        norCal: c.norCal,
        siteClub: c.siteClub,
        teamIds: [],
        curated: true,
        teamNotes: {},
      },
    ]),
  );
  /** automatic club name's slug base → its slug, so teams of one name share a club. */
  const automatic = new Map<string, string>();
  const clubOfTeam = new Map<string, string>();
  for (const team of festival.teams) {
    let slug: string | undefined = tie(team.name).club ?? undefined;
    if (slug === undefined) {
      const name = automaticClubName(team.name);
      const base = slugify(name) || 'club';
      slug = automatic.get(base);
      if (slug === undefined) {
        slug = uniqueSlug(base, taken);
        automatic.set(base, slug);
        out.set(slug, {
          slug,
          page: null,
          name,
          region: null,
          website: null,
          description: null,
          california: false,
          norCal: false,
          siteClub: null,
          teamIds: [],
          curated: false,
          teamNotes: {},
        });
      }
    }
    const club = out.get(slug)!;
    club.teamIds.push(team.id);
    clubOfTeam.set(team.id, slug);
    // Keys may be written as the feed spells the name ('Norcal Wolves u16') or as the pages print it; compare both
    // as printed (displayTeamName, DESIGN §35.1).
    const notes = clubs.clubs.find((c) => c.slug === slug)?.teamNotes ?? {};
    const note = Object.entries(notes).find(([name]) => displayTeamName(name) === displayTeamName(team.name))?.[1];
    if (note !== undefined) club.teamNotes[team.id] = note;
  }
  const all = [...out.values()];
  return {
    clubs: all.filter((c) => c.teamIds.length > 0).sort((a, b) => compareNames(a.name, b.name) || a.slug.localeCompare(b.slug)),
    clubOfTeam,
    unmatched: all.filter((c) => c.curated && c.teamIds.length === 0).map((c) => c.slug),
  };
}
