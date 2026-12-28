/**
 * The read rules of the national club registry (data/field-hockey/national-clubs.json, DESIGN §56; the contract is
 * src/domain/tournaments/national-clubs-schema.ts): a file's validation against this site's own clubs, one event's view
 * of its clubs, and the one function that ties a team name to a club, for an event or for the rating.
 *
 * Pure: every function takes the file as a parameter (src/store/tournaments/national-clubs.ts holds the bundled one),
 * and nothing here reads the filesystem, so the site bundle, the scripts and the tests share it.
 */

import { failValidation } from '../../core/schema-primitives';
import { makeClubMatcher, type ClubMatcher, type ClubTie } from './national-club-match';
import { NationalClubsFileSchema, type ClubEvidence, type NationalClub, type NationalClubsFile } from './national-clubs-schema';

/**
 * Parse `raw` against the registry's contract, then check that every `siteClub` is a club in
 * data/field-hockey/clubs.json (`hasClub`). Throws on the first failure.
 */
export function loadNationalClubs(raw: unknown, hasClub?: (slug: string) => boolean): NationalClubsFile {
  const parsed = NationalClubsFileSchema.safeParse(raw);
  if (!parsed.success) failValidation('national-clubs', parsed.error.issues);
  const file = parsed.data;
  if (hasClub) {
    for (const c of file.clubs) {
      if (c.siteClub !== undefined && !hasClub(c.siteClub)) {
        throw new Error(`national-clubs: ${c.slug} names siteClub ${c.siteClub}, which is not a club in data/field-hockey/clubs.json`);
      }
    }
  }
  return file;
}

/** A club as one event's pages see it: its own entry, with the event's prefixes and team notes. */
export interface EventClub {
  slug: string;
  /** The club whose tournament page its teams are on: itself, or the club it is a program of (rootClub). */
  page: string;
  name: string;
  /** Every prefix tried for it at the event: its own (less any another listed club takes there) and the event's. */
  match: string[];
  region: string | null;
  california: boolean;
  norCal: boolean;
  siteClub: string | null;
  website: string | null;
  description: string | null;
  /** Notes on its teams at the event, keyed by TourneyMachine name. */
  teamNotes?: Record<string, string>;
  evidence: ClubEvidence[];
}

/** One event's clubs: when they were checked and against what, the clubs, and its team ties. */
export interface EventClubs {
  checkedOn: string;
  sources: { url: string; what: string }[];
  clubs: EventClub[];
  /** A team name tied to one of the clubs, or to none (an automatic club); none when absent. */
  teams?: { name: string; club: string | null }[];
}

/**
 * Whether a club is a California one as the registry has it: its state, its flag, or its page among this site's clubs
 * (all Californian).
 */
export function isCaliforniaClub(c: Pick<NationalClub, 'state' | 'california' | 'siteClub'>): boolean {
  return c.state === 'CA' || c.california === true || c.siteClub !== undefined;
}

/** The event's clubs, in its own order, with its overrides applied. Throws for an event the file does not have. */
export function eventClubs(file: NationalClubsFile, event: string): EventClubs {
  const e = file.events[event];
  if (!e) throw new Error(`national-clubs: no event ${event}`);
  const bySlug = new Map(file.clubs.map((c) => [c.slug, c]));
  const overrides = e.overrides ?? {};
  // An event's own prefix wins over the same prefix of another club it lists.
  const eventPrefixes = new Set(Object.values(overrides).flatMap((o) => o.match ?? []));
  const matchOf = (slug: string) => [...bySlug.get(slug)!.match.filter((m) => !eventPrefixes.has(m)), ...(overrides[slug]?.match ?? [])];
  const programsHere = (slug: string) => e.clubs.filter((x) => bySlug.get(x)!.programOf === slug);
  // A program's teams are its club's (the club's page has them all): under the club's name, and among its own where the
  // event has both.
  const clubs = e.clubs.filter((slug) => !e.clubs.includes(bySlug.get(slug)!.programOf ?? '')).map((slug): EventClub => {
    const c = bySlug.get(slug)!;
    const o = overrides[slug] ?? {};
    return {
      slug,
      page: c.programOf ?? slug,
      name: bySlug.get(c.programOf ?? slug)!.name,
      match: [slug, ...programsHere(slug)].flatMap(matchOf),
      region: c.region ?? null,
      california: isCaliforniaClub(c),
      norCal: c.norCal ?? false,
      siteClub: c.siteClub ?? null,
      website: c.website ?? null,
      description: c.description ?? null,
      ...(o.teamNotes ? { teamNotes: o.teamNotes } : {}),
      evidence: c.evidence ?? [],
    };
  });
  return { checkedOn: e.checkedOn, sources: e.sources, clubs, teams: e.teams ?? [] };
}

