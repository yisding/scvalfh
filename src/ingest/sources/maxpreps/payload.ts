/**
 * What MaxPreps' league, standings, schedule and team feeds answer (zod). Every schema lets unknown fields through and
 * is strict about the fields read, so a change upstream fails the read instead of writing garbage.
 */

import { z } from 'zod';

export const envelope = <T extends z.ZodTypeAny>(data: T) =>
  z.looseObject({
    status: z.union([z.number(), z.string()]).optional(),
    message: z.unknown().optional(),
    data,
  });

/** GET /leagues/{leagueId}/v1 — the season-key assertion (DATA-SOURCES §1.1f). */
export const LeagueMetaSchema = z.looseObject({
  leagueId: z.string(),
  name: z.string(),
  sportSeasonId: z.string(),
  sportSeasonName: z.string().nullable().optional(),
  year: z.string(),
  season: z.string().nullable().optional(),
  teamLevel: z.string().nullable().optional(),
  sectionId: z.string().nullable().optional(),
  sectionName: z.string().nullable().optional(),
  stateCode: z.string().nullable().optional(),
  canonicalUrl: z.string().nullable().optional(),
});

export type LeagueMeta = z.infer<typeof LeagueMetaSchema>;

/** GET /leagues/{leagueId}/standings/v1?sportseasonid= (DATA-SOURCES §1.1a). */
export const StandingsRowSchema = z.looseObject({
  schoolId: z.string(),
  schoolName: z.string(),
  schoolNameAcronym: z.string().nullable(),
  schoolFormattedName: z.string().nullable().optional(),
  teamCanonicalUrl: z.string().nullable(),
  schoolMascotUrl: z.string().nullable().optional(),
  schoolColor1: z.string().nullable(),
  schoolColor2: z.string().nullable(),
  conferenceWins: z.number(),
  conferenceLosses: z.number(),
  conferenceTies: z.number(),
  overallWins: z.number(),
  overallLosses: z.number(),
  overallTies: z.number(),
  // League-only GF / GA. (MaxPreps calls goals "points".)
  conferencePoints: z.number(),
  conferencePointsAgainst: z.number(),
  points: z.number(),
  pointsAgainst: z.number(),
  conferenceContestsPlayed: z.number(),
  overallContestsPlayed: z.number(),
  conferenceStandingPlacement: z.number().nullable(),
  conferenceWinningPercentage: z.number(),
  winningPercentage: z.number(),
  streak: z.number(),
  streakResult: z.string().nullable(),
  homeWins: z.number(),
  homeLosses: z.number(),
  homeTies: z.number(),
  awayWins: z.number(),
  awayLosses: z.number(),
  awayTies: z.number(),
  neutralWins: z.number(),
  neutralLosses: z.number(),
  neutralTies: z.number(),
  // null on a row that has never played: Red Bluff's 0-0-0 EAL row (2026-10-04). Read as '' so the
  // inferred type, ReportedRecord and the snapshot schema stay `string`.
  modifiedOn: z.string().nullable().transform((v) => v ?? ''),
  sportSeasonId: z.string().nullable().optional(),
});

export type StandingsRow = z.infer<typeof StandingsRowSchema>;

export const StandingsResponseSchema = envelope(z.array(StandingsRowSchema));

/**
 * One entry of contest.teams[] (DATA-SOURCES §1.1b).
 *
 * `teamId` and `name` are nullable: an opponent MaxPreps has not named yet ("TBA") arrives as
 * `teamId: null, name: null, isTeamTBA: true` (Ann Sobrato 64c8188b, Stevenson 55207683, University
 * 64e0b2e5 on 2026-10-02), and one such row must never reject a whole feed. `splitTbaRows` removes
 * those rows before anything reads a side (DATA-SOURCES §5.1 step 1).
 */
