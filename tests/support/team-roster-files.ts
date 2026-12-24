/**
 * One made-up team's rosters, built the whole way a real build does: from the source files' shapes through the registry
 * to the squads, so a rule held on them is a rule of `pnpm build-players`.
 */

import { expect } from 'vitest';

import { formatTeamRosters, TeamRostersFileSchema, type RosterLine, type Squad } from '../../src/domain/players/team-rosters-schema';
import { buildRegistry } from '../../src/ingest/player-registry/build/build-registry';
import type { PlayerIdentity } from '../../src/ingest/player-registry/registry-schema';
import { currentSeasonSightings } from '../../src/ingest/player-registry/registry-sources';
import { buildTeamRosters } from '../../src/ingest/player-registry/team-rosters/build-team-rosters';
import { NO_IDENTITY } from './registry-rows';

export const SCHOOL = 'https://school.test/roster';
export const NEWS = 'https://news.test/story';

let n = 0;
/** A MaxPreps roster row: its own athlete and career ids unless given. */
export function row(fullName: string, over: Record<string, unknown> = {}) {
  n += 1;
  const [firstName, ...last] = fullName.split(' ');
  return {
    athleteId: `a${n}`, careerProfileId: `guid-${n}`, careerId: `c${n}`, careerUrl: `https://www.maxpreps.com/athlete/c${n}`,
    firstName, lastName: last.join(' ') || null, fullName, jersey: null as string | null, grade: null as number | null,
    positions: [] as string[], height: null as string | null, isCaptain: false, ...over,
  };
}
type Row = ReturnType<typeof row>;

/** An overlay record for a row: every field blank unless given. */
export function record(r: Row, over: Record<string, unknown> = {}) {
  return { athleteId: r.athleteId, fullName: r.fullName, sourceName: null, level: null, grade: null, positions: null, jersey: null, height: null, conflicts: [], ...over };
}

/** What a test says of the team; everything it leaves out is absent. */
export interface Files {
  varsity?: Row[];
  jv?: Row[] | null;
  /** Overlay records for the team's MaxPreps rows. */
  records?: ReturnType<typeof record>[];
  /** The school's own varsity list (otherRosters `listed`). */
  listed?: Array<{ firstName: string; lastName: string; position: string | null; jersey?: string; grade?: number; height?: string; captain?: boolean; source?: string }>;
  /** The list is one this site put together (otherRosters `assembledHere`). */
  assembled?: boolean;
  /** The school's own JV list. */
  schoolJv?: Array<{ name: string; jersey?: string | null; grade?: number | null; position?: string | null; height?: string | null; captain?: boolean }>;
  listOfRecord?: { varsity?: 'maxpreps' | 'school'; jv?: 'maxpreps' | 'school'; basis: string };
  /** Another page's grade for a player of the school's list (the overlay's `listedFills`). */
  listedFills?: Array<{
    firstName: string;
    lastName: string;
    grade?: { value: number; derived: boolean; kind: string; source: string; confidence: string; note: string | null };
    positions?: { value: string[]; kind: string; source: string; confidence: string; note: string | null };
    height?: { value: string; inches: number; kind: string; source: string; confidence: string; note: string | null };
  }>;
  /** The official names a person decided (data/player-identity.json `names`). */
  names?: PlayerIdentity['names'];
  /** MaxPreps' freshman page; absent: the build has no freshman level. */
  freshman?: Row[] | null;
  /** The school's own freshman lists, one per team it fields (`squad` names it where it fields two). */
  schoolFreshman?: Array<{ squad: string | null; players: Array<{ name: string; jersey?: string | null; grade?: number | null }> }>;
}

/** One team ("alpha", field hockey, 26-27) built from the files given, and what the build warned of. */
export function publish(files: Files): { varsity: Squad; jv: Squad; freshman?: Squad; warnings: string[]; unplaced: string[] } {
  const capture = (players: Row[], level: string) => ({
    season: '26-27', fetchedAt: '2026-12-05T15:00:00.000Z',
    teams: [{ slug: 'alpha', status: players.length ? ('ok' as const) : ('empty' as const), rosterUrl: `https://www.maxpreps.com/alpha/${level}/roster/`, fetchedAt: '2026-12-05T15:00:00.000Z', players }],
  });
  const rosters = capture(files.varsity ?? [], 'varsity');
  const jvRosters = files.jv === null || files.jv === undefined ? null : capture(files.jv, 'jv');
  const overlay = {
    season: '26-27', capturedAt: '2026-12-05',
    teams: [{
      slug: 'alpha',
      players: files.records ?? [],
      ...(files.listed ? { otherRosters: { status: 'listed', checkedOn: '2026-11-26', source: SCHOOL, summary: 'the list', ...(files.assembled ? { assembledHere: true as const } : {}), players: files.listed } } : {}),
      ...(files.listOfRecord ? { listOfRecord: files.listOfRecord } : {}),
      ...(files.listedFills ? { listedFills: files.listedFills } : {}),
    }],
  };
  const schoolJvLists = files.schoolJv
    ? { teams: [{ slug: 'alpha', pageUrl: `${SCHOOL}/jv`, season: '2026-27', checkedOn: '2026-11-20', players: files.schoolJv.map((p) => ({ jersey: null, grade: null, position: null, height: null, captain: false, ...p })) }] }
    : null;
  const freshmanRosters = files.freshman === null || files.freshman === undefined ? null : capture(files.freshman, 'freshman');
  const schoolFreshmanLists = files.schoolFreshman
    ? {
        teams: files.schoolFreshman.map((t) => ({
          slug: 'alpha', squad: t.squad, pageUrl: null, season: '2026-27', checkedOn: '2026-12-15',
          players: t.players.map((p) => ({ jersey: null, grade: null, position: null, height: null, captain: false, ...p })),
        })),
      }
    : null;
  const identity: PlayerIdentity = { ...NO_IDENTITY, names: files.names ?? [] };
  const { sightings } = currentSeasonSightings(
    { sport: 'field-hockey', rosters, jvRosters, freshmanRosters, enrichment: overlay, playerStats: null, jvSchoolSites: schoolJvLists, freshmanSchoolSites: schoolFreshmanLists },
    identity,
  );
  const registry = buildRegistry({ previous: null, identity, built: [{ sport: 'field-hockey', season: '26-27' }], sightings, builtBy: 'test' });
  const warnings: string[] = [];
  const file = buildTeamRosters(
    { sport: 'field-hockey', builtBy: 'test', registry, rosters, jvRosters, overlay, schoolJvLists, freshmanRosters, schoolFreshmanLists },
    { onWarning: (w) => warnings.push(w) },
  );
  expect(TeamRostersFileSchema.parse(JSON.parse(formatTeamRosters(file)))).toEqual(file);
  return { ...file.teams[0], warnings, unplaced: file.unplaced.map((u) => `${u.name}: ${u.what}`) };
}

export const shown = (l: RosterLine) => `${l.name} #${l.jersey ?? '-'} ${l.grade ?? '-'} ${l.positions.join('/') || '-'}`;
export const cite = (overrides: Record<string, unknown>) => ({ kind: 'news', source: NEWS, ...overrides });
