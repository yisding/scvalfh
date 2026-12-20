/**
 * The read API for the tournaments of lib/festival/events.ts (DESIGN §35, §37): for each event,
 * data/field-hockey/<event>.json (the TourneyMachine feed, normalized by scripts/fetch-festival.ts) and
 * data/field-hockey/<event>-clubs.json (which club each team plays for, researched by hand). The 2026 National
 * Hockey Festival (/festival) is `festival`, every getter's default; Shooting Star Thanksgiving 2026
 * (/shootingstar) is `shootingstar`; the National Indoor Tournament Qualifier at Brighton (/nitq) is `nitq`; the NFHCA
 * Winter Escape Showcase (/winterescape) is `winterescape`.
 *
 * Both files are imported so the build bundles them (a Worker has no project filesystem) and validated once at
 * module scope: the schemas first, then the one join they cannot see, every curated club's `siteClub` against
 * data/field-hockey/clubs.json. A bad file fails at import, and so `pnpm test` and the build fail.
 *
 * Field hockey's alone (lib/sports/current.ts HAS_FESTIVAL): another sport's build reads neither file, every getter
 * returns an empty festival, and the routes are 404s there.
 *
 * Pure apart from the module-scope load: the helpers take the file as a parameter, so a view test can feed one built
 * in memory. No lib/data import (tests/data-boundary.test.ts) and no lib/sources import (build-only:
 * tests/build-only-boundary.test.ts); lib/festival/festival-names.ts holds the name rules both sides share.
 */

import bundled from '../../data/field-hockey/festival.json';
import bundledClubs from '../../data/field-hockey/festival-clubs.json';
import bundledShootingStar from '../../data/field-hockey/shootingstar.json';
import bundledShootingStarClubs from '../../data/field-hockey/shootingstar-clubs.json';
import bundledNitq from '../../data/field-hockey/nitq.json';
import bundledNitqClubs from '../../data/field-hockey/nitq-clubs.json';
import bundledWinterEscape from '../../data/field-hockey/winterescape.json';
import bundledWinterEscapeClubs from '../../data/field-hockey/winterescape-clubs.json';
import { validateData } from '../data-file';
import { getClub } from '../players/clubs';
import { FESTIVAL_EVENTS, type FestivalEventId } from './events';
import { FestivalClubsFileSchema, type FestivalClubsFile } from './festival-clubs-schema';
import { automaticClubName, clubMatchText, displayTeamName, matchesPrefix, slugify, uniqueSlug } from './festival-names';
import { FestivalFileSchema, type FestivalFile, type FestivalGame } from './festival-schema';

export type {
  FestivalDivision,
  FestivalField,
  FestivalFile,
  FestivalFormat,
  FestivalGame,
  FestivalGameStatus,
  FestivalPool,
  FestivalRecord,
  FestivalSide,
  FestivalSource,
  FestivalTeam,
  FestivalTournament,
  FestivalVenue,
} from './festival-schema';
export type { FestivalClubEvidence, FestivalClubsFile, FestivalCuratedClub } from './festival-clubs-schema';
export { FESTIVAL_EVENTS, FESTIVAL_EVENT_IDS, placementNouns, type FestivalEventId, type FestivalEventInfo } from './events';

/**
 * The festival's game length: 55 minutes for both formats (11v11: two 25-minute halves and a 5-minute half time,
 * regs §E; 7v7: four 12-minute quarters). USA Field Hockey: "The format is 55-minute games". Each event's is
 * lib/festival/events.ts `statedGameMinutes` (printed) and `scheduleGameMinutes` (the refresh schedule).
 */
export const FESTIVAL_GAME_MINUTES = FESTIVAL_EVENTS.festival.scheduleGameMinutes;

/** Parse `raw` against the festival contract (lib/festival/festival-schema.ts). Tests call it on files built in memory. */
export function loadFestival(raw: unknown): FestivalFile {
  return validateData('festival', FestivalFileSchema, raw);
}

/**
 * Parse `raw` against the clubs contract, then check that every `siteClub` is a club in data/field-hockey/clubs.json.
 * Throws on the first failure.
 */
export function loadFestivalClubs(
  raw: unknown,
  hasClub: (slug: string) => boolean = (s) => getClub(s) !== undefined,
): FestivalClubsFile {
  const file = validateData('festival-clubs', FestivalClubsFileSchema, raw);
  for (const c of file.clubs) {
    if (c.siteClub !== null && !hasClub(c.siteClub)) {
      throw new Error(`festival-clubs: ${c.slug} names siteClub ${c.siteClub}, which is not a club in data/field-hockey/clubs.json`);
    }
  }
  return file;
}

