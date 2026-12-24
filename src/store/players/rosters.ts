/**
 * The read API for the rosters every page shows: each registry team's varsity and JV squad, from
 * data/<sport>/team-rosters.json (src/domain/players/team-rosters-schema.ts).
 *
 * That file is this site's own account of who is on a team, built by `pnpm build-players` from the player
 * registry and the lists it was built from (src/ingest/player-registry/team-rosters-build.ts). No page reads a source's own
 * roster file: MaxPreps' roster pages (data/<sport>/rosters.json, jv-rosters.json) and the schools' own lists
 * are what a squad is BUILT from, and each squad says which of them is its list of record. So a row here is a
 * person of the registry (`playerId`, which no roster refresh and no new season changes), and what is filed
 * under a person (her recruiting pages, club ties, commitment: src/store/players/player-index.ts, clubs.ts, commits.ts)
 * finds her row by that id, with no source's row id in between.
 *
 * What this module adds to the file, at load:
 *   - each row in the shape the pages read (MergedPlayer), every value tagged with where it was read: the squad's
 *     list of record, or another page (the overlay's, or the other list's), which the team page marks †
 *   - each row's own recruiting pages (data/player-accounts.json through the player index), held to the row: a
 *     class year a page states must agree with the grade the row shows, and a MaxPreps career page shows only on
 *     a row one of whose MaxPreps rows is of that career. A page that fails is roster drift
 *     (src/domain/players/roster-drift.ts): left off the row and reported
 *   - the team's curated facts from data/<sport>/rosters-enrichment.json, which are about the team and not a row:
 *     its coaches, the pages consulted, the notes, and what other public sources showed for its roster
 *     (`otherRosters`, `schoolRoster`, `listOfRecord`)
 *   - the overlay's records no roster row answers to any more (the file's `unplaced`), reported as drift
 *
 * Both files are imported so the build bundles them (a Worker has no project filesystem) and validated once at
 * module scope, so a bad file fails at import time rather than half-way through a render. `SCVAL_TEAM_ROSTERS` /
 * `SCVAL_ROSTERS_ENRICHMENT` swap in other files through node:fs (Node only; never set them on a Worker).
 */

import { SPORT_ID } from '../../catalog/sports/current';
import { getTeamBySlug } from '../../catalog/teams/teams';
import { validateData } from '../../core/schema-primitives';
import { reportDrift } from '../../domain/players/roster-drift';
import type {
  EnrichedTeam,
  EnrichmentSource,
  ListOfRecord,
  OtherRosters,
  RosterCoach,
  RosterEnrichment,
  SchoolRoster,
} from '../../domain/players/roster-overlay-schema';
import { NOT_CHECKED, RosterEnrichmentSchema, TeamFactsFileSchema } from '../../domain/players/roster-overlay-schema';
import type { MergedPlayer } from '../../domain/players/roster-row';
import { rowOf, shownByName } from '../../domain/players/roster-row';
import { pagesForRow } from '../../domain/players/row-profiles';
import type {
  RosterListSource,
  Squad,
  SquadLevel,
  SquadList,
  TeamRostersFile,
} from '../../domain/players/team-rosters-schema';
import { SQUAD_LEVELS, TeamRostersFileSchema } from '../../domain/players/team-rosters-schema';
import type { TeamSlug } from '../../model/ids';
import { bundledRostersEnrichment } from '../bundled/rosters-enrichment';
import { bundledTeamRosters } from '../bundled/team-rosters';
import { readOverride } from '../data-file';
import { accountsOfPerson, assertPlayerIndexSeason } from './player-index';

/** Names this module in a failed override read. */
const MODULE = 'src/store/players/rosters.ts';

/** What MaxPreps' read of a team's roster page came to (src/domain/players/roster-capture-schema.ts TeamRosterStatus). */
export type TeamRosterStatus = NonNullable<SquadList['status']>;

// ---------------------------------------------------------------- the files

