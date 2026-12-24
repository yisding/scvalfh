/**
 * The Zod contract for data/<sport>/player-stats.json — each team's MaxPreps season player stats, joined
 * to data/<sport>/rosters.json on the career id (DATA-SOURCES §1.1k).
 *
 * Separate from src/store/players/player-stats.ts (the read API, which imports the file) so
 * scripts/refresh/fetch-player-stats.ts can validate what it is about to write without importing what it
 * is about to overwrite.
 *
 * Player stats cover every registry team, the independents included, like the rosters they join to: slugs and team ids
 * are checked against the registry, and the file holds exactly one entry per team.
 *
 * Invariants:
 *   1. exactly one team per registry team, unique slugs, each with its registry id
 *   2. a stat the team does not track is null for every player; a tracked one is a number or null
 *      (null only when the player is missing from the table that carries it)
 *   3. a team's status says what its players[] are: read this run, published nothing, carried
 *      forward after a failure, nothing at all after a failure, or nothing yet because no run
 *      has covered the team ('pending')
 *   4. counts are recomputed from the rows, never trusted from the file
 *   5. a team's box scores (`games`) are one per contest, each holding only the stats it tracks
 */

import { z } from 'zod';

import { httpUrl, slugId } from '../../core/schema-primitives';
import { SPORT } from '../../catalog/sports/current';
import { contentKey } from '../../core/stable-json';
import { TEAMS, getTeamBySlug } from '../../catalog/teams/teams';

/** Player stats cover every registry team, the independents included: one entry per team of TEAMS. */
const STATS_SLUGS: ReadonlySet<string> = new Set(TEAMS.map((t) => t.slug));
/** How many teams a player-stats file holds: TEAMS.length. */
export const PLAYER_STATS_TEAM_COUNT = STATS_SLUGS.size;

/** What a field player's line can hold, in display order. */
export const FIELD_STAT_KEYS = SPORT.stats.fieldKeys;

/** What a goalkeeper's line can hold, in display order. */
export const GOALIE_STAT_KEYS = SPORT.stats.goalieKeys;

export type FieldStatKey = (typeof FIELD_STAT_KEYS)[number];
export type GoalieStatKey = (typeof GOALIE_STAT_KEYS)[number];
export type FieldStats = Record<FieldStatKey, number | null>;
export type GoalieStats = Record<GoalieStatKey, number | null>;

const teamSlug = slugId.refine((slug) => STATS_SLUGS.has(slug), 'not a registry team slug');

const stat = z.number().min(0).nullable();
const fieldKey = z.enum(FIELD_STAT_KEYS);
const goalieKey = z.enum(GOALIE_STAT_KEYS);

export const FieldStatsSchema = z.object(
  Object.fromEntries(FIELD_STAT_KEYS.map((k) => [k, stat])) as Record<string, typeof stat>,
);
export const GoalieStatsSchema = z.object(
  Object.fromEntries(GOALIE_STAT_KEYS.map((k) => [k, stat])) as Record<string, typeof stat>,
);

export const PlayerStatLineSchema = z.object({
  /** The `?careerid=` key: the join to data/field-hockey/rosters.json. */
  careerId: z.string().min(1).nullable(),
  careerUrl: httpUrl.nullable(),
  /** The roster row's per-season id, when the join found one. */
  athleteId: z.string().min(1).nullable(),
  /** The roster's spelling when joined, else the stats sheet's short form. */
  fullName: z.string().min(1),
  /** As the stats sheet prints it: "K. Tsiagkas". */
  shortName: z.string().min(1),
  /** The stats sheet's number. */
  jersey: z.string().min(1).nullable(),
  /** false when the stats sheet names a player the roster does not list. */
  onRoster: z.boolean(),
  field: FieldStatsSchema.nullable(),
  goalkeeping: GoalieStatsSchema.nullable(),
});

export const TeamPlayerStatsStatus = z.enum(['ok', 'none', 'carried-forward', 'error', 'pending']);

/**
 * One game of MaxPreps' per-game TEAM totals (`team-season-game-stats/rollup/v1`): what the coach
 * entered for that game, 0 where nothing was. src/domain/players/note-stats.ts reads it to tell whether a goal,
 * assist or save a game note names is already on the stats sheet.
 */
export const GameTotalSchema = z.object({
  contestId: z.string().min(1),
  goals: z.number().int().min(0),
  assists: z.number().int().min(0),
  saves: z.number().int().min(0),
});

const boxStat = z.number().min(0);

/**
 * One player's line in one game's box score. Unlike a season line, a stat is present only when the
 * player has a number for it: the file holds hundreds of box scores, all bundled into the Worker
 * (scripts/checks/assert-budgets.ts), and a key for every untracked stat would be most of them. For the
 * same reason a box score keeps no team totals: the game page adds up the lines it shows.
 */
