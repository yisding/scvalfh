/**
 * Reading the player registry and everything it is built from, from disk.
 *
 * For scripts and tests only. The registry is internal: it is never imported into a bundle, so
 * nothing here is `import`ed JSON, and no module under app/ or components/ may reach this file
 * (tests/architecture/registry-internal.test.ts holds that). Every sport's files are read in one go, whatever
 * SCVAL_SPORT is, because a person is one person in every sport.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { z, type ZodType } from 'zod';

import { AccountsFileSchema, type AccountsFile } from '../../domain/players/accounts-schema';
import { buildClubPeople, type ClubPeople, type ClubPeopleInput, type ClubPersonAccounts } from './club-people';
import { CLUB_PEOPLE_FILE, ClubPeopleFileSchema, type ClubPeopleFile, type ClubPlayerRecord } from './club-people-schema';
import { overlayPeople } from './overlay-join';
import { buildRegistry } from './build/build-registry';
import { withoutClubPeople } from './build/previous-registry';
import type { BuildInput, Sighting } from './build/sightings';
import {
  PlayerIdentitySchema,
  PlayersFileSchema,
  countPlayers,
  type PlayerIdentity,
  type PlayersFile,
} from './registry-schema';
import { type ObservationSource } from '../../domain/names/observation-sources';
import {
  EnrichmentInput,
  HistoryInput,
  FreshmanSchoolSitesInput,
  JvSchoolSitesInput,
  PlayerStatsInput,
  PriorPlayersInput,
  RostersInput,
  currentSeasonSightings,
  overlayJoinSignature,
  pastSeasonSightings,
  seasonYearOf,
} from './registry-sources';
import { buildTeamRosters } from './team-rosters/build-team-rosters';
import {
  RosterCaptureInput,
  RosterOverlayInput,
  SchoolFreshmanListsInput,
  SchoolJvListsInput,
  type TeamRostersBuildOptions,
  type TeamRostersInput,
} from './team-rosters/inputs';
import type { TeamRostersFile } from '../../domain/players/team-rosters-schema';
import { SPORT_IDS, type SportId } from '../../catalog/sports/current';
import { SPORT_LISTS_PLAYERS } from '../../catalog/sports/features';

export const PLAYERS_FILE = 'data/players.json';
export const PLAYER_IDENTITY_FILE = 'data/player-identity.json';
/** Each person's recruiting pages, under her registry id (src/domain/players/accounts-schema.ts). */
export const PLAYER_ACCOUNTS_FILE = 'data/player-accounts.json';
/** Each person's college commitment, under her registry id (src/domain/players/commits-schema.ts). */
export const COMMITMENTS_FILE = 'data/commitments.json';

/** A sport's data directory, relative to the repository: data/<sport>/ for every sport. */
export function sportDataDir(sport: SportId): string {
  return `data/${sport}`;
}

/** A sport's row → person index, written with the registry (src/domain/players/player-index-schema.ts). */
export function playerIndexFile(sport: SportId): string {
  return `${sportDataDir(sport)}/player-index.json`;
}

/** A sport's rosters as the site shows them, written with the registry (src/domain/players/team-rosters-schema.ts). */
export function teamRostersFile(sport: SportId): string {
  return `${sportDataDir(sport)}/team-rosters.json`;
}

/**
 * Files to read in place of the repository's, by their path from its root (`data/soccer/rosters-enrichment.json`),
 * each as its parsed JSON: how a test, or a what-if, builds from a changed file without writing it.
 */
export type FileOverrides = Readonly<Record<string, unknown>>;

function readJson<T>(root: string, rel: string, schema: ZodType<T>, overrides: FileOverrides = {}): T | null {
  const file = path.join(root, rel);
  if (!(rel in overrides) && !existsSync(file)) return null;
  const parsed = schema.safeParse(rel in overrides ? overrides[rel] : JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) {
    throw new Error(
      `${rel} does not read as the registry expects:\n${parsed.error.issues.slice(0, 8).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`,
    );
  }
  return parsed.data;
}