/** The matcher of one event's clubs: their prefixes and the event's team ties. */
export function eventMatcher(view: Pick<EventClubs, 'clubs' | 'teams'>): ClubMatcher {
  return makeClubMatcher(
    view.clubs.flatMap((c) => c.match.map((prefix) => ({ prefix, slug: c.slug }))),
    new Map((view.teams ?? []).map((t) => [t.name, t.club])),
  );
}

/**
 * The matcher of every club and the registry's `teams`: the rating's, and any reader's with no event. Given the rated
 * event a team played (its edition's id), a name tied there alone (`clubAt`) is that club's.
 */
export function globalMatcher(file: NationalClubsFile): (team: string, edition?: string) => ClubTie {
  const tie = makeClubMatcher(
    file.clubs.flatMap((c) => c.match.map((prefix) => ({ prefix, slug: c.slug }))),
    new Map(file.teams.map((t) => [t.name, t.club])),
  );
  const at = new Map(file.teams.flatMap((t) => (t.clubAt ? [[t.name, new Map(Object.entries(t.clubAt))] as const] : [])));
  return (team, edition) => {
    const club = edition === undefined ? undefined : at.get(team.trim())?.get(edition);
    return club === undefined ? tie(team) : { club, via: 'team' };
  };
}

const globals = new WeakMap<NationalClubsFile, ReturnType<typeof globalMatcher>>();

/** The club an archived edition's team is tied to by name: the registry's rule, and what it says of the name at that edition. */
export function tieArchivedTeam(file: NationalClubsFile, team: string, edition: string): ClubTie {
  let m = globals.get(file);
  if (!m) globals.set(file, (m = globalMatcher(file)));
  return m(team, edition);
}

const matchers = new WeakMap<NationalClubsFile, Map<string, ClubMatcher>>();

/**
 * The club a team name is tied to: at an event (its data name, 'festival', 'nitq'), among the clubs researched for
 * it, else among every club. A program's name is tied to the program (rootClub gives its parent).
 */
export function tieTeam(file: NationalClubsFile, team: string, event?: string): ClubTie {
  let byEvent = matchers.get(file);
  if (!byEvent) matchers.set(file, (byEvent = new Map()));
  const key = event ?? '';
  let m = byEvent.get(key);
  if (!m) byEvent.set(key, (m = event === undefined ? globalMatcher(file) : eventMatcher(eventClubs(file, event))));
  return m(team);
}

/**
 * The teams at an event that none of its clubs claims while a club of the registry would, by its own prefix (DESIGN
 * §74.1): each a line for a refresh to print, never a tie. A name can start as another club's does ("Ambush" at the
 * Winter Escape is not Charlotte Ambush), so a person adds the club to the event or a `teams` entry saying it is none.
 */
export function unclaimedTeams(file: NationalClubsFile, event: string, teams: readonly string[]): Array<{ team: string; club: string }> {
  return [...new Set(teams)].flatMap((team) => {
    if (tieTeam(file, team, event).via !== 'none') return [];
    const { club, via } = tieTeam(file, team);
    return club !== null && via === 'prefix' ? [{ team, club }] : [];
  });
}

/** The club itself, or the club it is a program of. */
export function rootClub(file: Pick<NationalClubsFile, 'clubs'>, slug: string): string {
  return file.clubs.find((c) => c.slug === slug)?.programOf ?? slug;
}

/** The club with this slug, or the one that had it before (`aliases`). */
export function findNationalClub(file: Pick<NationalClubsFile, 'clubs'>, slug: string): NationalClub | undefined {
  return file.clubs.find((c) => c.slug === slug) ?? file.clubs.find((c) => c.aliases?.includes(slug));
}
