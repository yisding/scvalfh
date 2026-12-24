/**
 * The contract of a MaxPreps roster capture, data/<sport>/rosters.json (and jv-rosters.json, the same shape): every
 * registry team's roster as its page printed it, one entry per team (DATA-SOURCES §1.1j). It is a source, not what a
 * page shows: the squads the pages list are built from it (src/ingest/player-registry/team-rosters/). Kept apart from
 * any reader, so scripts/refresh/fetch-rosters.ts can check what it is about to write.
 *
 * Invariants:
 *   1. exactly one team per registry team, unique slugs, each with its registry id and division
 *   2. grade and its label are set together or null together, and agree
 *   3. position is exactly positions joined with ", " (what MaxPreps' table prints)
 *   4. height and heightInches are set together or null together
 *   5. a team's status says what its players[] are: read this run, empty upstream, carried forward
 *      from the previous file after a failure, nothing at all after a failure, or nothing yet
 *      because no run has covered the team ('pending')
 *   6. counts are recomputed from the rows, never trusted from the file
 */

import { z } from 'zod';
import { ALL_DIVISIONS } from '../../catalog/leagues/leagues';
import { TEAMS, getTeamBySlug } from '../../catalog/teams/teams';
import { httpUrl, slugId } from '../../core/schema-primitives';
import { contentKey } from '../../core/stable-json';
import { GRADE_CLASSES } from './class-years';

/** Rosters cover every registry team, the independents included: one entry per team of TEAMS. */
const ROSTER_SLUGS: ReadonlySet<string> = new Set(TEAMS.map((t) => t.slug));

const ROSTER_DIVISIONS: ReadonlySet<string> = new Set(ALL_DIVISIONS.map((d) => d.id));

/** How many teams a rosters file holds: TEAMS.length. */
export const ROSTER_TEAM_COUNT = ROSTER_SLUGS.size;

export const registryTeamSlug = slugId.refine((slug) => ROSTER_SLUGS.has(slug), 'not a registry team slug');

const division = slugId.refine((d) => ROSTER_DIVISIONS.has(d), 'not a registry division');

/** A team entry must carry its own registry id and division, not another team's. */
function agreesWithRegistry(t: { slug: string; teamId: string; division: string }): boolean {
  const team = getTeamBySlug(t.slug);
  return team !== undefined && team.id === t.teamId && team.division === t.division;
}

export const RosterPlayerSchema = z
  .object({
    /** MaxPreps per-season athlete GUID: a returning player gets a new one each year. */
    athleteId: z.string().min(1).nullable(),
    /** MaxPreps per-season roster-membership GUID. */
    rosterId: z.string().min(1).nullable(),
    /** MaxPreps' stable person id, the same across seasons. */
    careerProfileId: z.string().min(1).nullable(),
    /** The `?careerid=` short key in the career URL: the public identifier in links. */
    careerId: z.string().min(1).nullable(),
    firstName: z.string().min(1).nullable(),
    lastName: z.string().min(1).nullable(),
    /** As the table prints it. Never empty. */
    fullName: z.string().min(1),
    /** A string on purpose: "00" and "21/88" occur. null when blank. */
    jersey: z.string().min(1).nullable(),
    /** 9–12, or null when the coach left it blank. */
    grade: z.number().int().min(9).max(12).nullable(),
    /** "Sr." / "Jr." / "So." / "Fr.", or null: always in step with `grade`. */
    gradeClass: z.enum(GRADE_CLASSES).nullable(),
    /** position1..3 in order, blanks dropped (F / M / D / G observed). */
    positions: z.array(z.string().min(1)),
    /** `positions` joined with ", ": exactly the table's Position cell; null when blank. */
    position: z.string().min(1).nullable(),
    /** `5'7"`, as MaxPreps prints it; null when heightFeet is blank. */
    height: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"').nullable(),
    /** Total inches, or null. */
    heightInches: z.number().int().min(1).nullable(),
    isCaptain: z.boolean(),
    careerUrl: httpUrl.nullable(),
    /** When the row was created on MaxPreps (naive local time). */
    createdOn: z.string().nullable(),
  })
  .refine(
    (p) => (p.grade === null) === (p.gradeClass === null),
    'grade and gradeClass must be set together',
  )
  .refine(
    (p) => p.grade === null || GRADE_CLASSES[p.grade - 9] === p.gradeClass,
    'grade and gradeClass disagree',
  )
  .refine(
    (p) => (p.positions.length ? p.positions.join(', ') : null) === p.position,
    'position must be positions joined with ", "',
  )
  .refine(
    (p) => (p.height === null) === (p.heightInches === null),
    'height and heightInches must be set together',
  );

export const TeamRosterStatus = z.enum(['ok', 'empty', 'carried-forward', 'error', 'pending']);