export function readPlayersFile(root: string): PlayersFile | null {
  return readJson(root, PLAYERS_FILE, PlayersFileSchema);
}

/** data/player-accounts.json, held to its whole contract; null when there is none. */
export function readAccountsFile(root: string): AccountsFile | null {
  return readJson(root, PLAYER_ACCOUNTS_FILE, AccountsFileSchema);
}

export function readPlayerIdentity(root: string): PlayerIdentity {
  return readJson(root, PLAYER_IDENTITY_FILE, PlayerIdentitySchema) ?? { notes: [], sameAs: [], rowSplits: [], distinct: [], notSame: [], names: [] };
}

/** The sources only a season's live files carry: a past season that has them was seen live. */
const LIVE_SOURCES: ReadonlySet<ObservationSource> = new Set(['maxpreps-roster', 'maxpreps-jv-roster', 'maxpreps-freshman-roster', 'enrichment', 'school-roster', 'school-jv-roster', 'school-freshman-roster', 'assembled-roster']);

/**
 * Everything the build needs, read from the repository at `root`: each sport's current files in
 * full, and each past season its files still describe (last season's stat sheets, a season's
 * all-league lists). A past season the previous registry already holds from its live files is only
 * topped up from those, never rebuilt from them.
 */
export function readBuildInput(root: string, builtBy: string, overrides: FileOverrides = {}, onto?: PlayersFile): BuildInput & { skipped: string[] } {
  // `onto`: the registry to build on in place of the file's (buildSettledRegistry, settling the overlay's join).
  const previous = onto ?? readPlayersFile(root);
  const identity = readPlayerIdentity(root);
  // The hand-kept overlay's records follow their people (src/ingest/player-registry/overlay-join.ts): who they are is the registry's word.
  const people = overlayPeople(previous);
  const accounts = readAccountsFile(root)?.players ?? [];
  const built: Array<BuildInput['built'][number]> = [];
  const sightings: Sighting[] = [];
  const skipped: string[] = [];

  // A build that lists no players (the VAL's middle schools) is never read into the registry.
  for (const sport of SPORT_IDS.filter((s) => SPORT_LISTS_PLAYERS[s])) {
    const dir = sportDataDir(sport);
    const rosters = readJson(root, `${dir}/rosters.json`, RostersInput, overrides);
    let current: string | null = null;
    if (rosters) {
      const now = currentSeasonSightings(
        {
          sport,
          rosters,
          jvRosters: readJson(root, `${dir}/jv-rosters.json`, RostersInput, overrides),
          freshmanRosters: readJson(root, `${dir}/freshman-rosters.json`, RostersInput, overrides),
          enrichment: readJson(root, `${dir}/rosters-enrichment.json`, EnrichmentInput, overrides),
          playerStats: readJson(root, `${dir}/player-stats.json`, PlayerStatsInput),
          jvSchoolSites: readJson(root, `${dir}/jv-rosters-school-sites.json`, JvSchoolSitesInput, overrides),
          freshmanSchoolSites: readJson(root, `${dir}/freshman-rosters-school-sites.json`, FreshmanSchoolSitesInput, overrides),
        },
        identity,
        people,
      );
      current = now.season;
      skipped.push(...now.skipped);
      built.push({ sport, season: now.season });
      sightings.push(...now.sightings);
    }

    const prior = readJson(root, `${dir}/prior-players.json`, PriorPlayersInput);
    const histories = (existsSync(path.join(root, dir)) ? readdirSync(path.join(root, dir)) : [])
      .filter((f) => /^history-20\d{2}-\d{2}\.json$/.test(f))
      .sort()
      .map((f) => readJson(root, `${dir}/${f}`, HistoryInput))
      .filter((h) => h !== null);
    const pastSeasons = new Set<string>([...(prior ? [prior.season] : []), ...histories.map((h) => seasonYearOf(h.season))]);
    for (const season of [...pastSeasons].sort()) {
      // The current season's own files are the fuller account of it.
      if (season === current) continue;
      const priorPlayers = prior && prior.season === season ? prior : null;
      const history = histories.find((h) => seasonYearOf(h.season) === season) ?? null;
      const sawLive = (previous?.players ?? []).some((p) =>
        p.stints.some((s) => s.sport === sport && s.season === season && s.observations.some((o) => LIVE_SOURCES.has(o.src))),
      );
      const sources: ObservationSource[] = [...(priorPlayers ? (['maxpreps-stats'] as const) : []), ...(history ? (['all-league'] as const) : [])];
      built.push(sawLive ? { sport, season, sources } : { sport, season });
      sightings.push(...pastSeasonSightings({ sport, season, priorPlayers, history }));
    }
  }
  return { previous, identity, accounts, built, sightings, builtBy, skipped };
}

