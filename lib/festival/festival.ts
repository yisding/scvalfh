/**
 * The read API for the tournaments of lib/festival/events.ts (DESIGN §35, §37, §49.8), each by its `FestivalKey`:
 * data/field-hockey/<event>.json (the TourneyMachine feed, normalized by scripts/fetch-festival.ts) and
 * data/field-hockey/<event>-clubs.json (which club each team plays for, researched by hand). The 2026 National
 * Hockey Festival (/festival) is `festival`, every getter's default; Shooting Star Thanksgiving 2026
 * (/shootingstar) is `shootingstar`; the NFHCA Winter Escape Showcase (/winterescape) is `winterescape`. Each National
 * Indoor Tournament Qualifier site read so far (/nitq/<site>) is `nitq/<site>`: its file is its entry in the season's
 * data/field-hockey/nitq.json (scripts/fetch-nitq.ts), all sites share nitq-clubs.json, and nitq-qualified.json holds
 * USA Field Hockey's own lists of who went on.
 *
 * Every file is imported so the build bundles them (a Worker has no project filesystem) and validated once at
 * module scope: the schemas first, then the one join they cannot see, every curated club's `siteClub` against
 * data/field-hockey/clubs.json. A bad file fails at import, and so `pnpm test` and the build fail.
 *
 * Field hockey's alone (lib/sports/current.ts HAS_FESTIVAL): another sport's build reads none of the files, every
 * getter returns an empty festival (and no NITQ site), and the routes are 404s there.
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
import bundledNitqQualified from '../../data/field-hockey/nitq-qualified.json';
import bundledWinterEscape from '../../data/field-hockey/winterescape.json';
import bundledWinterEscapeClubs from '../../data/field-hockey/winterescape-clubs.json';
import { validateData } from '../data-file';
import { getClub } from '../players/clubs';
import { FESTIVAL_EVENTS, nitqSiteEvent, type FestivalEventId, type FestivalEventInfo } from './events';
import { NITQ_SEASON, type NitqSite } from './nitq-season';
import { NitqOfficialFileSchema, NitqSeasonFileSchema, type NitqOfficialFile, type NitqSeasonFile } from './nitq-schema';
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
 * What the pages of one tournament are built from: the festival's and Shooting Star's own files, or one National
 * Indoor Tournament Qualifier site of the season, 'nitq/brighton' (DESIGN §49.8), whose pages are /nitq/brighton/….
 * The NITQ itself is no one tournament: its season hub (/nitq) reads every site.
 */
export type NitqSiteKey = `nitq/${string}`;
export type FestivalKey = Exclude<FestivalEventId, 'nitq'> | NitqSiteKey;

/** The key of a site's pages. */
export const nitqSiteKey = (slug: string): NitqSiteKey => `nitq/${slug}`;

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
/**
 * The NITQ season file (data/field-hockey/nitq.json) validated, then each site's team slugs made unique across the
 * season: the season's one follow list (`scvalfh.nitqTeams`) and its stylesheet key off a slug alone, and a club's
 * second team at a later site could otherwise share a slug with its first. A later site's colliding slug takes the
 * site's slug after it ('u16-hawks-ithaca'); none collide today. Pure: tests feed files built in memory.
 */
export function loadNitqSeason(raw: unknown): NitqSeasonFile {
  const file = validateData('nitq', NitqSeasonFileSchema, raw);
  const taken = new Set<string>();
  const sites: Record<string, FestivalFile> = {};
  // In the host table's order: an earlier site keeps its slugs.
  for (const slug of NITQ_SEASON.sites.map((s) => s.slug).filter((s) => file.sites[s])) {
    const site = file.sites[slug]!;
    const teams = site.teams.map((t) => {
      const unique = taken.has(t.slug) ? `${t.slug}-${slug}` : t.slug;
      taken.add(unique);
      return unique === t.slug ? t : { ...t, slug: unique };
    });
    sites[slug] = { ...site, teams };
  }
  return { sites };
}

/** USA Field Hockey's qualified-team lists (data/field-hockey/nitq-qualified.json), validated. */
export function loadNitqOfficial(raw: unknown): NitqOfficialFile {
  return validateData('nitq-qualified', NitqOfficialFileSchema, raw);
}

const EMPTY_SEASON: NitqSeasonFile = { sites: {} };
const EMPTY_OFFICIAL: NitqOfficialFile = { fetchedAt: '1970-01-01T00:00:00Z', url: NITQ_SEASON.qualifiedUrl, lists: [] };

const NITQ_FILE: NitqSeasonFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadNitqSeason(bundledNitq) : EMPTY_SEASON;
const NITQ_OFFICIAL: NitqOfficialFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadNitqOfficial(bundledNitqQualified) : EMPTY_OFFICIAL;
const NITQ_CLUBS: FestivalClubsFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestivalClubs(bundledNitqClubs) : EMPTY_CLUBS;

/** Every NITQ site read so far, in the host table's order, with its file. */
export interface NitqSiteData {
  site: NitqSite;
  key: NitqSiteKey;
  file: FestivalFile;
}

const NITQ_SITES: readonly NitqSiteData[] = NITQ_SEASON.sites.flatMap((site) => {
  const file = NITQ_FILE.sites[site.slug];
  return file ? [{ site, key: nitqSiteKey(site.slug), file }] : [];
});