export const TeamRosterSchema = z
  .object({
    slug: registryTeamSlug,
    /** The registry id (src/catalog/teams/teams.ts) — the join key to the snapshot. */
    teamId: z.string().min(1),
    /** The GUID the page itself reports; null when the page was not read. */
    maxprepsTeamId: z.string().min(1).nullable(),
    name: z.string().min(1),
    division,
    rosterUrl: httpUrl.nullable(),
    /**
     * ok              rows were read from the page this run
     * empty           the page was read and MaxPreps publishes no athletes
     * carried-forward this run failed for this team; players[] are the previous file's rows
     * error           this run failed and there was nothing to carry forward
     * pending         no run has covered this team yet (a league left out of a `--leagues` run, or
     *                 a team added to the registry since the file was built): nothing was
     *                 fetched, so nothing is claimed — not even "MaxPreps has no players"
     */
    status: TeamRosterStatus,
    /** MaxPreps' own count (excludes soft-deleted rows); null when no page was ever read. */
    athleteCount: z.number().int().min(0).nullable(),
    staffCount: z.number().int().min(0).nullable(),
    players: z.array(RosterPlayerSchema),
    /** Soft-deleted rows dropped by the parser. */
    deletedRows: z.number().int().min(0),
    warnings: z.array(z.string()),
    /** When THESE rows were read — older than the file's stamp when carried forward. */
    fetchedAt: z.string().nullable(),
    error: z.string().nullable(),
  })
  .refine((t) => t.status !== 'ok' || t.players.length > 0, 'status ok needs players')
  .refine((t) => t.status !== 'empty' || t.players.length === 0, 'status empty cannot have players')
  .refine((t) => t.status !== 'error' || t.players.length === 0, 'status error cannot have players')
  .refine((t) => t.status !== 'pending' || t.players.length === 0, 'status pending cannot have players')
  .refine(
    (t) => t.status !== 'pending' || (t.fetchedAt === null && t.maxprepsTeamId === null),
    'status pending means nothing was read: no fetchedAt, no page id',
  )
  .refine(agreesWithRegistry, 'teamId or division is not the registry team\'s')
  .refine(
    (t) => (t.status === 'carried-forward' || t.status === 'error') === (t.error !== null),
    'error is set exactly when the fetch failed',
  )
  .refine(
    (t) => (t.status === 'ok' || t.status === 'empty' || t.status === 'carried-forward') === (t.athleteCount !== null),
    'athleteCount is set exactly when a page was read (this run, or the one a carried-forward team keeps)',
  );

export const RosterCountsSchema = z.object({
  teams: z.number().int(),
  players: z.number().int(),
  withGrade: z.number().int(),
  withPosition: z.number().int(),
  withJersey: z.number().int(),
  withHeight: z.number().int(),
  captains: z.number().int(),
  /** Teams whose status is carried-forward or error. */
  errors: z.number().int(),
});

const RostersShape = z.object({
  season: z.string().min(1),
  /** ISO UTC, when the run started. */
  fetchedAt: z.string().min(1),
  source: z.object({
    id: z.literal('maxpreps-html'),
    builtBy: z.string().min(1),
    notes: z.array(z.string()),
  }),
  teams: z.array(TeamRosterSchema),
  counts: RosterCountsSchema,
});

/**
 * Any rosters file whose teams are valid, unique and correctly counted — possibly not every
 * registry team. This is how scripts/refresh/fetch-rosters.ts reads the PREVIOUS file: one written before
 * a league or a team joined the registry still supplies the rows a failed team carries forward. A whole
 * file is RostersSchema.
 */
export const RostersPartialSchema = RostersShape
  .refine((r) => new Set(r.teams.map((t) => t.slug)).size === r.teams.length, 'team slugs are not unique')
  .refine((r) => {
    const c = countRosters(r.teams);
    return (Object.keys(c) as Array<keyof typeof c>).every((k) => c[k] === r.counts[k]);
  }, 'counts do not match the rows');

/** A whole file: exactly one entry per registry team. */
export const RostersSchema = RostersPartialSchema.refine(
  (r) => r.teams.length === ROSTER_TEAM_COUNT,
  `expected one entry per registry team (${ROSTER_TEAM_COUNT})`,
);

export type RosterPlayer = z.infer<typeof RosterPlayerSchema>;

export type TeamRoster = z.infer<typeof TeamRosterSchema>;

export type RosterCounts = z.infer<typeof RosterCountsSchema>;

export type Rosters = z.infer<typeof RostersSchema>;

/** The one place the summary numbers are computed; the schema refuses a file that disagrees. */
export function countRosters(teams: readonly TeamRoster[]): RosterCounts {
  const players = teams.flatMap((t) => t.players);
  return {
    teams: teams.length,
    players: players.length,
    withGrade: players.filter((p) => p.grade !== null).length,
    withPosition: players.filter((p) => p.position !== null).length,
    withJersey: players.filter((p) => p.jersey !== null).length,
    withHeight: players.filter((p) => p.height !== null).length,
    captains: players.filter((p) => p.isCaptain).length,
    errors: teams.filter((t) => t.status === 'carried-forward' || t.status === 'error').length,
  };
}

/**
 * The file's content with every `fetchedAt` and `error` dropped and keys sorted. Two files with the
 * same key differ only in when they were read and in a failure's message text, so
 * scripts/refresh/fetch-rosters.ts leaves the old one in place and a run that found nothing new commits
 * nothing — the same guard as playerStatsContentKey. A team's `status` stays in the key.
 */
export function rostersContentKey(file: Rosters): string {
  return contentKey(file, ['fetchedAt', 'error']);
}
