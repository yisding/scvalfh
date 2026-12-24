/**
 * The read API for the tournaments of src/domain/tournaments/live-events.ts (DESIGN §35, §37, §49.8), each by its
 * `FestivalKey`: data/field-hockey/<event>.json (the TourneyMachine feed, normalized by scripts/refresh/fetch-festival.ts)
 * and the event's clubs in data/field-hockey/national-clubs.json (which club each team plays for, researched by hand,
 * DESIGN §56). `festival` is every getter's default. Each National Indoor Tournament Qualifier site read so far is
 * `nitq/<site>`: its file is its entry in the season's data/field-hockey/nitq.json (scripts/refresh/fetch-nitq.ts), all
 * sites share the registry's `nitq` event, and nitq-qualified.json holds USA Field Hockey's own lists of who went on.
 *
 * Every file is validated once at module scope (the registry by src/store/tournaments/national-clubs.ts), so a bad one fails
 * `pnpm test` and the build. Field hockey's alone (src/catalog/sports/features.ts HAS_FESTIVAL): in another sport's build
 * every getter returns an empty festival (and no NITQ site), and the routes are 404s.
 */

import bundled from '../../../data/field-hockey/festival.json';
import bundledNitqQualified from '../../../data/field-hockey/nitq-qualified.json';
import bundledNitq from '../../../data/field-hockey/nitq.json';
import bundledShootingStar from '../../../data/field-hockey/shootingstar.json';
import bundledWinterEscape from '../../../data/field-hockey/winterescape.json';
import type { FestivalClub, FestivalClubsFile, ResolvedFestivalClubs } from '../../domain/tournaments/event-clubs';
import { resolveFestivalClubs } from '../../domain/tournaments/event-clubs';
import type { FestivalFile } from '../../domain/tournaments/event-file-schema';
import { loadFestival } from '../../domain/tournaments/event-file-schema';
import type { FestivalKey, NitqSiteKey } from '../../domain/tournaments/event-keys';
import { nitqSiteKey } from '../../domain/tournaments/event-keys';
import type { FestivalEventId, FestivalEventInfo } from '../../domain/tournaments/live-events';
import { FESTIVAL_EVENTS, nitqSiteEvent } from '../../domain/tournaments/live-events';
import { eventClubs } from '../../domain/tournaments/national-club-registry';
import type { NitqOfficialFile, NitqSeasonFile } from '../../domain/tournaments/nitq-schema';
import { loadNitqOfficial, loadNitqSeason } from '../../domain/tournaments/nitq-schema';
import { NITQ_SEASON } from '../../domain/tournaments/nitq-season';
import type { NitqSite } from '../../domain/tournaments/nitq-season';
import { getNationalClubs } from './national-clubs';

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

const EMPTY_CLUBS: FestivalClubsFile = { checkedOn: '1970-01-01', sources: [], clubs: [], teams: [] };

const EMPTY_SEASON: NitqSeasonFile = { sites: {} };

const EMPTY_OFFICIAL: NitqOfficialFile = { fetchedAt: '1970-01-01T00:00:00Z', url: NITQ_SEASON.qualifiedUrl, lists: [] };

/**
 * Each event's file, validated, in field hockey's build; the empty festival in any other. The test is the literal
 * `process.env.SCVAL_SPORT`, which both builds replace with the sport's name (next.config.ts `env`, vite.config.ts
 * `define`), and not src/catalog/sports/current.ts IS_FIELD_HOCKEY: the bundler folds the literal and leaves the events'
 * files (about 1.5 MB of JSON) out of every other sport's Worker, as src/store/bundled/ does for the files every sport has. A
 * flag imported from another module is not folded, so the files would ship.
 */
const NITQ_FILE: NitqSeasonFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadNitqSeason(bundledNitq) : EMPTY_SEASON;

const NITQ_OFFICIAL: NitqOfficialFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadNitqOfficial(bundledNitqQualified) : EMPTY_OFFICIAL;

const NITQ_CLUBS: FestivalClubsFile = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? eventClubs(getNationalClubs(), 'nitq') : EMPTY_CLUBS;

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

/** Each event's clubs in the national club registry (src/domain/tournaments/national-club-registry.ts eventClubs), in field hockey's build only. */
const CLUBS_FILES: ReadonlyMap<FestivalKey, FestivalClubsFile> = new Map<FestivalKey, FestivalClubsFile>([
  ['festival', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? eventClubs(getNationalClubs(), 'festival') : EMPTY_CLUBS],
  ['shootingstar', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? eventClubs(getNationalClubs(), 'shootingstar') : EMPTY_CLUBS],
  ['winterescape', (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? eventClubs(getNationalClubs(), 'winterescape') : EMPTY_CLUBS],
  // One list of clubs for the season: a club is the same club at every site.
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

/** A tournament's clubs as the registry gives them (its sources and checkedOn as well as the clubs and team ties). */
export function getFestivalClubsFile(key: FestivalKey = 'festival'): FestivalClubsFile {
  return known(CLUBS_FILES, key);
}

/** The NITQ season's clubs. */
export function getNitqClubsFile(): FestivalClubsFile {
  return NITQ_CLUBS;
}

/** A tournament's facts (src/domain/tournaments/live-events.ts): an NITQ site's are the NITQ's, with its own base, place and tournament. */
export function festivalInfo(key: FestivalKey): FestivalEventInfo {
  if (!key.startsWith('nitq/')) return FESTIVAL_EVENTS[key as FestivalEventId];
  const site = NITQ_SITES.find((s) => s.key === key);
  if (!site) throw new Error(`festival: no NITQ site ${key}`);
  return nitqSiteEvent(site.site, site.file.tournament);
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