/**
 * Which rows the roster overlays' records join with `registry` as the registry, every sport's as one string
 * (src/ingest/player-registry/registry-sources.ts overlayJoinSignature).
 */
export function overlayJoins(root: string, registry: PlayersFile | null, overrides: FileOverrides = {}): string {
  const identity = readPlayerIdentity(root);
  const people = overlayPeople(registry);
  return SPORT_IDS.filter((s) => SPORT_LISTS_PLAYERS[s])
    .map((sport) => {
      const dir = sportDataDir(sport);
      const rosters = readJson(root, `${dir}/rosters.json`, RostersInput, overrides);
      const enrichment = readJson(root, `${dir}/rosters-enrichment.json`, EnrichmentInput, overrides);
      return rosters ? `${sport} ${overlayJoinSignature({ sport, rosters, enrichment }, identity, people)}` : sport;
    })
    .join('\n');
}

/**
 * What one sport's rosters are built from (src/ingest/player-registry/team-rosters/build-team-rosters.ts): the registry just built, and the
 * lists as each source gives them. null for a sport with no roster file.
 */
export function readTeamRostersInput(root: string, sport: SportId, registry: PlayersFile | null, builtBy: string, overrides: FileOverrides = {}): TeamRostersInput | null {
  const dir = sportDataDir(sport);
  const rosters = readJson(root, `${dir}/rosters.json`, RosterCaptureInput, overrides);
  if (!rosters) return null;
  return {
    sport,
    builtBy,
    registry,
    rosters,
    jvRosters: readJson(root, `${dir}/jv-rosters.json`, RosterCaptureInput, overrides),
    freshmanRosters: readJson(root, `${dir}/freshman-rosters.json`, RosterCaptureInput, overrides),
    overlay: readJson(root, `${dir}/rosters-enrichment.json`, RosterOverlayInput, overrides),
    schoolJvLists: readJson(root, `${dir}/jv-rosters-school-sites.json`, SchoolJvListsInput, overrides),
    schoolFreshmanLists: readJson(root, `${dir}/freshman-rosters-school-sites.json`, SchoolFreshmanListsInput, overrides),
  };
}

/**
 * One sport's rosters as `pnpm build-players` would publish them from the repository at `root`, with `overrides`
 * read in place of its files: the registry built afresh from every sport's files, then the sport's rosters from it.
 * What the tests publish a changed overlay or capture through, so they see what the site would.
 */
export function publishTeamRosters(root: string, sport: SportId, builtBy: string, overrides: FileOverrides = {}, options: TeamRostersBuildOptions = {}): TeamRostersFile {
  const { registry } = buildSettledRegistry(root, builtBy, overrides);
  const input = readTeamRostersInput(root, sport, registry, builtBy, overrides);
  if (!input) throw new Error(`${sportDataDir(sport)}/rosters.json: no such file`);
  return buildTeamRosters(input, options);
}

/**
 * The registry as one run of `pnpm build-players` leaves it: built from the repository at `root`, and built again
 * on its own result while that changes which rows the roster overlays' records join. A record follows its person
 * (src/ingest/player-registry/overlay-join.ts) and the people are the registry's, so a build that moves a person to another row
 * (a refresh re-entered a roster) can read the overlay differently the next time. Settled here, the next run
 * finds nothing to change. `input` is the first build's: what the files held, and the registry they were built on.
 */