const file: TeamRostersFile = validateData('team-rosters', TeamRostersFileSchema, readOverride(MODULE, 'SCVAL_TEAM_ROSTERS', bundledTeamRosters));
if (file.sport !== SPORT_ID) throw new Error(`team-rosters is ${file.sport}'s, this build is ${SPORT_ID}'s`);
assertPlayerIndexSeason(file.season);

function loadEnrichment(): RosterEnrichment {
  const enrichment = validateData('rosters-enrichment', RosterEnrichmentSchema, readOverride(MODULE, 'SCVAL_ROSTERS_ENRICHMENT', bundledRostersEnrichment));
  if (enrichment.season !== file.season) {
    throw new Error(`rosters-enrichment is for season ${enrichment.season}, rosters for ${file.season}`);
  }
  const known = new Set(file.teams.map((t) => t.slug));
  for (const team of enrichment.teams) {
    if (!known.has(team.slug)) throw new Error(`rosters-enrichment: ${team.slug} / -: no such team in team-rosters.json`);
  }
  return enrichment;
}

const enrichment = loadEnrichment();
const teamFacts = validateData('rosters-enrichment team facts', TeamFactsFileSchema, readOverride(MODULE, 'SCVAL_ROSTERS_ENRICHMENT', bundledRostersEnrichment));

const OTHER_ROSTERS = new Map(teamFacts.teams.map((t) => [t.slug, t.otherRosters ?? NOT_CHECKED]));
const SCHOOL_ROSTERS = new Map(teamFacts.teams.flatMap((t) => (t.schoolRoster ? [[t.slug, t.schoolRoster] as const] : [])));
const LIST_OF_RECORD = new Map(teamFacts.teams.flatMap((t) => (t.listOfRecord ? [[t.slug, t.listOfRecord] as const] : [])));
const ENRICHMENT_BY_SLUG = new Map<string, EnrichedTeam>(enrichment.teams.map((t) => [t.slug, t]));

// What the overlay says that no squad shows (a record no roster row answers to any more, a statement the list rules out): said.
for (const u of file.unplaced) {
  reportDrift({ file: 'rosters-enrichment', teamSlug: u.teamSlug, who: u.name, key: u.key, what: u.what, leftOut: u.field ? 'field' : 'record' });
}

/** The school's own varsity roster page for the team (SchoolRosterSchema), or null when the team has not been checked. */
export function getSchoolRoster(slug: string): SchoolRoster | null {
  return SCHOOL_ROSTERS.get(slug) ?? null;
}

/** A person's choice of list of record for the team (ListOfRecordSchema), or null: the rule decides. */
export function getListOfRecord(slug: string): ListOfRecord | null {
  return LIST_OF_RECORD.get(slug) ?? null;
}

// ---------------------------------------------------------------- the squads

/** One MaxPreps or school list of a squad, as a page names it. */
export type RosterList = SquadList;

/** A team's squad at one level, as the pages read it. */
export interface TeamSquad {
  /** The list that says who is on the squad; null when no list names anybody. */
  record: RosterListSource | null;
  /** 'curated' when a person chose the list (rosters-enrichment.json `listOfRecord`). */
  chosenBy: Squad['chosenBy'];
  /** Every list known for the squad, the list of record first. */
  lists: readonly RosterList[];
  /** The players, in the list of record's own order. */
  players: MergedPlayer[];
  /** Players the list of record names who are left off because they are on the team's other squad. */
  elsewhere: number;
}