export const BoxScoreLineSchema = z.object({
  /** The roster's spelling when joined on the career id, else the stats sheet's short form. */
  name: z.string().min(1),
  jersey: z.string().min(1).nullable(),
  field: z.partialRecord(fieldKey, boxStat).nullable(),
  goalkeeping: z.partialRecord(goalieKey, boxStat).nullable(),
});

/**
 * One game's box score for the team, as the coach entered it on MaxPreps
 * (`team-contest-player-stats/v1`, the season rollup's shape for a single game): what the game page
 * shows. Read only for a final in the snapshot, or a contest the corrections ledger rejects, whose row in the team's
 * per-game table has a count above zero.
 */
export const BoxScoreSchema = z
  .object({
    /** The MaxPreps contest id: the snapshot game's `contestId`. */
    contestId: z.string().min(1),
    /**
     * The digest of the team's per-game row this box score was read against
     * (src/ingest/sources/maxpreps/game-stats.ts): the next run reads the box score again only when the
     * row's digest has changed, so a run makes one call per changed game, not one per game.
     */
    rowKey: z.string().min(1),
    /**
     * The version of the box-score reader it was read with (src/ingest/sources/maxpreps/box-score.ts
     * BOX_SCORE_READER), absent for the first: one read by an older version is read again though its row is the same.
     */
    reader: z.number().int().min(2).optional(),
    tracked: z.object({ field: z.array(fieldKey), goalkeeping: z.array(goalieKey) }),
    players: z.array(BoxScoreLineSchema).min(1),
    warnings: z.array(z.string()),
  })
  .refine((b) => {
    const field = new Set<string>(b.tracked.field);
    const goalie = new Set<string>(b.tracked.goalkeeping);
    return b.players.every(
      (p) =>
        Object.keys(p.field ?? {}).every((k) => field.has(k)) &&
        Object.keys(p.goalkeeping ?? {}).every((k) => goalie.has(k)),
    );
  }, 'a box score holds only the stats it tracks');

export const TeamPlayerStatsSchema = z
  .object({
    slug: teamSlug,
    teamId: z.string().min(1),
    name: z.string().min(1),
    maxprepsTeamId: z.string().min(1).nullable(),
    /** MaxPreps' human-facing stats page for the team. */
    statsUrl: httpUrl.nullable(),
    /**
     * ok              rows were read this run
     * none            MaxPreps answered "No data was found": the coach has entered no stats
     * carried-forward this run failed for this team; players[] are the previous file's rows
     * error           this run failed and there was nothing to carry forward
     * pending         no run has covered this team yet (a league left out of a `--leagues` run, or
     *                 a team added to the registry since the file was built): nothing was
     *                 fetched, so nothing is claimed — not even "the coach entered no stats"
     */
    status: TeamPlayerStatsStatus,
    /** MaxPreps' own "last updated" stamp (naive local time). */
    lastUpdated: z.string().min(1).nullable(),
    tracked: z.object({ field: z.array(fieldKey), goalkeeping: z.array(goalieKey) }),
    totals: z.object({
      field: z.partialRecord(fieldKey, z.number().min(0)),
      goalkeeping: z.partialRecord(goalieKey, z.number().min(0)),
    }),
    players: z.array(PlayerStatLineSchema),
    /**
     * Per-game team totals, read only for a team a game note credits with stats (src/domain/players/note-stats.ts
     * teamsCreditedByNotes); absent when not read, or when the read failed.
     */
    gameTotals: z.array(GameTotalSchema).optional(),
    /**
     * The team's box scores, one per final the coach entered stats for (BoxScoreSchema); absent
     * when the team has none.
     */
    games: z.array(BoxScoreSchema).optional(),
    warnings: z.array(z.string()),
    /** When THESE rows were read — older than the file's stamp when carried forward. */
    fetchedAt: z.string().nullable(),
    error: z.string().nullable(),
  })
  .refine((t) => t.status !== 'ok' || t.players.length > 0, 'status ok needs players')
  .refine(
    (t) => (t.status !== 'none' && t.status !== 'error' && t.status !== 'pending') || t.players.length === 0,
    'status none / error / pending cannot have players',
  )
  .refine(
    (t) => t.status !== 'pending' || (t.fetchedAt === null && t.maxprepsTeamId === null && t.lastUpdated === null),
    'status pending means nothing was read: no fetchedAt, no page id, no last-updated stamp',
  )
  .refine(
    (t) => !t.games || (t.status !== 'none' && t.status !== 'error' && t.status !== 'pending'),
    'status none / error / pending cannot have box scores',
  )
  .refine(
    (t) => !t.games || new Set(t.games.map((g) => g.contestId)).size === t.games.length,
    'one box score per contest',
  )
  .refine((t) => getTeamBySlug(t.slug)?.id === t.teamId, "teamId is not the registry team's")
  .refine(
    (t) => (t.status === 'carried-forward' || t.status === 'error') === (t.error !== null),
    'error is set exactly when the fetch failed',
  )
  .refine((t) => {
    const field = new Set<string>(t.tracked.field);
    const goalie = new Set<string>(t.tracked.goalkeeping);
    return t.players.every(
      (p) =>
        Object.entries(p.field ?? {}).every(([k, v]) => v === null || field.has(k)) &&
        Object.entries(p.goalkeeping ?? {}).every(([k, v]) => v === null || goalie.has(k)),
    );
  }, 'a stat the team does not track must be null for every player');