export function buildSettledRegistry(
  root: string,
  builtBy: string,
  overrides: FileOverrides = {},
  options: Parameters<typeof buildRegistry>[1] = {},
): { registry: PlayersFile; input: BuildInput & { skipped: string[] } } {
  const input = readBuildInput(root, builtBy, overrides);
  let registry = buildRegistry(input, options);
  let joins = overlayJoins(root, input.previous, overrides);
  for (let pass = 0; pass < 2; pass += 1) {
    const now = overlayJoins(root, registry, overrides);
    if (now === joins) break;
    joins = now;
    registry = buildRegistry(readBuildInput(root, builtBy, overrides, withPreviousClubPeople(registry, input.previous)), options);
  }
  let club = readClubPeople(root, input.previous, registry, overrides);
  // A club person a school player's new tie took is a former id of his only once the club people are built, after
  // the school build filed (or rather skipped) her pages as a club person's. Built once more on that registry, her
  // pages are his in this run, and the next run finds nothing to change.
  const filed = new Set((input.accounts ?? []).map((a) => a.playerId));
  if ([...club.absorbed.keys()].some((id) => filed.has(id))) {
    registry = buildRegistry(readBuildInput(root, builtBy, overrides, withClubPeople(registry, club)), options);
    club = readClubPeople(root, input.previous, registry, overrides);
  }
  return { registry: withClubPeople(registry, club), input };
}

/**
 * A school registry just built, with the people `previous` knew only by a club's league roster put back: what a
 * settling pass reads as the registry it builds on. The school build leaves the club people out (`withoutClubPeople`)
 * and files none of their pages (data/player-accounts.json) under a school row; it knows them by their being in the
 * registry it builds on, so a pass built on the school registry alone would read their pages as filed under nobody.
 */
export function withPreviousClubPeople(registry: PlayersFile, previous: PlayersFile | null): PlayersFile {
  if (previous === null) return registry;
  const { clubIds } = withoutClubPeople(previous);
  if (clubIds.size === 0) return registry;
  return { ...registry, players: [...registry.players, ...previous.players.filter((p) => clubIds.has(p.id))] };
}

// ---------------------------------------------------------------- the club people

/** data/volleyball/club-rosters.json, the kept copy of the club league rosters, as far as the club people are built from it. */
export const CLUB_ROSTERS_COPY = 'data/volleyball/club-rosters.json';

const ClubRostersInput = z.looseObject({
  leagues: z.array(z.looseObject({ id: z.string(), clubSeason: z.string().optional() })),
  clubSlugs: z.record(z.string(), z.string()),
  teams: z.array(
    z.looseObject({
      league: z.string(),
      division: z.string(),
      url: z.string(),
      clubId: z.union([z.string(), z.number()]),
      players: z.array(z.looseObject({ firstName: z.string(), lastName: z.string(), number: z.number().int().optional() })),
    }),
  ),
});

const MembershipsInput = z.looseObject({
  memberships: z.array(
    z.looseObject({
      playerId: z.string(),
      name: z.string(),
      sources: z.array(z.looseObject({ kind: z.string(), url: z.string(), rosterName: z.string().optional() })),
    }),
  ),
});

/** data/volleyball/club-people.json, held to its whole contract; null when there is none. */
export function readClubPeopleFile(root: string, overrides: FileOverrides = {}): ClubPeopleFile | null {
  return readJson(root, CLUB_PEOPLE_FILE, ClubPeopleFileSchema, overrides);
}

/**
 * The joins data/volleyball/club-people.json says (`alsoOn`): only its kept records', never those set aside in
 * `toMove`, whose joins rekey-club-people.ts settleClubPersonRecords keeps on the kept record.
 */
export function clubPersonJoins(players: readonly ClubPlayerRecord[]): ClubPeopleInput['joins'] {
  return players.flatMap((p) => (p.alsoOn?.length ? [{ playerId: p.playerId, rows: p.alsoOn }] : []));
}

/**
 * The volleyball club people (src/ingest/player-registry/club-people.ts) beside a school registry just built: from the kept copy of
 * the league rosters, the club ties that cite its rows, the files filed under the people, and the registry they were
 * built beside last time (`previous`, whole). None without a kept copy.
 */