export const ContestTeamSchema = z.looseObject({
  teamId: z.string().nullable(),
  name: z.string().nullable(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  formattedName: z.string().nullable().optional(),
  mascot: z.string().nullable().optional(),
  schoolNameAcronym: z.string().nullable().optional(),
  teamCanonicalUrl: z.string().nullable().optional(),
  color1: z.string().nullable().optional(),
  color2: z.string().nullable().optional(),
  /** null before the game. NEVER coerce to 0 (DATA-SOURCES §5.1). */
  score: z.number().nullable(),
  result: z.string().nullable(),
  /** 0 = home, 1 = away, 2 = neutral (DATA-SOURCES §1.1g). */
  homeAwayType: z.number(),
  /** 0 = league / conference, 1 = non-conference (DATA-SOURCES §1.1g). */
  contestType: z.number(),
  index: z.number().nullable().optional(),
  isForfeit: z.boolean(),
  isTeamTBA: z.boolean(),
  isDeleted: z.boolean(),
  dnp: z.boolean().nullable().optional(),
});

export type ContestTeam = z.infer<typeof ContestTeamSchema>;

export const ContestSchema = z.looseObject({
  contestId: z.string(),
  /** Naive local school time, America/Los_Angeles. */
  date: z.string(),
  dateCode: z.number().nullable().optional(),
  location: z.string().nullable().optional(),
  details: z.string().nullable().optional(),
  modifiedOn: z.string().nullable().optional(),
  isDeleted: z.boolean().nullable().optional(),
  hasResult: z.boolean().nullable().optional(),
  sportSeasonId: z.string().nullable().optional(),
  /**
   * The tournament and bracket GUIDs of a bracket game, else the all-zero GUID (TBA_TEAM_ID) on every ordinary
   * row read 2026-10-29, including the crossovers and 2025's EAL Super Regional rows; the 2025 CCS rows carry
   * the championship's id (CCS.tournament.id's 2025 counterpart). src/ingest/sources/maxpreps/games.ts copies a real GUID into
   * Game.bracket; src/domain/games/classify.ts rule 1c tags on it.
   */
  tournamentId: z.string().nullable().optional(),
  tournamentBracketId: z.string().nullable().optional(),
  teams: z.array(ContestTeamSchema),
});

export const TeamCalculatedSchema = z.looseObject({
  /** null for an unnamed (TBA) side, like ContestTeamSchema.teamId. */
  teamId: z.string().nullable(),
  resultString: z.string().nullable().optional(),
  calculatedTeamContestResult: z.number().nullable().optional(),
  currentLiveScore: z.number().nullable().optional(),
});

export const CalculatedFieldsSchema = z.looseObject({
  contestId: z.string(),
  title: z.string().nullable().optional(),
  /** 1 Deleted · 2 Pregame · 3 InProgress · 4 Final · 5 ScoreNotReported (DATA-SOURCES §1.1g). */
  contestState: z.number(),
  canonicalUrl: z.string().nullable(),
  description: z.string().nullable().optional(),
  /** Trust these, not dateCode (DATA-SOURCES §1.1g / risk 10). */
  isDateTba: z.boolean(),
  isTimeTba: z.boolean(),
  isLiveGameInProgress: z.boolean().nullable().optional(),
  overtimePeriodsPlayed: z.number().nullable().optional(),
  overtimeShortAlias: z.string().nullable().optional(),
  currentLivePeriod: z.string().nullable().optional(),
  currentLiveTime: z.string().nullable().optional(),
  contestDateInGMT: z.string(),
  endsOn: z.string().nullable().optional(),
  contestLength: z.number().nullable().optional(),
  // Bracket fields (null on every non-bracket row; 'Division 1' / true / the matchup's GUID on the 2025 CCS rows).
  // bracketGameIndex was 0 on every 2025 row read 2026-10-29, so nothing reads it.
  bracketName: z.string().nullable().optional(),
  bracketIsPublished: z.boolean().nullable().optional(),
  bracketGameIndex: z.number().nullable().optional(),
  bracketMatchupID: z.string().nullable().optional(),
  tournamentName: z.string().nullable().optional(),
  tournamentCanonicalUrl: z.string().nullable().optional(),
  teamsCalculated: z.array(TeamCalculatedSchema),
});

/** GET /gatewayweb/react/schedule-calculated/v1?teamId=&sportSeasonId= (DATA-SOURCES §1.1b). */
export const ScheduleRowSchema = z.looseObject({
  contest: ContestSchema,
  calculatedFields: CalculatedFieldsSchema,
  goFanUrl: z.string().nullable().optional(),
  nfhsStreamUrl: z.string().nullable().optional(),
});

export type ScheduleRow = z.infer<typeof ScheduleRowSchema>;

/**
 * A deleted contest (contestState 1) that never had a date: MaxPreps serves it with `contestDateInGMT` null
 * (Gunn's 2025-26 boys basketball feed, read 2026-11-10). Every reader drops a deleted row anyway
 * (src/ingest/sources/maxpreps/games.ts), and this one cannot be placed on a day, so it is left out before the rows are
 * held to the schema: a null date on any other row is still schema drift.
 */
function dropDeletedUndatedRows(rows: unknown): unknown {
  if (!Array.isArray(rows)) return rows;
  return rows.filter((row) => {
    const cf = (row as { calculatedFields?: { contestState?: unknown; contestDateInGMT?: unknown } } | null)?.calculatedFields;
    return !(cf && cf.contestState === 1 && cf.contestDateInGMT === null);
  });
}

export const ScheduleResponseSchema = envelope(z.preprocess(dropDeletedUndatedRows, z.array(ScheduleRowSchema)));

/**
 * GET /gatewayweb/react/team-context/v1?teamId=&sportSeasonId= (DATA-SOURCES §1.1e).
 *
 * ⚠️ ~738 KB per team, almost all of it `schoolSportSeasonsData` (844 entries). Never in the daily
 * cron — this is the once-per-season league-resolution read that scripts/season/discover-season.ts uses.
 */
export const TeamContextSchema = envelope(
  z.looseObject({
    teamData: z.looseObject({
      leagueId: z.string().nullable().optional(),
      leagueName: z.string().nullable().optional(),
      leagueCanonicalUrl: z.string().nullable().optional(),
      sectionId: z.string().nullable().optional(),
      sectionName: z.string().nullable().optional(),
      sportSeasonId: z.string().nullable().optional(),
      allSeasonId: z.string().nullable().optional(),
      sportSeasonName: z.string().nullable().optional(),
      year: z.string().nullable().optional(),
      season: z.string().nullable().optional(),
      level: z.string().nullable().optional(),
      stateCode: z.string().nullable().optional(),
      schoolName: z.string().nullable().optional(),
      schoolNameAcronym: z.string().nullable().optional(),
      schoolMascot: z.string().nullable().optional(),
      schoolCity: z.string().nullable().optional(),
      schoolColor1: z.string().nullable().optional(),
      schoolColor2: z.string().nullable().optional(),
      canonicalUrl: z.string().nullable().optional(),
    }),
  }),
);

export type TeamContext = z.infer<typeof TeamContextSchema>['data'];

/**
 * Guard the Presentation/Los Gatos class of routing bug: a team's schedule feed must contain that
 * team (docs/ARCHITECTURE.md, "The pipeline's steps"). An empty feed is legitimate (a school that has published nothing). Throws
 * `${label} for ${teamId} contains no row for that teamId`, as `fail(message)` (default: an Error).
 * Used by MaxPrepsClient.getSchedule, src/ingest/pipeline/steps/schedules-step.ts and scripts/refresh/fetch-jv.ts ('JV feed').
 */
export function assertFeedHasTeam(
  rows: readonly ScheduleRow[],
  teamId: string,
  label = 'feed',
  fail: (message: string) => Error = (message) => new Error(message),
): void {
  if (rows.length > 0 && !rows.some((row) => row.contest.teams.some((t) => t.teamId === teamId))) {
    throw fail(`${label} for ${teamId} contains no row for that teamId`);
  }
}