const EMPTY: FestivalFile = {
  fetchedAt: '1970-01-01T00:00:00.000Z',
  sourceVersion: 'none',
  tournament: {
    id: 'none',
    name: 'none',
    startDate: '1970-01-01',
    endDate: '1970-01-01',
    timeZone: 'America/New_York',
    utcOffset: '-05:00',
    venue: { name: 'none', address: 'none', city: 'none', state: 'none', zip: 'none', lat: 0, lng: 0 },
    resultsUrl: 'https://tourneymachine.com/',
    infoUrl: 'https://www.usafieldhockey.com/',
  },
  fields: [],
  divisions: [],
  teams: [],
  games: [],
};

const EMPTY_CLUBS: FestivalClubsFile = { checkedOn: '1970-01-01', sources: [], clubs: [] };

/**
 * Each event's file, validated, in field hockey's build; the empty festival in any other. The test is the literal
 * `process.env.SCVAL_SPORT`, which both builds replace with the sport's name (next.config.ts `env`, vite.config.ts
 * `define`), and not lib/sports/current.ts IS_FIELD_HOCKEY: the bundler folds the literal and leaves the events'
 * files (about 1.5 MB of JSON) out of every other sport's Worker, as the per-sport loaders' chains do for their files
 * (tests/sport-choices.test.ts). A flag imported from another module is not folded, so the files shipped.
 */
const FILES: Readonly<Record<FestivalEventId, FestivalFile>> =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'
    ? {
        festival: loadFestival(bundled),
        shootingstar: loadFestival(bundledShootingStar),
        nitq: loadFestival(bundledNitq),
        winterescape: loadFestival(bundledWinterEscape),
      }
    : { festival: EMPTY, shootingstar: EMPTY, nitq: EMPTY, winterescape: EMPTY };

/** Each event's clubs file, validated against data/field-hockey/clubs.json, in field hockey's build only. */
const CLUBS_FILES: Readonly<Record<FestivalEventId, FestivalClubsFile>> =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'
    ? {
        festival: loadFestivalClubs(bundledClubs),
        shootingstar: loadFestivalClubs(bundledShootingStarClubs),
        nitq: loadFestivalClubs(bundledNitqClubs),
        winterescape: loadFestivalClubs(bundledWinterEscapeClubs),
      }
    : { festival: EMPTY_CLUBS, shootingstar: EMPTY_CLUBS, nitq: EMPTY_CLUBS, winterescape: EMPTY_CLUBS };

/** The whole file of an event (the festival's by default). */
export function getFestival(event: FestivalEventId = 'festival'): FestivalFile {
  return FILES[event];
}

/** An event's whole curated clubs file (its sources and checkedOn as well as the clubs). */
export function getFestivalClubsFile(event: FestivalEventId = 'festival'): FestivalClubsFile {
  return CLUBS_FILES[event];
}

// ---------------------------------------------------------------- clubs