export interface MergedTeamRoster {
  slug: TeamSlug;
  /** The registry team's name (src/catalog/teams/teams.ts). */
  name: string;
  /** The list the varsity squad is read from; null when no list names anybody. */
  record: RosterListSource | null;
  /** MaxPreps' own roster page for the team: what its read came to, the page, and when it was read. */
  status: TeamRosterStatus;
  rosterUrl: string | null;
  fetchedAt: string | null;
  /** Every list known for the varsity squad, the list of record first. */
  lists: readonly RosterList[];
  /** The varsity squad, in the list of record's order. */
  players: MergedPlayer[];
  /** Rows of the varsity list of record a school source says are JV: on the JV squad, not here. */
  jvLeftOut: number;
  coaches: RosterCoach[];
  /** The non-MaxPreps sources consulted for this team. */
  sources: EnrichmentSource[];
  /** The enrichment file's notes for this team (what was tried, what was left out). */
  enrichmentNotes: string[];
  /** What other public sources showed for the current roster ('not-checked' unless the file says). */
  otherRosters: OtherRosters;
}

/** What the pages read of a team at load: each level's squad. */
interface Loaded {
  varsity: TeamSquad;
  jv: TeamSquad;
  /** null in a build that covers no freshman level. */
  freshman: TeamSquad | null;
}

/** A team's squads that list players, varsity first. */
const squadsOf = (l: Loaded): TeamSquad[] => [l.varsity, l.jv, ...(l.freshman ? [l.freshman] : [])];

/**
 * Every squad's rows, each with its player's recruiting pages. A person's pages show on one row: her varsity row,
 * else her JV row, else her freshman row (a team's JV squad never repeats a varsity player, nor its freshman squad a
 * varsity or JV one), and of two teams that both list her, the first in the file's order. A MaxPreps career page
 * shows on a varsity row one of whose MaxPreps rows is of that career, and never on a JV or freshman row.
 */
const SQUADS: ReadonlyMap<string, Loaded> = (() => {
  const out = new Map<string, Loaded>();
  const squad = (slug: string, level: SquadLevel, s: Squad): TeamSquad => ({
    record: s.record,
    chosenBy: s.chosenBy,
    lists: s.lists,
    players: s.record === null ? [] : s.players.map((l) => rowOf(slug, level, s.record as RosterListSource, l)),
    elsewhere: s.elsewhere,
  });
  for (const t of file.teams) {
    out.set(t.slug, { varsity: squad(t.slug, 'varsity', t.varsity), jv: squad(t.slug, 'jv', t.jv), freshman: t.freshman ? squad(t.slug, 'freshman', t.freshman) : null });
  }

  const home = new Map<string, MergedPlayer>();
  for (const level of SQUAD_LEVELS) {
    for (const t of file.teams) for (const p of out.get(t.slug)![level]?.players ?? []) if (p.playerId !== null && !home.has(p.playerId)) home.set(p.playerId, p);
  }
  for (const t of file.teams) {
    for (const level of SQUAD_LEVELS) {
      for (const p of out.get(t.slug)![level]?.players ?? []) {
        if (p.playerId === null || home.get(p.playerId) !== p) continue;
        const careers = file.teams.find((x) => x.slug === t.slug)![level]?.players.find((l) => l.key === p.key)?.maxpreps?.careerIds ?? [];
        const shown = pagesForRow({ season: file.season, teamSlug: t.slug, level, row: p, playerId: p.playerId, careers, accounts: accountsOfPerson(p.playerId, { shown: true }) });
        p.profiles = shown.profiles;
        shown.drift.forEach(reportDrift);
      }
    }
  }
  return out;
})();

/** The file every squad is read from: its season, when it was built from, and one entry per registry team. */
export function getRosters(): TeamRostersFile {
  return file;
}

/** The season the squads are of ("26-27"). */
export function getRosterSeason(): string {
  return file.season;
}

export function getRosterEnrichment(): RosterEnrichment {
  return enrichment;
}

/** A team's JV squad: its list of record, the other list, and its players less those on the varsity squad. */
export function getJvSquad(slug: TeamSlug): TeamSquad | undefined {
  return SQUADS.get(slug)?.jv;
}

/**
 * A team's freshman squad: its list of record, the other list, and its players less those on the varsity and JV
 * squads. undefined in a build that covers no freshman level, and for a slug that is no registry team.
 */