export const PlayerStatsCountsSchema = z.object({
  teams: z.number().int(),
  /** Teams with at least one player stat line. */
  teamsWithStats: z.number().int(),
  players: z.number().int(),
  goalkeepers: z.number().int(),
  /** Teams whose status is carried-forward or error. */
  errors: z.number().int(),
});

const PlayerStatsShape = z.object({
  season: z.string().min(1),
  /** ISO UTC, when the run started. */
  fetchedAt: z.string().min(1),
  source: z.object({
    id: z.literal('maxpreps-api'),
    builtBy: z.string().min(1),
    notes: z.array(z.string()),
  }),
  teams: z.array(TeamPlayerStatsSchema),
  counts: PlayerStatsCountsSchema,
});

/**
 * Any player-stats file whose teams are valid, unique and correctly counted — possibly not every
 * registry team. scripts/refresh/fetch-player-stats.ts reads the PREVIOUS file with this, so one written
 * before the other leagues were added (15 SCVAL teams), or before a team joined the registry,
 * still supplies the rows a failed team carries forward. The file the site loads is
 * PlayerStatsFileSchema.
 */
export const PlayerStatsPartialSchema = PlayerStatsShape
  .refine((f) => new Set(f.teams.map((t) => t.slug)).size === f.teams.length, 'team slugs are not unique')
  .refine((f) => {
    const c = countPlayerStats(f.teams);
    return (Object.keys(c) as Array<keyof typeof c>).every((k) => c[k] === f.counts[k]);
  }, 'counts do not match the rows');

/** The file the site loads: exactly one entry per registry team. */
export const PlayerStatsFileSchema = PlayerStatsPartialSchema.refine(
  (f) => f.teams.length === PLAYER_STATS_TEAM_COUNT,
  `expected one entry per registry team (${PLAYER_STATS_TEAM_COUNT})`,
);

export type GameTotal = z.infer<typeof GameTotalSchema>;
export type BoxScore = z.infer<typeof BoxScoreSchema> & {
  /**
   * The stats whose counts in this game the season's lines leave out, being another game's
   * (src/domain/players/box-score-fixes.ts): a rate of one is over a game fewer. Set as the site loads the file, which
   * never holds it.
   */
  uncounted?: readonly string[];
};
export type BoxScoreLine = z.infer<typeof BoxScoreLineSchema>;
export type PlayerStatLine = z.infer<typeof PlayerStatLineSchema>;
export type TeamPlayerStats = Omit<z.infer<typeof TeamPlayerStatsSchema>, 'games'> & { games?: BoxScore[] };
export type PlayerStatsCounts = z.infer<typeof PlayerStatsCountsSchema>;
export type PlayerStatsFile = z.infer<typeof PlayerStatsFileSchema>;

/** The one place the summary numbers are computed; the schema refuses a file that disagrees. */
export function countPlayerStats(teams: readonly TeamPlayerStats[]): PlayerStatsCounts {
  const players = teams.flatMap((t) => t.players);
  return {
    teams: teams.length,
    teamsWithStats: teams.filter((t) => t.players.length > 0).length,
    players: players.length,
    goalkeepers: players.filter((p) => p.goalkeeping !== null).length,
    errors: teams.filter((t) => t.status === 'carried-forward' || t.status === 'error').length,
  };
}

/**
 * The file's content with every `fetchedAt` and `error` dropped and keys sorted. Two files with the
 * same key differ only in when they were read and in a failure's message text (which can carry a
 * duration or request id), so scripts/refresh/fetch-player-stats.ts leaves the old one in place and the
 * scheduled refresh (.github/workflows/update-data.yml) has nothing to commit — the same job
 * data/field-hockey/snapshot.meta.json's `contentHash` does for the snapshot. A team's `status` stays in the
 * key, so a team going from ok to carried-forward still counts as a change.
 */
export function playerStatsContentKey(file: PlayerStatsFile): string {
  return contentKey(file, ['fetchedAt', 'error']);
}