/** The NITQ sites with a file (a posted schedule), in the host table's order. */
export function nitqSites(): readonly NitqSiteData[] {
  return NITQ_SITES;
}

/** USA Field Hockey's own lists of the teams qualified so far. */
export function getNitqOfficial(): NitqOfficialFile {
  return NITQ_OFFICIAL;
}

const FILES: ReadonlyMap<FestivalKey, FestivalFile> = new Map<FestivalKey, FestivalFile>([
  ['festival', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestival(bundled) : EMPTY],
  ['shootingstar', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestival(bundledShootingStar) : EMPTY],
  ['winterescape', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestival(bundledWinterEscape) : EMPTY],
  ...NITQ_SITES.map((s) => [s.key, s.file] as [FestivalKey, FestivalFile]),
]);

/** Each event's clubs file, validated against data/field-hockey/clubs.json, in field hockey's build only. */
const CLUBS_FILES: ReadonlyMap<FestivalKey, FestivalClubsFile> = new Map<FestivalKey, FestivalClubsFile>([
  ['festival', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestivalClubs(bundledClubs) : EMPTY_CLUBS],
  ['shootingstar', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestivalClubs(bundledShootingStarClubs) : EMPTY_CLUBS],
  ['winterescape', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadFestivalClubs(bundledWinterEscapeClubs) : EMPTY_CLUBS],
  // One curated file for the season: a club is the same club at every site.
  ...NITQ_SITES.map((s) => [s.key, NITQ_CLUBS] as [FestivalKey, FestivalClubsFile]),
]);

function known<T>(map: ReadonlyMap<FestivalKey, T>, key: FestivalKey): T {
  const v = map.get(key);
  if (v === undefined) throw new Error(`festival: no tournament ${key}`);
  return v;
}

/** Whether a key names a tournament with a file: an NITQ site not posted yet has none. */
export function hasFestival(key: string): key is FestivalKey {
  return FILES.has(key as FestivalKey);
}

/** The whole file of a tournament (the festival's by default). */
export function getFestival(key: FestivalKey = 'festival'): FestivalFile {
  return known(FILES, key);
}

/** A tournament's whole curated clubs file (its sources and checkedOn as well as the clubs). */
export function getFestivalClubsFile(key: FestivalKey = 'festival'): FestivalClubsFile {
  return known(CLUBS_FILES, key);
}

/** The NITQ season's curated clubs file. */
export function getNitqClubsFile(): FestivalClubsFile {
  return NITQ_CLUBS;
}

/** The family a tournament's pages belong to: its follow list, notice and copy. */
export function festivalEventOf(key: FestivalKey): FestivalEventId {
  return key.startsWith('nitq/') ? 'nitq' : (key as FestivalEventId);
}

/** A tournament's facts (lib/festival/events.ts): an NITQ site's are the NITQ's, with its own base, place and tournament. */
export function festivalInfo(key: FestivalKey): FestivalEventInfo {
  if (!key.startsWith('nitq/')) return FESTIVAL_EVENTS[key as FestivalEventId];
  const site = NITQ_SITES.find((s) => s.key === key);
  if (!site) throw new Error(`festival: no NITQ site ${key}`);
  return nitqSiteEvent(site.site, site.file.tournament);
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

const RESOLVED: ReadonlyMap<FestivalKey, ResolvedFestivalClubs> = new Map(
  [...FILES.keys()].map((key) => [key, resolveFestivalClubs(known(FILES, key), known(CLUBS_FILES, key))]),
);

/** Every club with a team at the tournament, A–Z. */
export function festivalClubs(key: FestivalKey = 'festival'): readonly FestivalClub[] {
  return known(RESOLVED, key).clubs;
}

/** team id → club slug, for every team of the tournament. */
export function festivalClubOfTeam(key: FestivalKey = 'festival'): ReadonlyMap<string, string> {
  return known(RESOLVED, key).clubOfTeam;
}

/** Curated NITQ clubs no team at any site matches. */
export function nitqUnmatchedClubs(): string[] {
  const matched = new Set(NITQ_SITES.flatMap((s) => known(RESOLVED, s.key).clubs.filter((c) => c.curated).map((c) => c.slug)));
  return NITQ_CLUBS.clubs.map((c) => c.slug).filter((slug) => !matched.has(slug));
}

// ---------------------------------------------------------------- route params

/** <base>/[division] params, in display order. */
export function festivalDivisionSlugs(key: FestivalKey = 'festival'): string[] {
  return getFestival(key).divisions.map((d) => d.slug);
}

/** <base>/clubs/[club] params, A–Z. */
export function festivalClubSlugs(key: FestivalKey = 'festival'): string[] {
  return known(RESOLVED, key).clubs.map((c) => c.slug);
}

/** <base>/teams/[team] params, in the file's order. */
export function festivalTeamSlugs(key: FestivalKey = 'festival'): string[] {
  return getFestival(key).teams.map((t) => t.slug);
}

/** Every NITQ site's team slugs, in site order: the season's one follow list knows them all. */
export function nitqTeamSlugs(): string[] {
  return NITQ_SITES.flatMap((s) => s.file.teams.map((t) => t.slug));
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