export function getFreshmanSquad(slug: TeamSlug): TeamSquad | undefined {
  return SQUADS.get(slug)?.freshman ?? undefined;
}

/** A team's varsity squad with the team's curated facts. undefined for a slug that is no registry team. */
export function getEnrichedTeamRoster(slug: TeamSlug): MergedTeamRoster | undefined {
  const loaded = SQUADS.get(slug);
  if (!loaded) return undefined;
  const { varsity } = loaded;
  const extra = ENRICHMENT_BY_SLUG.get(slug);
  const maxpreps = varsity.lists.find((l) => l.source === 'maxpreps');
  return {
    slug,
    name: getTeamBySlug(slug)?.name ?? slug,
    record: varsity.record,
    status: maxpreps?.status ?? 'pending',
    rosterUrl: maxpreps?.url ?? null,
    fetchedAt: maxpreps?.readAt ?? null,
    lists: varsity.lists,
    players: varsity.players,
    jvLeftOut: varsity.elsewhere,
    coaches: extra?.coaches ?? [],
    sources: extra?.sources ?? [],
    enrichmentNotes: extra?.notes ?? [],
    otherRosters: OTHER_ROSTERS.get(slug) ?? NOT_CHECKED,
  };
}

/**
 * The names a team's rows show in place of the list's own, keyed by the name they replace (a "Player #11" a
 * source named, a spelling other than the player's official name):
 * what the stats read API (src/store/players/player-stats.ts) shows on the stat lines and box scores the
 * stats run joined to those rows under MaxPreps' name.
 */
export function placeholderNames(slug: TeamSlug): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const p of SQUADS.get(slug)?.varsity.players ?? []) if (p.listedAs !== null) names.set(p.listedAs, p.fullName);
  return names;
}

/**
 * The name the site shows for a player it names by her official name: with her nickname in quotes before her last name
 * (src/domain/names/name-parts.ts), so that names show up the same everywhere, else the name itself. Read off the
 * team's varsity, JV and freshman rows, so one call serves every page that names a player of the team (a roster, a stat
 * table, a box score, a leaderboard, a commitment, a club's list), and by the spelling a source listed a row under. A
 * name two of the team's rows show two ways is shown as it is. With no team, any team's row of that name, when every
 * such row shows one name. Her other spellings are never shown: they stay in data/players.json (`aliases`).
 */
export function shownNameOf(name: string, slug?: string | null): string {
  if (slug) return SHOWN_BY_TEAM.get(slug)?.get(name) ?? name;
  return SHOWN_ANYWHERE.get(name) ?? name;
}

/** A team's rows by their official names, and by the spelling a source listed a row under (`listedAs`) as well. */
const SHOWN_BY_TEAM: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(
  [...SQUADS].map(([slug, l]) => [
    slug,
    shownByName(
      squadsOf(l).flatMap((s) => s.players).flatMap((p) =>
        [p.fullName, ...(p.listedAs !== null ? [p.listedAs] : [])].map((name) => ({ name, row: p.playerId ?? `row ${p.key}`, shown: p.shownName })),
      ),
    ),
  ]),
);

const SHOWN_ANYWHERE: ReadonlyMap<string, string> = shownByName(
  [...SQUADS.values()].flatMap((l) => squadsOf(l).flatMap((s) => s.players).map((p) => ({ name: p.fullName, row: p.shownName, shown: p.shownName }))),
);

export function getAllEnrichedRosters(): MergedTeamRoster[] {
  return file.teams.map((t) => getEnrichedTeamRoster(t.slug as TeamSlug)!);
}

/** Every team's JV squad rows, by team: what a JV player's club tie joins (src/store/clubs/clubs.ts). */
export function getAllJvSquads(): Array<{ slug: TeamSlug; players: MergedPlayer[] }> {
  return file.teams.map((t) => ({ slug: t.slug as TeamSlug, players: SQUADS.get(t.slug)!.jv.players }));
}