/** A club at the festival: a curated one (festival-clubs.json) or one made from a team name no curated club matches. */
export interface FestivalClub {
  slug: string;
  name: string;
  /** Where it is from: a town ('Fremont, Calif.'), several ('Denver and Boulder, Colo.'), a region ('South Jersey') or a state. */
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
 * Which club each team plays for. A team joins the curated club with the longest `match` prefix its name starts
 * with (clubMatchText: lower case, leading age token removed), at a word boundary. Prefixes are unique across clubs
 * (festival-clubs-schema invariant 1), and two different prefixes of one name cannot be the same length, so the
 * longest is never a tie. A team no curated club matches gets an automatic club named by automaticClubName ('AGH U16
 * 2' → 'AGH'), shared by every such team of that name, whose slug takes '-2' if a curated club already has it.
 * Pure and deterministic.
 */
export function resolveFestivalClubs(festival: FestivalFile, clubs: FestivalClubsFile): ResolvedFestivalClubs {
  const prefixes = clubs.clubs
    .flatMap((c) => c.match.map((m) => ({ prefix: m, slug: c.slug })))
    .sort((a, b) => b.prefix.length - a.prefix.length);
  const taken = new Set(clubs.clubs.map((c) => c.slug));
  const out = new Map<string, FestivalClub>(
    clubs.clubs.map((c) => [
      c.slug,
      {
        slug: c.slug,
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
    const text = clubMatchText(team.name);
    let slug = prefixes.find((p) => matchesPrefix(text, p.prefix))?.slug;
    if (slug === undefined) {
      const name = automaticClubName(team.name);
      const base = slugify(name) || 'club';
      slug = automatic.get(base);
      if (slug === undefined) {
        slug = uniqueSlug(base, taken);
        automatic.set(base, slug);
        out.set(slug, {
          slug,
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
    clubs: all.filter((c) => c.teamIds.length > 0).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.slug.localeCompare(b.slug)),
    clubOfTeam,
    unmatched: all.filter((c) => c.curated && c.teamIds.length === 0).map((c) => c.slug),
  };
}

const RESOLVED: Readonly<Record<FestivalEventId, ResolvedFestivalClubs>> = {
  festival: resolveFestivalClubs(FILES.festival, CLUBS_FILES.festival),
  shootingstar: resolveFestivalClubs(FILES.shootingstar, CLUBS_FILES.shootingstar),
  nitq: resolveFestivalClubs(FILES.nitq, CLUBS_FILES.nitq),
  winterescape: resolveFestivalClubs(FILES.winterescape, CLUBS_FILES.winterescape),
};

/** Every club with a team at the event, A–Z. */
export function festivalClubs(event: FestivalEventId = 'festival'): readonly FestivalClub[] {
  return RESOLVED[event].clubs;
}

/** team id → club slug, for every team of the event. */
export function festivalClubOfTeam(event: FestivalEventId = 'festival'): ReadonlyMap<string, string> {
  return RESOLVED[event].clubOfTeam;
}

// ---------------------------------------------------------------- route params

/** <base>/[division] params, in display order. */
export function festivalDivisionSlugs(event: FestivalEventId = 'festival'): string[] {
  return FILES[event].divisions.map((d) => d.slug);
}

/** <base>/clubs/[club] params, A–Z. */
export function festivalClubSlugs(event: FestivalEventId = 'festival'): string[] {
  return RESOLVED[event].clubs.map((c) => c.slug);
}

/** <base>/teams/[team] params, in the file's order. */
export function festivalTeamSlugs(event: FestivalEventId = 'festival'): string[] {
  return FILES[event].teams.map((t) => t.slug);
}

// ---------------------------------------------------------------- slots

/** A time slot: every game that starts at one time, on any field. */
export interface FestivalSlot {
  /** Venue wall clock: '2026-11-26T08:00:00'. */
  start: string;
  startUtc: string;
  /** startUtc + the event's scheduleGameMinutes (FESTIVAL_GAME_MINUTES by default). */
  endUtc: string;
  games: number;
}

/**
 * A short stamp of the results alone: each game's status, score and teams, each pool's order and each team's record,
 * hashed (FNV-1a, 32 bits, hex). The pages print it for the "New scores are in" poll (DESIGN §35.7) instead of
 * `fetchedAt`, because TourneyMachine moves its version about once an hour with no new result, and the refresh commits
 * that version (so the next checks stop at the 30-byte read); a stamp of the fetch time would then tell an open page
 * there were new scores when there were none.
 */
export function festivalResultsStamp(file: Pick<FestivalFile, 'games' | 'divisions' | 'teams'>): string {
  const parts = [
    ...file.games.map((g) => [g.key, g.status, g.score?.join('-') ?? '', g.sides.map((side) => side.teamId ?? '').join('|')].join(',')),
    ...file.divisions.flatMap((d) => d.pools.map((p) => `${p.id}:${p.teamIds.join('|')}`)),
    ...file.teams.map((t) => `${t.id}:${[t.record.w, t.record.l, t.record.t, t.record.pts, t.record.gf, t.record.ga].join('-')}`),
  ];
  let h = 0x811c9dc5;
  for (const ch of parts.join(';')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The distinct start times, in order, each with when its games end and how many there are. */
export function festivalSlots(
  festival: { games: readonly Pick<FestivalGame, 'start' | 'startUtc'>[] },
  gameMinutes: number = FESTIVAL_GAME_MINUTES,
): FestivalSlot[] {
  const slots = new Map<string, FestivalSlot>();
  for (const g of festival.games) {
    const slot = slots.get(g.startUtc);
    if (slot) slot.games += 1;
    else {
      const endUtc = new Date(Date.parse(g.startUtc) + gameMinutes * 60_000).toISOString().replace('.000Z', 'Z');
      slots.set(g.startUtc, { start: g.start, startUtc: g.startUtc, endUtc, games: 1 });
    }
  }
  return [...slots.values()].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
}