export function readClubPeople(root: string, previous: PlayersFile | null, registry: PlayersFile, overrides: FileOverrides = {}): ClubPeople {
  const copy = readJson(root, CLUB_ROSTERS_COPY, ClubRostersInput, overrides);
  if (!copy) return { people: [], absorbed: new Map() };
  const ties = readJson(root, `${sportDataDir('volleyball')}/clubs.json`, MembershipsInput, overrides)?.memberships ?? [];
  const people = readClubPeopleFile(root, overrides);
  const accounts = new Map<string, ClubPersonAccounts['accounts'][number][]>(
    (readJson(root, PLAYER_ACCOUNTS_FILE, AccountsFileSchema, overrides)?.players ?? []).map((p) => [p.playerId, [...p.accounts]]),
  );
  // Her career page on her school's MaxPreps roster says her class as her own pages do (club-people-schema.ts): a
  // graduated senior's, whose roster this site does not keep. One of her pages, unless it is already filed as an account.
  for (const p of people?.players ?? []) {
    for (const s of p.sources) {
      if (s.kind !== 'maxpreps') continue;
      const had = accounts.get(p.playerId) ?? [];
      if (!had.some((a) => a.url === s.url)) accounts.set(p.playerId, [...had, { platform: 'maxpreps', url: s.url, classOf: s.statedClassYear }]);
    }
  }
  return buildClubPeople({
    sport: 'volleyball',
    copy,
    ties,
    joins: clubPersonJoins(people?.players ?? []),
    accounts: [...accounts].map(([playerId, list]) => ({ playerId, accounts: list })),
    previous,
    taken: new Set(registry.players.flatMap((p) => [p.id, ...p.formerIds])),
  });
}

/**
 * The school registry with the club people added: each previous club person a club tie now cites is a former id of that
 * school player, and the club people follow, the file sorted, counted and checked as the school build's is.
 */
export function withClubPeople(registry: PlayersFile, club: ClubPeople): PlayersFile {
  if (club.people.length === 0 && club.absorbed.size === 0) return registry;
  // A tie may still name a school player by an id the school build has since retired: she is the player that holds it.
  const holder = new Map(registry.players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p.id] as const)));
  const into = new Map<string, string[]>();
  for (const [id, named] of club.absorbed) {
    const owner = holder.get(named);
    if (owner === undefined) throw new Error(`registry: a club tie files club person ${id}'s row under ${named}, which is no player of the registry`);
    into.set(owner, [...(into.get(owner) ?? []), id]);
  }
  const school = registry.players.map((p) => (into.has(p.id) ? { ...p, formerIds: [...new Set([...p.formerIds, ...into.get(p.id)!])].sort() } : p));
  const players = [...school, ...club.people].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const file = { ...registry, counts: countPlayers(players, registry.review.length), players };
  const checked = PlayersFileSchema.safeParse(file);
  if (!checked.success) {
    throw new Error(`registry: with the club people, the file does not validate:\n${checked.error.issues.slice(0, 12).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`);
  }
  return checked.data;
}

/**
 * MaxPreps career id → its career page, from every roster and stat file that records one: the link
 * a person checks a review item against. A career no file links is left out.
 */
export function readCareerUrls(root: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) {
      for (const x of v) walk(x);
      return;
    }
    if (v === null || typeof v !== 'object') return;
    const r = v as Record<string, unknown>;
    if (typeof r.careerId === 'string' && typeof r.careerUrl === 'string' && !out.has(r.careerId)) out.set(r.careerId, r.careerUrl);
    for (const x of Object.values(r)) walk(x);
  };
  for (const sport of SPORT_IDS) {
    for (const name of ['rosters.json', 'jv-rosters.json', 'freshman-rosters.json', 'player-stats.json', 'prior-players.json']) {
      const file = path.join(root, sportDataDir(sport), name);
      if (existsSync(file)) walk(JSON.parse(readFileSync(file, 'utf8')));
    }
  }
  return out;
}
